import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const root = new URL("../", import.meta.url);
const directory = await mkdtemp(join(tmpdir(), "worldcast-integration-"));
const reserved = [];
let demo;
try {
  // Reserve all four independently allocated loopback ports until the child is ready to start.
  const ports = [];
  for (let i = 0; i < 4; i++) {
    const probe = createServer();
    await new Promise((resolve, reject) => {
      probe.once("error", reject);
      probe.listen(0, "127.0.0.1", resolve);
    });
    reserved.push(probe);
    ports.push(probe.address().port);
  }
  const [ui, bridge, wm, mf] = ports;
  const env = {
    ...process.env,
    WORLDCAST_MODE: "offline",
    UI_PORT: String(ui),
    BRIDGE_PORT: String(bridge),
    WM_PORT: String(wm),
    MF_PORT: String(mf),
    WATCHLIST_PATH: join(directory, "watchlist.json"),
    TEST_UI_URL: `http://127.0.0.1:${ui}`,
    TEST_BRIDGE_URL: `http://127.0.0.1:${bridge}`,
    TEST_WM_URL: `http://127.0.0.1:${wm}`,
    MF_API_URL: `http://127.0.0.1:${mf}`,
  };
  await Promise.all(
    reserved.map((server) => new Promise((resolve) => server.close(resolve))),
  );
  console.log(
    "Starting isolated integration fixture; default demo ports and history are untouched.",
  );
  demo = spawn(process.execPath, ["scripts/quickstart.mjs"], {
    cwd: root,
    stdio: "inherit",
    env,
  });
  let ready = false;
  for (let i = 0; i < 100; i++) {
    if (demo.exitCode !== null) throw Error("Isolated quickstart exited");
    try {
      if (
        (
          await fetch(env.TEST_UI_URL + "/bridge/health", {
            signal: AbortSignal.timeout(500),
          })
        ).ok
      ) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (!ready) throw Error("Isolated quickstart did not become ready");
  const test = spawn(
    process.execPath,
    [
      "--test",
      "--test-concurrency=1",
      "test/mf-direct.test.js",
      "test/integration.test.js",
      "test/runtime.test.js",
      "test/failure.test.js",
      "test/privacy.test.js",
    ],
    { cwd: root, stdio: "inherit", env },
  );
  process.exitCode = await new Promise((resolve) => {
    test.once("exit", resolve);
    test.once("error", () => resolve(1));
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  for (const server of reserved) if (server.listening) server.close();
  if (demo && demo.exitCode === null && demo.signalCode === null) {
    const exited = new Promise((resolve) => demo.once("exit", resolve));
    demo.kill("SIGINT");
    await exited;
  }
  if (!directory.startsWith(join(tmpdir(), "worldcast-integration-")))
    throw Error("Unsafe temporary cleanup target");
  await rm(directory, { recursive: true, force: true });
}
