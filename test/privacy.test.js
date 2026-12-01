import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
test("local-model HTTP redirects are rejected without contacting the destination", async () => {
  let sourceRequests = 0,
    destinationRequests = 0;
  const destination = createServer((req, res) => {
    destinationRequests++;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        choices: [{ message: { content: "Unexpected redirected response" } }],
      }),
    );
  });
  await new Promise((resolve) => destination.listen(0, "127.0.0.1", resolve));
  const source = createServer((req, res) => {
    sourceRequests++;
    res.writeHead(307, {
      Location: `http://127.0.0.1:${destination.address().port}/chat/completions`,
    });
    res.end();
  });
  await new Promise((resolve) => source.listen(0, "127.0.0.1", resolve));
  try {
    const child = spawn(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        "import {llmCall} from './bridge/llm.js';try{await llmCall('Synthetic redirect privacy test');process.exitCode=2;}catch(error){console.log('REDIRECT_REJECTED');}",
      ],
      {
        env: {
          ...process.env,
          WORLDCAST_MODE: "ollama",
          LLM_BASE_URL: `http://127.0.0.1:${source.address().port}/v1`,
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    let output = "";
    child.stdout.on("data", (data) => (output += data));
    const code = await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("exit", resolve);
    });
    assert.equal(code, 0);
    assert.match(output, /REDIRECT_REJECTED/);
    assert.equal(sourceRequests, 1);
    assert.equal(destinationRequests, 0);
  } finally {
    await Promise.all(
      [source, destination].map(
        (server) => new Promise((resolve) => server.close(resolve)),
      ),
    );
  }
});
