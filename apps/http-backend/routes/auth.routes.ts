import {Router} from "express";
import {prisma} from "@repo/db/client";
import {loginSchema,registrationSchema,zodErrorMessage } from "@repo/common/common";
import bcrypt from "bcryptjs";
import { sign } from "jsonwebtoken";
import { auth } from "../auth.middleware";
export const authRouter = Router();
const JWT_SECRET = process.env.JWT_SECRET! || "your-secret-key";
authRouter.post("/register", async (req, res) => {
    const { success,data,error } = registrationSchema.safeParse(req.body);
    if (!success) {
    res.status(403).json({ message:zodErrorMessage({ error }) });
 return;
    }

    const { email, password } = data;
    const existingUser = await prisma.user.findUnique({ where: { email } });

    if (existingUser) {
        res.status(403).json({ message: "User already exists" });
        return;
    }else{
        const username = email.split("@")[0];
        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = await prisma.user.create({ data: { email, hashedPassword,username } });
        res.status(201).json({ message: "User created successfully", user: newUser });
    }
    });

    authRouter.post("/login", async (req, res) => {
        const { success,data,error } = loginSchema.safeParse(req.body);
        if (!success) {
            res.status(403).json({ message: zodErrorMessage({ error }) });
            return;
        }

        const { email, password } = data;
        const user = await prisma.user.findUnique({ where: { email } });

        if (!user) {
            res.status(403).json({ message: "Invalid credentials" });
            return;
        }

        const isPasswordValid = await bcrypt.compare(password, user.hashedPassword);

        if (!isPasswordValid) {
            res.status(403).json({ message: "Invalid credentials" });
            return;
        }

        const token=sign({userId:user.id,email:user.email},JWT_SECRET,{expiresIn:"1h"})

        res.status(200).json({ message: "Login successful", data:{token} });
    });

    authRouter.get("/me",auth,async (req, res) => {
        const userId = req.userId;

        const user = await prisma.user.findFirst({ where: { id: userId }, omit:{ password: true },
         include:{
            rating:true,
            gameMember:{
                include:{
                    game:true
                }
            }
         }
        
        });
       
       
        res.status(200).json({ message: "User found", data: { user } });
    });

 