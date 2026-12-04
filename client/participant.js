const form = document.querySelector("form");
const input = document.querySelector("#pseudo");
const status = document.querySelector('[role="status"]');
const button = form.querySelector("button");
const roomsSection = document.querySelector("#rooms");
const roomSelect = document.querySelector("#room");
const members = document.querySelector("#members");
const results = document.querySelector("#results");
const server = new URL(window.location.origin);
server.port = "3001";

const script = document.createElement("script");
script.src = new URL("/socket.io/socket.io.js", server).href;
button.disabled = true;
script.onload = () => { button.disabled = false; };
script.onerror = () => { status.textContent = "Serveur indisponible."; };
document.head.append(script);

form.addEventListener("submit", (event) => {
  event.preventDefault();
  button.disabled = true;
  const socket = window.io(server.origin, {
    auth: { pseudo: input.value },
    transports: ["websocket"],
    reconnection: false,
  });

  socket.on("connect", () => {
    status.textContent = "Connecté.";
    input.disabled = true;
  });
  socket.on("rooms:list", (rooms) => {
    const placeholder = new Option("Choisir une salle", "", true, true);
    placeholder.disabled = true;
    roomSelect.replaceChildren(placeholder, ...rooms.map((room) => new Option(room, room)));
    roomsSection.hidden = false;
  });
  roomSelect.onchange = () => {
    results.replaceChildren();
    socket.emit("room:join", roomSelect.value);
  };
  function showPoll({ poll, results: counts }) {
    if (poll.room !== roomSelect.value) return;
    const heading = document.createElement("h2");
    heading.textContent = poll.question;
    const list = document.createElement("ul");
    for (const { choice, count } of counts) {
      const item = document.createElement("li");
      item.textContent = choice + " : " + count;
      if (poll.open) {
        const vote = document.createElement("button");
        vote.textContent = "Voter pour " + choice;
        vote.addEventListener("click", () => socket.emit("poll:vote", poll.id, choice));
        item.append(" ", vote);
      }
      list.append(item);
    }
    results.replaceChildren(heading, list);
  }
  socket.on("poll:state", showPoll);
  socket.on("poll:closed", showPoll);
  socket.on("vote:accepted", () => { status.textContent = "Vote accepté."; });
  socket.on("vote:error", (message) => { status.textContent = message; });
  socket.on("room:members", (pseudos) => {
    members.replaceChildren(...pseudos.map((pseudo) => {
      const item = document.createElement("li");
      item.textContent = pseudo;
      return item;
    }));
  });
  socket.on("room:error", (message) => { status.textContent = message; });
  socket.on("connect_error", (error) => {
    status.textContent = error.message;
    socket.disconnect();
    button.disabled = false;
  });
  socket.on("disconnect", () => {
    status.textContent = "Déconnecté.";
    button.disabled = false;
    input.disabled = false;
    roomsSection.hidden = true;
    members.replaceChildren();
    results.replaceChildren();
  });
});
