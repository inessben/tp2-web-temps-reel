import { createServer } from "node:http";
import express from "express";
import { Server } from "socket.io";

type Participant = {
  pseudo: string;
  room: string | null;
};

type Poll = {
  id: number;
  room: string;
  question: string;
  choices: string[];
  open: boolean;
};

type Vote = {
  pollId: Poll["id"];
  pseudo: Participant["pseudo"];
  choice: string;
};

const httpServer = createServer(express());
const io = new Server(httpServer, { transports: ["websocket"] });
const participants = new Map<string, Participant>();
const rooms = ["Salle A", "Salle B", "Salle C"];
const polls = new Map<string, Poll>();
const pollsById = new Map<number, Poll>();
const votes: Vote[] = [];
let nextPollId = 1;

const animator = io.of("/animator");

function pollSnapshot(poll: Poll) {
  const results = poll.choices.map((choice) => ({
    choice,
    count: votes.filter((vote) => vote.pollId === poll.id && vote.choice === choice).length,
  }));
  return { poll, results };
}

animator.use((socket, next) => {
  const token = process.env.ANIMATOR_TOKEN;
  if (!token || socket.handshake.auth.token !== token) {
    return next(new Error("Token animateur invalide."));
  }
  next();
});

animator.on("connection", (socket) => {
  socket.emit("rooms:list", rooms);

  socket.on("poll:open", (room: unknown, question: unknown, choices: unknown) => {
    if (typeof room !== "string" || !rooms.includes(room)) {
      return socket.emit("poll:error", "Salle inconnue.");
    }
    if (typeof question !== "string" || !question.trim()) {
      return socket.emit("poll:error", "La question est obligatoire.");
    }
    if (!Array.isArray(choices) || choices.length < 2 || choices.length > 4) {
      return socket.emit("poll:error", "Il faut entre 2 et 4 choix.");
    }
    const cleanChoices = choices.map((choice: unknown) =>
      typeof choice === "string" ? choice.trim() : ""
    );
    if (cleanChoices.includes("") || new Set(cleanChoices).size !== cleanChoices.length) {
      return socket.emit("poll:error", "Les choix doivent être renseignés et distincts.");
    }
    if (polls.get(room)?.open) {
      return socket.emit("poll:error", "Un sondage est déjà ouvert dans cette salle.");
    }

    const poll: Poll = { id: nextPollId++, room, question: question.trim(), choices: cleanChoices, open: true };
    polls.set(room, poll);
    pollsById.set(poll.id, poll);
    socket.emit("poll:opened", poll);
    const snapshot = pollSnapshot(poll);
    io.to(room).emit("poll:state", snapshot);
    animator.emit("poll:state", snapshot);
  });

  socket.on("poll:close", (room: unknown) => {
    const poll = typeof room === "string" ? polls.get(room) : undefined;
    if (!poll?.open) {
      return socket.emit("poll:error", "Aucun sondage ouvert dans cette salle.");
    }

    poll.open = false;
    const final = pollSnapshot(poll);
    io.to(poll.room).emit("poll:closed", final);
    animator.emit("poll:closed", final);
  });
});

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
    const poll = polls.get(room);
    if (poll) socket.emit("poll:state", pollSnapshot(poll));
  });

  socket.on("poll:vote", (pollId: unknown, choice: unknown) => {
    const poll = typeof pollId === "number" ? pollsById.get(pollId) : undefined;
    if (!poll) return socket.emit("vote:error", "Sondage inconnu.");
    if (participant.room !== poll.room) return socket.emit("vote:error", "Vous êtes hors de cette salle.");
    if (!poll.open) return socket.emit("vote:error", "Ce sondage est clos.");
    if (typeof choice !== "string" || !poll.choices.includes(choice)) {
      return socket.emit("vote:error", "Choix inconnu.");
    }
    if (votes.some((vote) => vote.pollId === poll.id && vote.pseudo === pseudo)) {
      return socket.emit("vote:error", "Vous avez déjà voté pour ce sondage.");
    }

    votes.push({ pollId: poll.id, pseudo, choice });
    socket.emit("vote:accepted");
    const snapshot = pollSnapshot(poll);
    io.to(poll.room).emit("poll:state", snapshot);
    animator.emit("poll:state", snapshot);
  });

  socket.on("disconnect", () => {
    participants.delete(pseudo);
    if (participant.room !== null) publishMembers(participant.room);
  });
});

httpServer.listen(3001);
