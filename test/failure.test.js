import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import WebSocket from "ws";
test(
  "failed upstream job emits error and a subsequent job succeeds",
  { timeout: 20000 },
  async () => {
    const directory = await mkdtemp(join(tmpdir(), "worldcast-fault-"));
    let requests = 0;
    const mf = createServer((req, res) => {
      res.setHeader("Content-Type", "application/json");
      if (req.url === "/api/simulate") {
        requests++;
        res.end(JSON.stringify({ job_id: "job_" + requests }));
      } else
        res.end(
          JSON.stringify(
            requests === 1
              ? { status: "failed", error: "synthetic upstream failure" }
              : {
                  status: "complete",
                  report:
                    "Stock prices rise within the first week. Global supply chains face delays for thirty days. Officials arrange trade discussions.",
                },
          ),
        );
    });
    await new Promise((resolve) => mf.listen(0, "127.0.0.1", resolve));
    const portProbe = createServer();
    await new Promise((resolve) => portProbe.listen(0, "127.0.0.1", resolve));
    const bridgePort = portProbe.address().port;
    await new Promise((resolve) => portProbe.close(resolve));
    const base = `http://127.0.0.1:${bridgePort}`;
    const bridge = spawn(process.execPath, ["bridge/index.js"], {
      env: {
        ...process.env,
        WORLDCAST_MODE: "offline",
        BRIDGE_PORT: String(bridgePort),
        MF_API_URL: `http://127.0.0.1:${mf.address().port}`,
        WM_URL: `http://127.0.0.1:${mf.address().port}`,
        WATCHLIST_PATH: join(directory, "watchlist.json"),
        MATCH_POLL_INTERVAL_MS: "60000",
        JOB_POLL_INTERVAL_MS: "20",
      },
      stdio: "ignore",
    });
    let ws;
    try {
      for (let i = 0; i < 70; i++) {
        try {
          if ((await fetch(base + "/health")).ok) break;
        } catch {}
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      ws = new WebSocket(base.replace("http", "ws"));
      await new Promise((resolve, reject) => {
        ws.once("open", resolve);
        ws.once("error", reject);
      });
      const terminal = () =>
        new Promise((resolve, reject) => {
          const timer = setTimeout(
            () => reject(Error("No terminal WebSocket event")),
            5000,
          );
          const listener = (raw) => {
            const m = JSON.parse(raw);
            if (["error", "complete"].includes(m.type)) {
              clearTimeout(timer);
              ws.off("message", listener);
              resolve(m);
            }
          };
          ws.on("message", listener);
        });
      const submit = () =>
        fetch(base + "/predict", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: "fault-test",
            title: "Public fictional recovery test",
          }),
        });
      const failed = terminal();
      assert.equal((await submit()).status, 202);
      assert.match((await failed).message, /synthetic upstream failure/);
      const recovered = terminal();
      assert.equal((await submit()).status, 202);
      const report = await recovered;
      assert.equal(report.type, "complete");
      assert.ok(report.signals.length > 0);
    } finally {
      ws?.terminate();
      if (bridge.exitCode === null && bridge.signalCode === null) {
        const exited = new Promise((resolve) => bridge.once("exit", resolve));
        bridge.kill();
        await exited;
      }
      await new Promise((resolve) => mf.close(resolve));
      // directory is a freshly created OS temporary folder, never a project or user path.
      if (!directory.startsWith(join(tmpdir(), "worldcast-fault-")))
        throw Error("Unsafe temporary cleanup target");
      await rm(directory, { recursive: true, force: true });
    }
  },
);
