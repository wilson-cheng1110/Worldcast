import { offlineReply } from "./offline.js";
const BASE_URL = process.env.LLM_BASE_URL || "http://127.0.0.1:11434/v1";
const MODEL = process.env.LLM_MODEL_NAME || "qwen2.5:7b-instruct";
export async function llmCall(prompt) {
  if (process.env.WORLDCAST_MODE !== "ollama") return offlineReply(prompt);
  const base = new URL(BASE_URL);
  if (!["127.0.0.1", "localhost", "[::1]"].includes(base.hostname))
    throw new Error("Local Ollama mode requires a loopback LLM URL");
  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(120000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: "user", content: prompt }],
      temperature: 0,
      max_tokens: 1400,
    }),
  });
  if (!res.ok) throw new Error(`Local model returned HTTP ${res.status}`);
  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string")
    throw new Error("Local model returned no text");
  return content;
}
