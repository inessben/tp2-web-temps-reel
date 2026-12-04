import { createServer } from "node:http";
import express from "express";
import { Server } from "socket.io";

type Participant = {
  pseudo: string;
  room: string | null;
};

const httpServer = createServer(express());
const io = new Server(httpServer, { transports: ["websocket"] });
const participants = new Map<string, Participant>();

io.use((socket, next) => {
  const rawPseudo: unknown = socket.handshake.auth.pseudo;
  const pseudo = typeof rawPseudo === "string" ? rawPseudo.trim() : "";

  if (!pseudo) return next(new Error("Le pseudo est obligatoire."));
  if (participants.has(pseudo)) return next(new Error("Ce pseudo est déjà utilisé."));

  participants.set(pseudo, { pseudo, room: null });
  socket.once("disconnect", () => participants.delete(pseudo));
  next();
});

httpServer.listen(3001);
