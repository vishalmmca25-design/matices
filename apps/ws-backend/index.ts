import { WebSocketServer, WebSocket } from "ws";
import { prisma } from "@repo/db/client";
import jwt, { type JwtPayload } from "jsonwebtoken";
import type { User, Game, Question, ExtendedWs } from "./types.ts";
import { genrateQuestions } from "./utils.ts";

const wss = new WebSocketServer({ port: 8080 });
const currentquestion: Map<string, number> = new Map();
const onlineUsers: Map<string, User> = new Map();
const games = new Map<string, Game>();
const allquestion: Map<string, Question[]> = new Map();

const hideAnswer = ({ answer, ...question }: Question) => question;

const sendOnlineUsers = () => {
    const users = Array.from(onlineUsers.values(), ({ id, name }) => ({ id, name }));
    wss.clients.forEach((wsALL) => {
        wsALL.send(JSON.stringify({ type: "online_users", payload: { users } }));
    });
};
const GAME_MS = 60_000;

function finishGame(genId: string) {
    const game = games.get(genId);
    if (!game) return; // already ended, or a player left

    const scores = game.members.map((mem) => ({
        id: mem.id,
        score: game.answers.filter((a) => a.userId === mem.id && a.isCorrect).length,
    }));
    const best = Math.max(...scores.map((s) => s.score));
    const leaders = scores.filter((s) => s.score === best);
    const winnerId = leaders.length === 1 ? leaders[0]!.id : null;

    game.members.forEach((mem) => {
        mem.ws.send(JSON.stringify({ type: "GAME_OVER", payload: { genId, winnerId, scores } }));
        currentquestion.delete(`game:${genId}.user:${mem.id}`);
    });

    game.status = "completed";
    games.delete(genId);
    allquestion.delete(genId);
}

wss.on("connection", async (socket, req) => {
    const ws = socket as ExtendedWs;
    // https://url.com?token
    const token = req.url?.split("?token=")[1];

    if (!token) {
        ws.close();
        return;
    }

    let decoded: JwtPayload;

    try {
        decoded = jwt.verify(
            token,
            process.env.JWT_SECRET || "your-secret-key"
        ) as JwtPayload;
    } catch (e) {
        ws.close();
        return;
    }

    const user = await prisma.user.findUnique({
        where: {
            id: decoded.userId
        }
    });

    if (!user) {
        ws.close();
        return;
    }

    ws.userId = user.id;

    onlineUsers.set(user.id, {
        name: user.username,
        ws,
        id: user.id,
    });

    sendOnlineUsers();

    ws.on("message", (event) => {
        let parsedData;
        try {
            parsedData = JSON.parse(event.toString());
        } catch (e) {
            return;
        }

        if (parsedData?.type === "PLAY_GAME") {
            let runningGame: Game | null = null;

            for (const game of games.values()) {
                // already waiting or playing
                if (game.members.some((mem) => mem.id === user.id)) return;

                if (game.status === "searchingforplayers") {
                    runningGame = game;
                }
            }

            if (!runningGame) {
                const genId = crypto.randomUUID();

                games.set(genId, {
                    id: genId,
                    isStarted: false,
                    members: [{ id: user.id, name: user.username, ws }],
                    adminId: user.id,
                    status: "searchingforplayers",
                    questions: [],
                    answers: [],
                });

                wss.clients.forEach((wsALL) => {
                    if (wsALL === ws) return;

                    wsALL.send(JSON.stringify({
                        type: "GAME_REQUEST",
                        payload: { genId }
                    }));
                });

                return;
            }

            const gameId = runningGame.id;

            runningGame.members.push({ id: user.id, name: user.username, ws });
            runningGame.questions = genrateQuestions();
            allquestion.set(gameId, runningGame.questions);
            runningGame.status = "running";
            runningGame.isStarted = true;

            const firstQuestion = hideAnswer(runningGame.questions[0]!);

            runningGame.members.forEach((mem) => {
                currentquestion.set(`game:${gameId}.user:${mem.id}`, 0);
                mem.ws.send(JSON.stringify({
                    type: "Game_ACCEPTED",
                    payload: { genId: gameId, firstQuestion }
                }));
            });

            setTimeout(() => finishGame(gameId), GAME_MS);
        }

        if (parsedData?.type === "SUBMIT_ANSWER") {
            const { genId, questionId, answer } = parsedData.payload ?? {};
            const existingGame = games.get(genId);
            const key = `game:${genId}.user:${user.id}`;
            const currentQuestionIndex = currentquestion.get(key);

            // also rejects users who are not in this game
            if (!existingGame || currentQuestionIndex === undefined) {
                ws.close();
                return;
            }

            const storedQuestions = allquestion.get(existingGame.id)!;
            const existingQuestion = storedQuestions[currentQuestionIndex];

            if (!existingQuestion || existingQuestion.id !== questionId) {
                ws.close();
                return;
            }

            // tolerance so that 3.33 is accepted for 10 / 3
            const isCorrect = Math.abs(Number(answer) - existingQuestion.answer) < 0.01;

            existingGame.answers.push({
                id: crypto.randomUUID(),
                userId: user.id,
                questionId,
                answer: String(answer),
                isCorrect,
            });

            // wrong answer: stay on the same question
            if (!isCorrect) {
                ws.send(JSON.stringify({ type: "WRONG_ANSWER", payload: { questionId } }));
                return;
            }

            const nextIndex = currentQuestionIndex + 1;
            const nextQuestion = storedQuestions[nextIndex];
            currentquestion.set(key, nextIndex);

            existingGame.members.forEach((mem) => {
                if (!nextQuestion) {
                    // first player to finish all questions wins
                    mem.ws.send(JSON.stringify({
                        type: "GAME_OVER",
                        payload: { genId, winnerId: user.id }
                    }));
                    currentquestion.delete(`game:${genId}.user:${mem.id}`);
                } else if (mem.id === user.id) {
                    mem.ws.send(JSON.stringify({
                        type: "NEXT_QUESTION",
                        payload: { genId, question: hideAnswer(nextQuestion) }
                    }));
                } else {
                    mem.ws.send(JSON.stringify({
                        type: "OPPONENT_PROGRESS",
                        payload: { genId, userId: user.id, solved: nextIndex }
                    }));
                }
            });

            if (!nextQuestion) {
                existingGame.status = "completed";
                games.delete(genId);
                allquestion.delete(genId);
            }
        }
    });

    ws.on("close", () => {
        for (const game of games.values()) {
            if (!game.members.some((mem) => mem.ws === ws)) continue;

            game.members.forEach((mem) => {
                currentquestion.delete(`game:${game.id}.user:${mem.id}`);
                if (mem.ws !== ws) {
                    mem.ws.send(JSON.stringify({ type: "OPPONENT_LEFT", payload: { genId: game.id } }));
                }
            });
            games.delete(game.id);
            allquestion.delete(game.id);
        }
        if (onlineUsers.get(user.id)?.ws === ws) onlineUsers.delete(user.id);
        sendOnlineUsers();
    });
});