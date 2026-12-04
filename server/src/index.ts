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
const rooms = ["Salle A", "Salle B", "Salle C"];

function publishMembers(room: string) {
  const members = [...participants.values()]
    .filter((participant) => participant.room === room)
    .map((participant) => participant.pseudo);
  io.to(room).emit("room:members", members);
}

io.use((socket, next) => {
  const rawPseudo: unknown = socket.handshake.auth.pseudo;
  const pseudo = typeof rawPseudo === "string" ? rawPseudo.trim() : "";

  if (!pseudo) return next(new Error("Le pseudo est obligatoire."));
  if (participants.has(pseudo)) return next(new Error("Ce pseudo est déjà utilisé."));

  socket.data.pseudo = pseudo;
  next();
});

io.on("connection", (socket) => {
  const pseudo = socket.data.pseudo as string;
  const participant: Participant = { pseudo, room: null };
  participants.set(pseudo, participant);
  socket.emit("rooms:list", rooms);

  socket.on("room:join", (room: unknown) => {
    if (typeof room !== "string" || !rooms.includes(room)) {
      socket.emit("room:error", "Salle inconnue.");
      return;
    }

    const previousRoom = participant.room;
    if (previousRoom === room) return;
    if (previousRoom !== null) socket.leave(previousRoom);
    socket.join(room);
    participant.room = room;
    if (previousRoom !== null) publishMembers(previousRoom);
    publishMembers(room);
  });

  socket.on("disconnect", () => {
    participants.delete(pseudo);
    if (participant.room !== null) publishMembers(participant.room);
  });
});

httpServer.listen(3001);
