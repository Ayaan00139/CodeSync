# Multi Stage Docker Build

#Front end build
FROM node:22-alpine AS frontend-builder 

COPY ./FrontEnd /app

WORKDIR /app

RUN npm install 
RUN npm run build

# Backend Build
FROM node:20-alpine

COPY ./BackEnd /app

WORKDIR /app

RUN npm install

COPY --from=frontend-builder /app/dist /app/public  
# self explaintory

CMD ["node","server.js"]