#!/usr/bin/env node
import { spawn } from "node:child_process";
import { createServer, request } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("../", import.meta.url));
const UI_PORT = Number(process.env.UI_PORT || 3333);
const BRIDGE_PORT = Number(process.env.BRIDGE_PORT || 4000);
const WM_PORT = Number(process.env.WM_PORT || 5173);
const MF_PORT = Number(process.env.MF_PORT || 5001);
const children = [];
let stopping = false;
const uiRoot = resolve(ROOT, "ui");
const env = {
  ...process.env,
  WORLDCAST_MODE:
    process.env.WORLDCAST_MODE === "ollama" ? "ollama" : "offline",
  WM_URL: `http://127.0.0.1:${WM_PORT}`,
  MF_API_URL: `http://127.0.0.1:${MF_PORT}`,
  BRIDGE_PORT: String(BRIDGE_PORT),
  WM_PORT: String(WM_PORT),
  MF_PORT: String(MF_PORT),
  UI_PORT: String(UI_PORT),
  WATCHLIST_PATH:
    process.env.WATCHLIST_PATH || resolve(ROOT, "bridge/data/watchlist.json"),
  MATCH_POLL_INTERVAL_MS: "1000",
  JOB_POLL_INTERVAL_MS: "300",
};
function run(name, script) {
  const p = spawn(process.execPath, [script], {
    cwd: ROOT,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  for (const out of [p.stdout, p.stderr])
    out.on("data", (d) => process.stdout.write(`[${name}] ${d}`));
  p.on("error", (e) => {
    console.error(e.message);
    shutdown(1);
  });
  p.on("exit", (code) => {
    if (!stopping) {
      console.error(`[${name}] exited unexpectedly (${code})`);
      shutdown(1);
    }
  });
  children.push(p);
}
const server = createServer(async (req, res) => {
  const origin = req.headers.origin;
  const allowedOrigins = [
    `http://127.0.0.1:${UI_PORT}`,
    `http://localhost:${UI_PORT}`,
  ];
  if (origin && !allowedOrigins.includes(origin)) {
    res.writeHead(403, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Local UI origin required" }));
    return;
  }
  const targets = { "/bridge": BRIDGE_PORT, "/wm": WM_PORT, "/mf": MF_PORT };
  const prefix = Object.keys(targets).find((p) => req.url.startsWith(p + "/"));
  if (prefix) {
    const upstream = request(
      {
        hostname: "127.0.0.1",
        port: targets[prefix],
        path: req.url.slice(prefix.length),
        method: req.method,
        headers: {
          ...(origin ? { origin } : {}),
          "content-type": req.headers["content-type"] || "application/json",
        },
      },
      (response) => {
        res.writeHead(response.statusCode, {
          "Content-Type":
            response.headers["content-type"] || "application/json",
        });
        response.pipe(res);
      },
    );
    upstream.on("error", () => {
      if (!res.headersSent) res.writeHead(502);
      res.end("Local service unavailable");
    });
    req.pipe(upstream);
    return;
  }
  try {
    const pathname = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    const target = resolve(
      uiRoot,
      "." + (pathname === "/" ? "/index.html" : pathname),
    );
    if (!target.startsWith(uiRoot + sep)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    const buf = await readFile(target);
    res.setHeader(
      "Content-Type",
      {
        ".html": "text/html; charset=utf-8",
        ".css": "text/css",
        ".js": "application/javascript",
      }[extname(target)] || "application/octet-stream",
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.end(buf);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
});
function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  server.close();
  for (const p of children) p.kill();
  setTimeout(() => process.exit(code), 300).unref();
}
process.on("SIGINT", () => shutdown());
process.on("SIGTERM", () => shutdown());
server.on("error", (e) => {
  console.error(e.message);
  shutdown(1);
});
async function ready(url) {
  for (let i = 0; i < 80; i++) {
    if (stopping) throw new Error("Startup aborted");
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(500) });
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Service did not become ready: ${url}`);
}
try {
  // Check all ports before starting children, so a stale service cannot masquerade as this run.
  for (const port of [UI_PORT, BRIDGE_PORT, WM_PORT, MF_PORT]) {
    await new Promise((ok, bad) => {
      const probe = createServer();
      probe.once("error", bad);
      probe.listen(port, "127.0.0.1", () => probe.close(ok));
    });
  }
  run("mocks", "test/mock-services.js");
  await Promise.all([
    ready(`http://127.0.0.1:${WM_PORT}/api/events`),
    ready(`http://127.0.0.1:${MF_PORT}/health`),
  ]);
  run("bridge", "bridge/index.js");
  await ready(`http://127.0.0.1:${BRIDGE_PORT}/health`);
  server.listen(UI_PORT, "127.0.0.1", () =>
    console.log(
      `READY http://127.0.0.1:${UI_PORT} — ${env.WORLDCAST_MODE} mode, mock upstream services. Ctrl-C stops all services.`,
    ),
  );
} catch (e) {
  console.error(e.message);
  shutdown(1);
}
