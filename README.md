# Worldcast — AI Workflow Integration Prototype

A JavaScript integration project by **Cheng Wui Sum (Wilson Cheng)** connecting event feeds, simulation jobs and notifications. The portfolio focus is the application glue: job lifecycle, progress updates, report presentation and event matching.

**Status:** the included mock workflow is the starting point. Real upstream integration needs additional setup; this is not a validated prediction service. WorldMonitor and MiroFish are separate upstream projects, not work authored here.

## Engineering focus

- Node.js bridge modules for job orchestration, summarisation and watch signals.
- Browser interface with streamed progress and notifications.
- Mock services for a repeatable local workflow.
- Test source and documented environment configuration.

## Local setup

```bash
git clone https://github.com/wilson-cheng1110/Worldcast
cd Worldcast
cp .env.example .env
npm install
npm run quickstart
```

Use Node.js 18 or later and configure Ollama for model-backed summaries. On Windows, copy `.env.example` to `.env` with PowerShell or File Explorer. No live API key is bundled. See [the roadmap](ROADMAP.md) for integration status.

## Validation

The repository includes `npm test` and `npm run test:integration`. These commands were not run during the profile and privacy review; no current pass count or live-service claim is made here.

## Attribution and licence

Built around [WorldMonitor](https://github.com/koala73/worldmonitor) and [MiroFish](https://github.com/666ghj/MiroFish). See [LICENSE](LICENSE) for this repository's licence and respect upstream terms.

[Cheng Wui Sum (Wilson Cheng)](https://github.com/wilson-cheng1110) · [LinkedIn](https://www.linkedin.com/in/wui-sum-cheng/)

## Public source edition

Original Git history, local agent notes and demo media are excluded. The original repository remains private. This edition uses a GitHub noreply commit identity.
