// Deterministic fixture adapter. This does not perform inference or validate predictions.
export function offlineReply(prompt) {
  if (prompt.startsWith("Does this incoming")) {
    const signal =
      prompt.match(/Signal: "([\s\S]*?)"\nIncoming event:/)?.[1] || "";
    const incoming =
      prompt.match(/Incoming event: "([\s\S]*?)"\n\nReturn/)?.[1] || "";
    const matched =
      !!signal && incoming.toLowerCase().includes(signal.toLowerCase());
    return JSON.stringify({
      score: matched ? 1 : 0,
      reasoning: matched
        ? "Fixture text matches exactly; no independent verification."
        : "No exact fixture text match.",
    });
  }
  const report = prompt.split("REPORT:\n").at(-1);
  const sentences = report
    .split(/\n+/)
    .filter((line) => line.length > 40 && !line.startsWith("The simulation"))
    .flatMap((line) => line.match(/[^.!?]+[.!?]?/g) || [])
    .map((line) => line.trim())
    .filter(Boolean);
  const markets = sentences
    .filter((s) =>
      /stock|price|market|equiti|bond|premium|revenue|euro|material/i.test(s),
    )
    .slice(0, 3);
  const geopolitics = sentences
    .filter((s) =>
      /government|China retaliates|EU |political|opposition|Fed|official|council/i.test(
        s,
      ),
    )
    .slice(0, 3);
  const supply_chain = sentences
    .filter((s) =>
      /supply|logistic|freight|infrastructure|manufactur|input|inventory/i.test(
        s,
      ),
    )
    .slice(0, 3);
  const selected = [
    ...new Set([...markets, ...geopolitics, ...supply_chain]),
  ].slice(0, 3);
  return JSON.stringify({
    markets,
    geopolitics,
    supply_chain,
    signals: selected.map((text) => ({
      text,
      timeframe_days: 30,
      category: markets.includes(text) ? "markets" : "geopolitics",
    })),
    mode: "offline",
    notice:
      "Scripted example report with deterministic sentence extraction. Signals are fictional examples.",
  });
}
