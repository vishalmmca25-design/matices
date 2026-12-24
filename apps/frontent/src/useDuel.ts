import { useEffect, useRef, useState } from "react";

import { WS_URL as WS } from "./config";

export type Question = { id: string; sign: string; opration1: number; opration2: number };
export type Phase = "lobby" | "searching" | "playing" | "over";

const initial = {
  phase: "lobby" as Phase,
  genId: "",
  question: null as Question | null,
  mine: 0,
  theirs: 0,
  wrong: 0,
  pending: false,
  result: "",
};

export function useDuel(token: string, myId: string) {
  const [state, setState] = useState(initial);
  const [online, setOnline] = useState<{ id: string; name: string }[]>([]);
  const [connected, setConnected] = useState(false);
  const [challenge, setChallenge] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const socket = useRef<WebSocket | null>(null);

  useEffect(() => {
    const ws = new WebSocket(`${WS}?token=${token}`);
    socket.current = ws;
    ws.onopen = () => setConnected(true);
    ws.onclose = () => {
      if (socket.current !== ws) return;
      setConnected(false);
      setState((s) => (s.phase === "over" ? s : initial));
    };
    ws.onmessage = (event) => {
      const { type, payload } = JSON.parse(event.data);
      if (type === "online_users") setOnline(payload.users);
      if (type === "GAME_REQUEST") setChallenge(true);
      if (type === "Game_ACCEPTED") {
        setChallenge(false);
        setState({ ...initial, phase: "playing", genId: payload.genId, question: payload.firstQuestion });
      }
      if (type === "NEXT_QUESTION")
        setState((s) => ({ ...s, question: payload.question, mine: s.mine + 1, pending: false }));
      if (type === "WRONG_ANSWER") setState((s) => ({ ...s, wrong: s.wrong + 1, pending: false }));
      if (type === "OPPONENT_PROGRESS") setState((s) => ({ ...s, theirs: payload.solved }));
      if (type === "GAME_OVER") {
        const scores: { id: string; score: number }[] = payload.scores;
        setState((s) => ({
          ...s,
          phase: "over",
          result: payload.winnerId === null ? "Draw" : payload.winnerId === myId ? "You won" : "You lost",
          mine: scores.find((p) => p.id === myId)?.score ?? 0,
          theirs: scores.find((p) => p.id !== myId)?.score ?? 0,
        }));
      }
      if (type === "OPPONENT_LEFT") setState((s) => ({ ...s, phase: "over", result: "Opponent left" }));
    };
    return () => {
      socket.current = null;
      ws.close();
    };
  }, [token, myId, attempt]);

  const send = (type: string, payload: object) => socket.current?.send(JSON.stringify({ type, payload }));

  return {
    ...state,
    online,
    connected,
    challenge,
    play() {
      setChallenge(false);
      setState({ ...initial, phase: "searching" });
      send("PLAY_GAME", {});
    },
    
    leave() {
      setState(initial);
      setAttempt((a) => a + 1);
    },
    submit(answer: string) {
      if (state.pending || !state.question || !Number.isFinite(Number(answer)) || !answer) return;
      setState((s) => ({ ...s, pending: true }));
      send("SUBMIT_ANSWER", { genId: state.genId, questionId: state.question.id, answer });
    },
  };
}
