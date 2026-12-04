const form = document.querySelector("form");
const input = document.querySelector("#pseudo");
const status = document.querySelector('[role="status"]');
const button = form.querySelector("button");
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
  });
  socket.on("connect_error", (error) => {
    status.textContent = error.message;
    socket.disconnect();
    button.disabled = false;
  });
  socket.on("disconnect", () => {
    status.textContent = "Déconnecté.";
    button.disabled = false;
  });
});
