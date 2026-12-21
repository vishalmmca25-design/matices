import  express from "express";
import { authRouter } from "./routes/auth.routes";
import cors from "cors";


const app = express();

app.use(express.json());
app.use(cors({ origin: "http://localhost:5173" }));
app.use("/api/v1/auth",authRouter);




app.listen(3000, () => {
  console.log("Server is running on http://localhost:3000");
});

//routes

//api/v1/auth/register
//api/v1/auth/login
//api/v1/auth/me
 //-rating
 //games
//api/v1/ auth/logout
