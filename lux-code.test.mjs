// What connect() hands Magpie — the shape Lux's models.json expects
// (packages/agent/schemas/models.schema.json in the lux-code repo).
import assert from "node:assert/strict";
import { agent, connect } from "./lux-code.agent.js";

const gateway = { url: "http://127.0.0.1:3425", v1: "http://127.0.0.1:3425/v1", key: "magpie-agent-key" };
const model = {
  id: "auto/gpt-5.6-luna",
  name: "GPT-5.6 Luna",
  context: 922000,
  output: 128000,
  images: true,
  efforts: ["none", "low", "medium", "high", "max"],
  pricing: { prompt: "0.0000002", completion: "0.0000012", input_cache_read: "0.00000002", input_cache_write: "0.00000025" },
};

const patch = connect({ gateway, models: [model, { id: "plain" }] });
const provider = patch["providers.magpie"];

assert.equal(agent.id, "lux-code");
assert.equal(agent.bin, "lux");
assert.equal(agent.config, "~/.lux/agent/models.json");
assert.equal(agent.startup.model, "defaultModel");
assert.deepEqual(agent.startup.keys, { defaultProvider: "magpie" });

assert.equal(provider.name, "Magpie");
assert.equal(provider.baseUrl, gateway.v1);
assert.equal(provider.apiKey, gateway.key);
assert.equal(provider.api, "openai-completions");
assert.equal(provider.models.length, 2);

const [first, plain] = provider.models;
assert.equal(first.id, "auto/gpt-5.6-luna");
assert.equal(first.name, "GPT-5.6 Luna");
assert.deepEqual(first.input, ["text", "image"]);
assert.equal(first.reasoning, true);
assert.equal(first.contextWindow, 922000);
assert.equal(first.maxTokens, 128000);
// efforts includes none/low/medium/high/max → off maps to none, minimal/xhigh are null
assert.deepEqual(first.thinkingLevelMap, {
  off: "none",
  minimal: null,
  low: "low",
  medium: "medium",
  high: "high",
  xhigh: null,
  max: "max",
});
// pricing is per token; Lux wants per million (compare with tolerance: 0.0000002*1e6
// lands on 0.19999999999999998 in binary floating point)
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≈ ${expected}`);
near(first.cost.input, 0.2);
near(first.cost.output, 1.2);
near(first.cost.cacheRead, 0.02);
near(first.cost.cacheWrite, 0.25);

// no metadata at all → sane defaults, no zero/NaN limits
assert.equal(plain.id, "plain");
assert.equal(plain.name, "plain");
assert.deepEqual(plain.input, ["text"]);
assert.equal(plain.reasoning, false);
assert.equal("contextWindow" in plain, false);
assert.equal("maxTokens" in plain, false);
assert.equal("thinkingLevelMap" in plain, false);

// an empty catalog still yields a valid provider shell
assert.deepEqual(connect({ gateway, models: [] })["providers.magpie"].models, []);

console.log("lux-code magpie agent: all assertions passed");
