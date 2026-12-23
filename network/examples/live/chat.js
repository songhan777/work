const statusText = document.querySelector("#status");
const send = document.querySelector("button");
const input = document.querySelector("input");
const log = document.querySelector("ol");
let pause = 500;
let ws;

function connect() {
  ws = new WebSocket("ws://127.0.0.1:9125");
  ws.onopen = () => {
    pause = 500;
    send.disabled = false;
    statusText.textContent = "已连接";
  };
  ws.onmessage = event => {
    const line = document.createElement("li");
    line.textContent = event.data;
    log.append(line);
    if (log.childElementCount > 30) log.firstElementChild.remove();
  };
  ws.onclose = () => {
    send.disabled = true;
    statusText.textContent = "连接断开，正在重试…";
    setTimeout(connect, pause);
    pause = Math.min(pause * 2, 8000);
  };
}
document.querySelector("form").onsubmit = event => {
  event.preventDefault();
  if (ws.readyState === WebSocket.OPEN && input.value.trim()) {
    ws.send(input.value.trim());
    input.value = "";
  }
};
connect();
