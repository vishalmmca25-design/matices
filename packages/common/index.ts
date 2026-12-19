import z from "zod";

export const registrationSchema =z.object({
    email:z.email(),
    password:z.string().min(3,"Password must be at least 3 characters long")
})


export const loginSchema=z.object({
    email:z.email(),
    password:z.string().min(3,"Password must be at least 3 characters long")
})

import { ZodError } from "zod";

export const zodErrorMessage = ({ error }: { error: ZodError }) => {
    return error.issues
        .map((er) => `path: ${er.path.join(".")}, message: ${er.message}`)
        .join(", ");
};
