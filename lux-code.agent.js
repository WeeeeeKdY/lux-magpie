// Lux Code as a Magpie agent.
//
// Lux Code is a pi fork with its own config dir (~/.lux/agent): providers live in
// models.json, and the model a session starts on is defaultProvider + defaultModel in
// settings.json (packages/agent/docs/settings.md in the lux-code repo). connect owns the
// `magpie` provider inside models.json; the Agents row writes the pick into settings.json,
// so a new `lux` session starts on the model chosen in Magpie.
//
// Runs in Magpie on moejs: one file, nothing imported.

export const agent = {
  id: "lux-code",
  name: "Lux Code",
  icon: "https://raw.githubusercontent.com/WeeeeeKdY/lux-magpie/main/lux-logo.svg",
  bin: "lux",
  dir: "~/.lux/agent",
  config: "~/.lux/agent/models.json",
  format: "json",
  startup: {
    config: "~/.lux/agent/settings.json",
    format: "json",
    model: "defaultModel",
    // the provider id connect writes below
    keys: { defaultProvider: "magpie" },
  },
  notice:
    "New Lux Code sessions start on this model; /model inside Lux still switches. 新开的 Lux Code 会话从这个模型开始；Lux 里的 /model 仍可切换。",
};

// Lux's thinking levels (packages/agent/docs/models.md): off, minimal, low, medium, high,
// xhigh, max. Magpie names the effort "none" for off.
const thinkingLevels = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];

function perMillion(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n * 1_000_000 : 0;
}

function modelEntry(model) {
  const efforts = model.efforts || [];
  const entry = {
    id: model.id,
    name: model.name || model.id,
    input: model.images ? ["text", "image"] : ["text"],
    reasoning: efforts.length > 0,
  };
  // Unknown limits are left to Lux's defaults; zero is invalid in its schema.
  if (model.context > 0) entry.contextWindow = model.context;
  // A published output limit cannot exceed the context window elsewhere in Lux.
  if (model.output > 0) entry.maxTokens = model.context > 0 ? Math.min(model.output, model.context) : model.output;
  if (efforts.length > 0) {
    entry.thinkingLevelMap = {};
    for (const level of thinkingLevels) {
      const effort = level === "off" ? "none" : level;
      entry.thinkingLevelMap[level] = efforts.includes(effort) ? effort : null;
    }
  }
  // pricing is USD per token as decimal strings; Lux wants USD per million tokens.
  const pricing = model.pricing;
  if (pricing) {
    entry.cost = {
      input: perMillion(pricing.prompt),
      output: perMillion(pricing.completion),
      cacheRead: perMillion(pricing.input_cache_read),
      cacheWrite: perMillion(pricing.input_cache_write),
    };
  }
  return entry;
}

export function connect({ gateway, models }) {
  // Stash and restore the provider as one unit: writing only leaves would leave an empty
  // `providers.magpie` behind after disconnect when no provider existed before. Other
  // provider ids stay outside this plugin's ownership.
  return {
    "providers.magpie": {
      name: "Magpie",
      baseUrl: gateway.v1,
      apiKey: gateway.key,
      api: "openai-completions",
      models: (models || []).map(modelEntry),
    },
  };
}
