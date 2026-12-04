const login = document.querySelector("#login");
const form = document.querySelector("#poll");
const room = form.elements.namedItem("room");
const button = login.querySelector("button");
const status = document.querySelector('[role="status"]');
const results = document.querySelector("#results");
const server = new URL(window.location.origin);
server.port = "3001";

const script = document.createElement("script");
script.src = new URL("/socket.io/socket.io.js", server).href;
script.onload = () => { button.disabled = false; };
script.onerror = () => { status.textContent = "Serveur indisponible."; };
document.head.append(script);

login.addEventListener("submit", (event) => {
  event.preventDefault();
  button.disabled = true;
  const socket = window.io(server.origin + "/animator", {
    auth: { token: new FormData(login).get("token") },
    transports: ["websocket"],
    reconnection: false,
  });

  socket.on("connect_error", (error) => {
    status.textContent = error.message;
    socket.disconnect();
    button.disabled = false;
  });
  socket.on("disconnect", () => {
    status.textContent = "Déconnecté.";
    form.hidden = true;
    results.replaceChildren();
    login.hidden = false;
    button.disabled = false;
  });
  socket.on("rooms:list", (rooms) => {
    room.replaceChildren(...rooms.map((name) => new Option(name, name)));
    login.reset();
    login.hidden = true;
    form.hidden = false;
    status.textContent = "Connecté.";
  });
  socket.on("poll:error", (message) => { status.textContent = message; });
  socket.on("poll:opened", (poll) => { status.textContent = "Sondage ouvert dans " + poll.room; });
  const summaries = new Map();
  function showResults({ poll, results: counts }) {
    let summary = summaries.get(poll.room);
    if (!summary) {
      summary = document.createElement("p");
      summaries.set(poll.room, summary);
      results.append(summary);
    }
    const tally = counts.map(({ choice, count }) => choice + " : " + count).join(", ");
    summary.textContent = poll.room + " — " + poll.question + " — " + tally;
  }
  socket.on("poll:state", showResults);
  socket.on("poll:closed", (snapshot) => {
    status.textContent = "Sondage clos dans " + snapshot.poll.room;
    showResults(snapshot);
  });

  form.onsubmit = (submitEvent) => {
    submitEvent.preventDefault();
    const data = new FormData(form);
    const choices = data.getAll("choice").map((choice) => choice.trim()).filter(Boolean);
    socket.emit("poll:open", room.value, data.get("question"), choices);
  };
  document.querySelector("#close").onclick = () => socket.emit("poll:close", room.value);
});
