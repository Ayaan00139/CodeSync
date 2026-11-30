import express from "express"
import {createServer} from "http"
import { Server } from "socket.io";
import {YSocketIO} from "y-socket.io/dist/server"

const server=express()
const httpserver=createServer(server)

const io= new Server(httpserver,{
    cors:{
        origin:"*",
        methods:["GET","POST"]
    }
    
}) // IO FOR Y SOCKET

const ySocketIO = new YSocketIO(io)
ySocketIO.initialize() // setup complete

server.get("/", (req, res)=>{
    res.status(200).json({
        message:"yo",
        success:true
    })
})

server.get("/health",(req,res)=>{
    res.status(200).json({
        message:"yo",
        success:true
    })
})

httpserver.listen(3000,()=>{
    console.log("Server Is Runing")
})