# Worldcast roadmap

## Working local workflow

- Reproducible npm workspace install and one-command local startup.
- Mock event feed → asynchronous mock simulation → structured report → persisted watch signals.
- Synthetic confirming event → matching → WebSocket notification → history update.
- Explicit default offline fixture mode; optional loopback-only Ollama summaries and matching.
- Responsive dashboard, useful empty/error states, request validation and local origin restrictions.
- Unit and HTTP/WebSocket regression tests, including path confinement and malformed data.

## Next integration work

- Verify current upstream WorldMonitor and MiroFish API contracts.
- Exercise the complete real simulation lifecycle with progress, cancellation and recovery.
- Persist reports and job state across process restarts.
- Add bounded queueing and stronger operational controls before multi-user use.
- Replace the legacy Docker Compose sketch with a tested build and deployment path.
- Evaluate factual grounding and predictive quality separately from software workflow tests.

Current demo reports are fictional examples. No production-readiness or prediction-accuracy claim is made.
