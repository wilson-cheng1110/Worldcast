import { test } from "node:test";
import assert from "node:assert/strict";
const UI = process.env.TEST_UI_URL || "http://127.0.0.1:3333";
const BRIDGE = process.env.TEST_BRIDGE_URL || "http://127.0.0.1:4000";
test("quickstart serves UI and same-origin proxy", async () => {
  const ui = await fetch(UI + "/?review=1");
  assert.equal(ui.status, 200);
  assert.match(await ui.text(), /Scenario workspace/);
  const health = await (await fetch(UI + "/bridge/health")).json();
  assert.equal(health.status, "ok");
  assert.equal(health.services, "mock");
  const events = await (await fetch(UI + "/wm/api/events")).json();
  assert.ok(events.length >= 3);
});
test("static server does not expose project files or traversal", async () => {
  for (const path of [
    "/package.json",
    "/.env",
    "/..%2fpackage.json",
    "/%2e%2e%5cpackage.json",
    "/bridge/.env",
  ]) {
    const r = await fetch(UI + path);
    assert.ok([403, 404].includes(r.status), `${path} returned ${r.status}`);
  }
});
test("bridge validates malformed events and denies unrelated origins", async () => {
  const invalid = await fetch(UI + "/bridge/predict", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: 2 }),
  });
  assert.equal(invalid.status, 400);
  const cross = await fetch(BRIDGE + "/predict", {
    method: "POST",
    headers: {
      Origin: "https://unrelated.example",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ title: "Blocked" }),
  });
  assert.equal(cross.status, 403);
});
test("UI proxy enforces local origin before forwarding all request methods", async () => {
  for (const [path, method] of [
    ["/bridge/health", "GET"],
    ["/bridge/predict", "POST"],
    ["/bridge/predict", "OPTIONS"],
    ["/wm/inject", "POST"],
  ]) {
    const r = await fetch(UI + path, {
      method,
      headers: {
        Origin: "https://unrelated.example",
        "Content-Type": "application/json",
      },
    });
    assert.equal(r.status, 403, `${method} ${path} must reject foreign origin`);
    assert.equal(r.headers.get("access-control-allow-origin"), null);
  }
  const accepted = await fetch(UI + "/bridge/health", {
    headers: { Origin: UI },
  });
  assert.equal(
    accepted.status,
    200,
    "configured local UI origin must still work",
  );
});
