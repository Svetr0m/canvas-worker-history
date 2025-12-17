function send(type, payload = {}) {
  postMessage({ type, ...payload });
}

function estimatePi(iters) {
  let inside = 0;

  const chunk = Math.max(500000, Math.floor(iters / 200)); 
  let done = 0;

  for (let i = 0; i < iters; i++) {
    const x = Math.random();
    const y = Math.random();
    if (x * x + y * y <= 1) inside++;

    done++;
    if (done >= chunk) {
      const pct = Math.floor(((i + 1) / iters) * 100);
      send("progress", { value: pct });
      done = 0;
    }
  }
  const pi = 4 * (inside / iters);
  return `π ≈ ${pi.toFixed(10)} (итераций: ${iters.toLocaleString("ru-RU")})`;
}

function countPrimes(n) {
  const isPrime = new Uint8Array(n + 1);
  isPrime.fill(1);
  isPrime[0] = 0;
  if (n >= 1) isPrime[1] = 0;

  const limit = Math.floor(Math.sqrt(n));
  const chunk = Math.max(1, Math.floor(limit / 100));

  for (let p = 2; p <= limit; p++) {
    if (isPrime[p]) {
      for (let k = p * p; k <= n; k += p) isPrime[k] = 0;
    }
    if (p % chunk === 0) {
      const pct = Math.floor((p / limit) * 100);
      send("progress", { value: Math.min(99, pct) });
    }
  }

  let count = 0;
  for (let i = 2; i <= n; i++) count += isPrime[i];
  return `Простых до ${n.toLocaleString("ru-RU")}: ${count.toLocaleString("ru-RU")}`;
}

self.onmessage = (e) => {
  try {
    const { mode, iters, n } = e.data || {};

    if (mode !== "pi" && mode !== "primes") {
      throw new Error("Неизвестный режим вычислений");
    }

    if (mode === "pi") {
      if (!Number.isFinite(iters) || iters <= 0) throw new Error("Некорректные итерации");
      const result = estimatePi(iters);
      send("done", { result });
      return;
    }

    if (mode === "primes") {
      if (!Number.isFinite(n) || n <= 1) throw new Error("Некорректное N");
      const result = countPrimes(n);
      send("done", { result });
      return;
    }
  } catch (err) {
    send("error", { message: err?.message || String(err) });
  }
};
