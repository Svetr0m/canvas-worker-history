const $ = (sel) => document.querySelector(sel);
const msgBox = $("#msg");

function flash(msg, ok = true) {
  msgBox.textContent = msg;
  msgBox.style.borderColor = ok ? "#2fce7b" : "#ff4d4d";
}

const view = $("#view");
const routeLabel = $("#routeLabel");

async function loadPartial(url) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`Не удалось загрузить ${url} (HTTP ${res.status})`);
  return await res.text();
}

async function navigate(url, { push = true } = {}) {
  try {
    if (url.endsWith("index.html") || url === "/" || url === "./" || url === "") {
      view.innerHTML = `<h3>Главная</h3><p>Это главная страница. Выше — ссылки на другие страницы.</p>`;
    } else {
      const html = await loadPartial(url);
      view.innerHTML = html;
    }

    if (push) history.pushState({ url }, "", url);
    routeLabel.textContent = new URL(location.href).pathname;

    flash(`Успешный переход: ${url}`, true);
  } catch (e) {
    flash(`Ошибка навигации: ${e.message}`, false);
  }
}

document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-spa-link]");
  if (!a) return;

  e.preventDefault();
  navigate(a.getAttribute("href"), { push: true });
});

window.addEventListener("popstate", (e) => {
  const url = (e.state && e.state.url) ? e.state.url : location.pathname.split("/").pop() || "index.html";
  navigate(url, { push: false });
});

$("#btnBack").addEventListener("click", () => history.back());
$("#btnForward").addEventListener("click", () => history.forward());

history.replaceState({ url: location.pathname.split("/").pop() || "index.html" }, "", location.href);
routeLabel.textContent = new URL(location.href).pathname;

const canvas = $("#c");
const ctx = canvas.getContext("2d", { alpha: false });

let running = true;
let speed = 1;
let last = performance.now();

const ball = {
  x: 80,
  y: 80,
  vx: 140,
  vy: 110,
  r: 10
};

function resizeCanvasForDPR() {
  const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  const rect = canvas.getBoundingClientRect();
  const w = Math.floor(rect.width * dpr);
  const h = Math.floor((rect.width * (360/720)) * dpr); 
  canvas.width = w;
  canvas.height = h;
}
resizeCanvasForDPR();
window.addEventListener("resize", () => resizeCanvasForDPR());

$("#toggleAnim").addEventListener("click", () => {
  running = !running;
  $("#toggleAnim").textContent = running ? "Пауза" : "Продолжить";
  flash(running ? "Анимация запущена" : "Анимация на паузе", true);
  if (running) last = performance.now();
});

$("#speed").addEventListener("input", (e) => {
  speed = Number(e.target.value);
  $("#speedLabel").textContent = `${speed.toFixed(1)}×`;
});

function draw() {
  ctx.fillStyle = "#0b0f18";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#eaeef6";
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  ctx.fill();
}

function step(now) {
  const dt = Math.min(0.05, (now - last) / 1000); 
  last = now;

  if (running) {
    ball.x += ball.vx * dt * speed;
    ball.y += ball.vy * dt * speed;

    if (ball.x < ball.r) { ball.x = ball.r; ball.vx *= -1; }
    if (ball.y < ball.r) { ball.y = ball.r; ball.vy *= -1; }
    if (ball.x > canvas.width - ball.r) { ball.x = canvas.width - ball.r; ball.vx *= -1; }
    if (ball.y > canvas.height - ball.r) { ball.y = canvas.height - ball.r; ball.vy *= -1; }
  }

  draw();
  requestAnimationFrame(step);
}
requestAnimationFrame(step);

let worker = null;

const workerStatus = $("#workerStatus");
const workerProgress = $("#workerProgress");
const workerResult = $("#workerResult");

function setWorkerUI({ status, progress, result }) {
  if (status != null) workerStatus.textContent = status;
  if (progress != null) workerProgress.textContent = progress;
  if (result != null) workerResult.textContent = result;
}

function startWorker() {
  try {
    if (worker) worker.terminate();
    worker = new Worker("worker.js", { type: "module" });

    setWorkerUI({ status: "запущен", progress: "0%", result: "—" });
    flash("Воркер успешно создан", true);

    worker.onmessage = (e) => {
      const data = e.data;

      if (data.type === "progress") {
        setWorkerUI({ progress: `${data.value}%` });
      }

      if (data.type === "done") {
        setWorkerUI({ status: "завершён", progress: "100%", result: data.result });
        flash("Воркер успешно завершил вычисления", true);
      }

      if (data.type === "error") {
        setWorkerUI({ status: "ошибка" });
        flash(`Ошибка воркера: ${data.message}`, false);
      }
    };

    worker.onerror = (err) => {
      setWorkerUI({ status: "ошибка" });
      flash(`Worker runtime error: ${err.message}`, false);
    };

    const mode = $("#mode").value;
    const iters = Number($("#iters").value);
    const n = Number($("#nPrimes").value);

    if (!Number.isFinite(iters) || iters <= 0) throw new Error("Некорректное число итераций");
    if (!Number.isFinite(n) || n <= 0) throw new Error("Некорректное N для простых");

    worker.postMessage({ mode, iters, n });
    setWorkerUI({ status: "вычисляет…" });
  } catch (e) {
    flash(`Не удалось запустить воркер: ${e.message}`, false);
    setWorkerUI({ status: "не запущен" });
  }
}

function stopWorker() {
  if (!worker) {
    flash("Воркер не запущен — нечего останавливать", false);
    return;
  }
  worker.terminate();
  worker = null;
  setWorkerUI({ status: "остановлен", progress: "0%", result: "—" });
  flash("Воркер остановлен", true);
}

$("#runWorker").addEventListener("click", startWorker);
$("#stopWorker").addEventListener("click", stopWorker);

$("#mode").addEventListener("change", () => {
  const isPrimes = $("#mode").value === "primes";
  $("#nPrimes").disabled = !isPrimes;
});
$("#mode").dispatchEvent(new Event("change"));
