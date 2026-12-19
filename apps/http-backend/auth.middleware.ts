import type{Request,Response,NextFunction} from "express";
import {verify} from "jsonwebtoken";
export const auth =async (req:Request,res:Response,next:NextFunction)=>{

try{
     const bearerToken=req.headers.authorization;
 if(!bearerToken || !bearerToken.startsWith("Bearer ")){
    res.status(401).json({message:"Unauthorized"});
    return;
 }

 const extractedToken=bearerToken.split(" ")[1];
 if(!extractedToken){
    res.status(401).json({message:"Unauthorized"});
    return;
 }
type jwtPayload = {
    userId: string;
    email: string;
};
 const decoded=verify(extractedToken,process.env.JWT_SECRET! || "your-secret-key") as jwtPayload;
 req.userId=decoded.userId;
 next();
}catch(err){
    res.status(401).json({message:"Unauthorized"});
    return;
}
};