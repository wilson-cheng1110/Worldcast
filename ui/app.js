const $ = (id) => document.getElementById(id);
let bridgePort = 4000;
let busy = false,
  connected = false,
  currentEvent = null,
  currentSignals = [],
  mode = "offline";
const el = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
async function api(path, body) {
  const r = await fetch(
    path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || `Service returned ${r.status}`);
  return data;
}
function message(id, text) {
  $(id).textContent = text;
  $(id).hidden = !text;
}
function page(id) {
  document.querySelectorAll(".page").forEach((n) => (n.hidden = n.id !== id));
  document.querySelectorAll("nav button").forEach((n) => {
    n.classList.toggle("selected", n.dataset.page === id);
    if (n.dataset.page === id) n.setAttribute("aria-current", "page");
    else n.removeAttribute("aria-current");
  });
  if (id === "history") loadHistory();
}
document
  .querySelectorAll("nav button")
  .forEach((n) => (n.onclick = () => page(n.dataset.page)));
$("choose-event").onclick = () => page("feed");
$("refresh").onclick = loadFeed;
$("refresh-history").onclick = loadHistory;
function setBusy(value) {
  busy = value;
  document
    .querySelectorAll(".run,.followup button")
    .forEach((n) => (n.disabled = value || !connected));
  $("job-status").textContent = value ? "Simulation running" : "Ready";
}
async function loadFeed() {
  try {
    const events = await api("/wm/api/events");
    $("events").replaceChildren();
    if (!events.length)
      $("events").append(
        el("p", "No events available. Refresh the feed to try again."),
      );
    for (const event of events) {
      const row = el("article", undefined, "event");
      const detail = el("div");
      detail.append(
        el("div", `${event.region} · ${event.category}`, "meta"),
        el("h3", event.title),
        el("p", event.description),
        el("div", `${event.source} · Example fixture`, "meta"),
      );
      const button = el("button", "Run scenario", "run");
      button.disabled = busy || !connected;
      button.onclick = () => predict(event);
      row.append(detail, button);
      $("events").append(row);
    }
  } catch (e) {
    $("events").replaceChildren(
      el("p", `Feed unavailable: ${e.message}. Use Refresh feed to retry.`),
    );
  }
}
async function predict(event) {
  if (busy) return;
  message("error", "");
  message("notice", "");
  currentEvent = event;
  page("report");
  $("report-title").textContent = event.title;
  $("progress").hidden = false;
  $("bar").value = 2;
  $("stage").textContent = "Queuing mock simulation…";
  setBusy(true);
  try {
    await api("/bridge/predict", event);
  } catch (e) {
    $("progress").hidden = true;
    setBusy(false);
    message("error", e.message);
  }
}
function renderReport(report, signals) {
  $("report-content").replaceChildren();
  $("report-content").append(
    el(
      "p",
      mode === "offline"
        ? "Offline fixture report · Deterministic extraction. No inference or independent verification."
        : "Local Ollama summary of a scripted simulation fixture. No prediction validation.",
      "hint",
    ),
  );
  for (const [key, title] of [
    ["markets", "Markets"],
    ["geopolitics", "Geopolitics"],
    ["supply_chain", "Supply chain"],
  ]) {
    const block = el("section", undefined, "report-block");
    block.append(el("h3", title));
    const list = el("ul");
    for (const item of report[key] || []) list.append(el("li", item));
    if (!list.children.length)
      block.append(el("p", "No observations returned for this category."));
    else block.append(list);
    $("report-content").append(block);
  }
  const block = el("section", undefined, "report-block");
  block.append(
    el("h3", "Watch signals"),
    el(
      "p",
      "Inject a synthetic event to test the matching and notification loop.",
      "hint",
    ),
  );
  for (const signal of signals) block.append(signalRow(signal, true));
  $("report-content").append(block);
  const form = el("form", undefined, "followup");
  const label = el("label", "Explore a what-if");
  label.htmlFor = "followup";
  const row = el("div");
  const input = el("input");
  input.id = "followup";
  input.placeholder = "What if the disruption lasts longer?";
  input.required = true;
  input.maxLength = 500;
  const button = el("button", "Run follow-up");
  button.type = "submit";
  row.append(input, button);
  form.append(label, row);
  form.onsubmit = (e) => {
    e.preventDefault();
    const question = input.value.trim();
    if (question && currentEvent)
      predict({
        ...currentEvent,
        title:
          currentEvent.title.split(" [What-if:")[0] +
          " [What-if: " +
          question +
          "]",
        description:
          (currentEvent.description || "") +
          "\nFollow-up question: " +
          question,
      });
  };
  if (mode === "offline")
    form.append(
      el(
        "p",
        "Fixture mode reuses the scripted scenario; it does not reason about your question.",
        "hint",
      ),
    );
  $("report-content").append(form);
}
function signalRow(signal, allowInject) {
  const row = el("div", undefined, "signal");
  row.dataset.signal = signal.id;
  const detail = el("div");
  detail.append(
    el("p", signal.text),
    el(
      "small",
      `${signal.status === "confirmed" ? "Demo match confirmed" : "Watching"} · ${signal.timeframe_days} days · ${signal.category || "general"}`,
      signal.status === "confirmed" ? "confirmed" : "",
    ),
  );
  if (signal.wm_event_title)
    detail.append(el("div", signal.wm_event_title, "meta"));
  row.append(detail);
  if (allowInject && signal.status === "watching") {
    const button = el("button", "Inject demo match", "quiet");
    button.onclick = async () => {
      button.disabled = true;
      try {
        await api("/wm/inject", {
          id: "demo_" + Date.now(),
          title: "Synthetic confirmation: " + signal.text,
          description: signal.text,
          category: signal.category,
          source: "Worldcast fixture",
          published_at: new Date().toISOString(),
        });
        button.textContent = "Checking match…";
        message(
          "notice",
          "Synthetic event injected. Waiting for the matcher to check it.",
        );
      } catch (e) {
        button.disabled = false;
        message("error", e.message);
      }
    };
    row.append(button);
  }
  return row;
}
async function loadHistory() {
  try {
    const all = await api("/bridge/history");
    $("history-content").replaceChildren();
    if (!all.length) {
      $("history-content").append(
        el("h3", "No watch signals yet."),
        el(
          "p",
          "Run a scenario from the event feed. Its signals will appear here.",
        ),
      );
      return;
    }
    for (const s of [...all].reverse())
      $("history-content").append(signalRow(s, true));
  } catch (e) {
    $("history-content").replaceChildren(
      el("p", `History unavailable: ${e.message}. Refresh to retry.`),
    );
  }
}
function connect() {
  const ws = new WebSocket(`ws://${location.hostname}:${bridgePort}`);
  ws.onopen = async () => {
    connected = true;
    $("connection").textContent = "● Connected locally";
    try {
      const h = await api("/bridge/health");
      setBusy(h.busy);
      if (!h.busy) $("progress").hidden = true;
    } catch {
      setBusy(busy);
    }
  };
  ws.onclose = () => {
    connected = false;
    $("connection").textContent = "Reconnecting…";
    setBusy(busy);
    setTimeout(connect, 2000);
  };
  ws.onerror = () => ws.close();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.type === "progress") {
      $("progress").hidden = false;
      $("bar").value = m.pct;
      $("stage").textContent = m.stage;
    }
    if (m.type === "complete") {
      currentSignals = m.signals;
      $("progress").hidden = true;
      setBusy(false);
      $("job-status").textContent = "Report ready";
      renderReport(m.report, m.signals);
    }
    if (m.type === "error") {
      $("progress").hidden = true;
      setBusy(false);
      message("error", "Simulation failed: " + m.message);
    }
    if (m.type === "signal_confirmed") {
      message(
        "notice",
        "Demo match confirmed: " + m.signal.text + " — synthetic test event.",
      );
      for (const row of document.querySelectorAll("[data-signal]"))
        if (row.dataset.signal === m.signal.id)
          row.replaceWith(signalRow(m.signal, false));
      if (!$("history").hidden) loadHistory();
    }
  };
}
(async () => {
  try {
    const h = await api("/bridge/health");
    mode = h.mode;
    bridgePort = h.websocket_port || 4000;
    busy = h.busy;
    $("mode").textContent =
      mode === "offline"
        ? "Offline fixture · No model"
        : "Local Ollama · Mock upstreams";
  } catch (e) {
    message("error", "Bridge unavailable: " + e.message);
  }
  connect();
  loadFeed();
})();
