import express from "express"
import {createServer} from "http"
import { Server } from "socket.io";
import {YSocketIO} from "y-socket.io/dist/server"
import path from "path";

const server=express()
server.use(express.static("public")) // to run the server and front end with docker we cant just run 2 server cause it req diff ports, we tend to 
// build frontend to a dist file with npm run build and then copy it to backend public file and use app.use middle ware to run the frontend along with it, npm
// run build tend to copy our full react server in just 2/3 files
const httpserver=createServer(server)

const io= new Server(httpserver,{
    cors:{
        origin:"*",
        methods:["GET","POST"]
    }
    
}) // IO FOR Y SOCKET

const ySocketIO = new YSocketIO(io)
ySocketIO.initialize() // setup complete


server.get("/health",(req,res)=>{
    res.status(200).json({
        message:"yo",
        success:true
    })
})

server.get("/",(req,res)=>{
    res.sendFile(path.resolve("public/", "index.html"));
})

server.get("/room",(req,res)=>{
    res.sendFile(path.resolve("public/", "index.html"));
})

httpserver.listen(3000,()=>{
    console.log("Server Is Runing")
})