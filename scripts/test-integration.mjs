import { spawn } from "node:child_process";
const root = new URL("../", import.meta.url);
let demo;
try {
  let running = false;
  try {
    running = (
      await fetch("http://127.0.0.1:4000/health", {
        signal: AbortSignal.timeout(1000),
      })
    ).ok;
  } catch {}
  if (!running) {
    demo = spawn(process.execPath, ["scripts/quickstart.mjs"], {
      cwd: root,
      stdio: "inherit",
      env: { ...process.env, WORLDCAST_MODE: "offline" },
    });
    let ready = false;
    for (let i = 0; i < 100; i++) {
      try {
        if ((await fetch("http://127.0.0.1:3333/bridge/health")).ok) {
          ready = true;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 100));
    }
    if (!ready) throw new Error("Quickstart did not become ready");
  } else
    console.log(
      "Testing the existing local quickstart on ports 3333/4000/5173/5001.",
    );
  const test = spawn(
    process.execPath,
    [
      "--test",
      "--test-concurrency=1",
      "test/mf-direct.test.js",
      "test/integration.test.js",
      "test/runtime.test.js",
      "test/failure.test.js",
    ],
    { cwd: root, stdio: "inherit" },
  );
  process.exitCode = await new Promise((resolve) => {
    test.on("exit", resolve);
    test.on("error", () => resolve(1));
  });
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  if (demo) {
    demo.kill("SIGINT");
    await new Promise((resolve) => demo.once("exit", resolve));
  }
}
