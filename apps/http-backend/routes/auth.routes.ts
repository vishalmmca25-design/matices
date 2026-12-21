
import { Router } from "express";
import { prisma } from "@repo/db/client";
import {
    loginSchema,
    registrationSchema,
    zodErrorMessage
} from "@repo/common/common";
import bcrypt from "bcryptjs";
import { sign } from "jsonwebtoken";
import { auth } from "../auth.middleware";

export const authRouter = Router();

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key";

// REGISTER
authRouter.post("/register", async (req, res) => {
    try {
        const { success, data, error } =
            registrationSchema.safeParse(req.body);

        if (!success) {
            res.status(400).json({
                message: zodErrorMessage({ error })
            });
            return;
        }

        const { email, password } = data;

        const existingUser = await prisma.user.findUnique({
            where: { email }
        });

        if (existingUser) {
            res.status(409).json({
                message: "User already exists"
            });
            return;
        }

        const username = email.split("@")[0];

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await prisma.user.create({
            data: {
                email,
                password: hashedPassword,
                username
            },
            omit: {
                password: true
            }
        });

        res.status(201).json({
            message: "User created successfully",
            user: newUser
        });
    } catch (err) {
        console.error("Registration error:", err);

        res.status(500).json({
            message: "Internal server error"
        });
    }
});

// LOGIN
authRouter.post("/login", async (req, res) => {
    try {
        const { success, data, error } =
            loginSchema.safeParse(req.body);

        if (!success) {
            res.status(400).json({
                message: zodErrorMessage({ error })
            });
            return;
        }

        const { email, password } = data;

        const user = await prisma.user.findUnique({
            where: { email }
        });

        if (!user) {
            res.status(401).json({
                message: "Invalid credentials"
            });
            return;
        }

        // Compare entered password with stored hash
        const isPasswordValid = await bcrypt.compare(
            password,
            user.password
        );

        if (!isPasswordValid) {
            res.status(401).json({
                message: "Invalid credentials"
            });
            return;
        }

        const token = sign(
            {
                userId: user.id,
                email: user.email
            },
            JWT_SECRET,
            {
                expiresIn: "1h"
            }
        );

        res.status(200).json({
            message: "Login successful",
            data: {
                token
            }
        });
    } catch (err) {
        console.error("Login error:", err);

        res.status(500).json({
            message: "Internal server error"
        });
    }
});

// GET LOGGED-IN USER
authRouter.get("/me", auth, async (req, res) => {
    try {
        const userId = req.userId;

        const user = await prisma.user.findUnique({
            where: {
                id: userId
            },
            omit: {
                password: true
            },
            include: {
                rating: true,
                gameMembers: {
                    include: {
                        game: true
                    }
                }
            }
        });

        if (!user) {
            res.status(404).json({
                message: "User not found"
            });
            return;
        }

        res.status(200).json({
            message: "User found",
            data: {
                user
            }
        });
    } catch (err) {
        console.error("Get user error:", err);

        res.status(500).json({
            message: "Internal server error"
        });
    }
});
