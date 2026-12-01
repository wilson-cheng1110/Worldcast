# Worldcast roadmap

This public source edition preserves an integration prototype. Runtime and model-backed workflows were not exercised when the edition was prepared.

## Included

- JavaScript bridge, browser interface and mock services.
- Job progress, report presentation, watch signals and notification code.
- Unit, contract and integration test source.

## Before using the mock workflow

Follow README configuration for local endpoints, watchlist storage and your model provider. The quickstart script starts processes but does not supply those configuration overrides. Validate the workflow in your own environment.

## Future integration work

- Verify current upstream WorldMonitor and MiroFish contracts.
- Implement and exercise the complete real-service simulation lifecycle.
- Replace legacy container-image assumptions with a documented build process.
- Reproduce tests and publish dated evidence before claiming a working release.

The included Docker Compose file is a legacy integration sketch; it is not a verified deployment path. No claim of prediction accuracy or production readiness is made.
