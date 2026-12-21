import type { WebSocket } from "ws";

export type User = {
    id: string;
    name: string;
    ws: WebSocket;
};

export type Question = {
    id: string;
    question: string;
    options: string[];
    answer: string;
};

export type Answer = {
    id: string;
    userId: string;
    questionId: string;
    answer: string;
    isCorrect: boolean;
};

export type Game = {
    id: string;
    isStarted: boolean;
    members: User[];
    adminId: string;
    status: "searchingforplayers" | "running" | "completed";
    questions: Question[];
    answers: Answer[];
};

export type ExtendedWs = WebSocket & {
    userId: string;
};