import "dotenv/config";
import express from "express";
import { createServer } from "node:http";
import { attach, broadcast } from "./notifier.js";
import { runPrediction } from "./jobs.js";
import { getAll, getOpen } from "./watchlist.js";
import { startMatcher } from "./matcher.js";
const app = express();
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (
    origin &&
    ![
      `http://127.0.0.1:${process.env.UI_PORT || 3333}`,
      `http://localhost:${process.env.UI_PORT || 3333}`,
    ].includes(origin)
  )
    return res.status(403).json({ error: "Local UI origin required" });
  if (origin) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: "64kb" }));
let busy = false;
app.get("/health", (_, res) =>
  res.json({
    status: "ok",
    mode: process.env.WORLDCAST_MODE === "ollama" ? "ollama" : "offline",
    services: "mock",
    websocket_port: Number(process.env.BRIDGE_PORT || 4000),
    busy,
  }),
);
app.post("/predict", (req, res) => {
  const event = req.body;
  if (
    typeof event?.title !== "string" ||
    !event.title.trim() ||
    event.title.length > 2000
  )
    return res
      .status(400)
      .json({ error: "Event title must contain 1–2000 characters" });
  if (busy)
    return res
      .status(409)
      .json({ error: "A simulation is already running. Wait for its report." });
  busy = true;
  res.status(202).json({ status: "received" });
  runPrediction({ ...event, id: String(event.id || "custom") })
    .catch((err) => {
      console.error("[predict]", err.message);
      broadcast({ type: "error", message: err.message });
    })
    .finally(() => {
      busy = false;
    });
});
app.get("/signals", (_, res) => res.json(getOpen()));
app.get("/history", (_, res) => {
  getOpen();
  res.json(getAll());
});
const server = createServer(app);
attach(server);
const PORT = Number(process.env.BRIDGE_PORT || 4000);
server.listen(PORT, "127.0.0.1", () => {
  console.log(`[bridge] listening on 127.0.0.1:${PORT}`);
  startMatcher();
});
