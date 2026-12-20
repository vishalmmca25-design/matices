import { WebSocketServer, WebSocket } from "ws";
import { prisma } from "@repo/db/client";
import { verify, type JwtPayload } from "jsonwebtoken";

const wss = new WebSocketServer({ port: 8080 });

export type User = {
    id: string;
    name: string;
    ws: WebSocket
};

export type Question={
    id:string;
    opration1:number;
    opration2:number;
    sign :"  ADDITION "| 
  "SUBTRACTION" | 
  "MULTIPLICATION"| 
  "DIVISION "
};

export type Answer={
id:string
answer:number;
questionId:string;
gameId:string
}

export type Game = {
    id: string;
     status: "searchingforplayers" | "running" | "ended";
     adminId:string;   
     members:User[] ;
     questions: Question[];
     answer:Answer[]
};



const onlineUsers: Map<string, User> = new Map();
const games = new Map<string, Game>();

type ExtendedWs = WebSocket & { userId: string }

wss.on("connection", async (ws: ExtendedWs, req) => {

    // https://url.com?token=YOUR_TOKEN
    const token = req.url?.split("?token=")[1];

    if (!token) {
        ws.close();
        return;
    }

    let decoded: JwtPayload;

    try {
        decoded = verify(
            token,
            process.env.JWT_SECRET || "secret-key"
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

    ws.userId = decoded.userId;

    onlineUsers.set(decoded.userId, {
        name: user.username,
        ws,
        id: user.id,
    });

    wss.clients.forEach((wsALL) => {
        wsALL.send(JSON.stringify({
            type: "online_users",
            payload: {
                users: Array.from(onlineUsers),
            }
        }));
    });

    ws.on("message", (event) => {

        const parsedData = JSON.parse(event.toString());

        if (parsedData.type === "PLAY_GAME") {

            const {} = parsedData.payload;
            let runningGame: Game | null = null;

            for (const [gmeId, game] of games.entries()) {
                if (game.status === "searchingforplayers") {
                    runningGame = game;
                    break;
                }
            }

            if (!runningGame) {
                games.set({
                    isStarted: false,
                    members: [{
                        id: user.id,
                        name: user.username
                    }],
                    adminId: user.id,
                    status: "searchingforplayers",
                    questions: [],
                    answers: [],
                });

                wss.clients.forEach((wsALL) => {
                    if (wsALL === ws) return;

                    wsALL.send(JSON.stringify({
                        type: "GAME_REQUEST",
                        payload: {
                            username: user.username,
                        }
                    }));
                });
                return;
            }

            const currentGameFetched=games.get(runningGame.id);
                  currentGameFetched.members.push({

                  id:user.id,
                  name:user.username,
                  ws
                  });

        }
    });

  

});