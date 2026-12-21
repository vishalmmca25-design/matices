import type { Question, questionSign } from "./types";

export const genrateQuestions = (): Question[] => {

    const questions: Question[] = [];

    for (let i = 0; i < 60; i++) {
        const randomQperation1 = Math.floor(Math.random() * 10) + 1;
        const randomQperation2 = Math.floor(Math.random() * 10) + 1;
        const sign: questionSign[] = [
            "ADDITION",
            "SUBTRACTION",
            "MULTIPLICATION",
            "DIVISION"
        ];

        const randomSign = sign[
            Math.floor(Math.random() * sign.length)
        ]!;



        let answer: number;

        if (randomSign =="ADDITION") {
            answer = randomQperation1 + randomQperation2;
        }
        else if (randomSign == "SUBTRACTION") {
            answer = randomQperation1 - randomQperation2;
        }
        else if (randomSign == "MULTIPLICATION") {
            answer = randomQperation1 * randomQperation2;
        }
        else {
            answer = randomQperation1 / randomQperation2;
        }

        questions.push({
            id:crypto.randomUUID(),
            sign: randomSign,
            opration1: randomQperation1,
            opration2: randomQperation2,
            answer,
        });
    }

    return questions;
};