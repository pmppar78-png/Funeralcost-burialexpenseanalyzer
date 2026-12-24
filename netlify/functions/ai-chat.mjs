// AI chat endpoint (served at /api/ai-chat).
// Uses the OpenAI-compatible credentials that Netlify AI Gateway injects
// into the modern function runtime (OPENAI_API_KEY / OPENAI_BASE_URL).

import { SYSTEM_PROMPT, AFFILIATE_DOMAINS } from "./chat-config.mjs";
import { isCrisis, CRISIS_REPLY } from "./crisis.mjs";
import { checkRateLimit, LIMIT_MESSAGE } from "./lib/rate-limit.mjs";

// Same-origin plus this site's Netlify draft/preview hosts. The old "*" let any website call this endpoint.
const ALLOWED_ORIGINS = ["https://funeralcostanalyzer.com", "https://www.funeralcostanalyzer.com"];

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  try {
    const host = new URL(origin).hostname;
    return origin.startsWith("https://") && (
      host === "funeralcostanalyzer.netlify.app" ||
      host.endsWith("--funeralcostanalyzer.netlify.app")
    );
  } catch {
    return false;
  }
}

function isAllowedReferer(referer) {
  if (!referer) return false;
  if (ALLOWED_ORIGINS.some((o) => referer.startsWith(o + "/"))) return true;
  try {
    return isAllowedOrigin(new URL(referer).origin);
  } catch {
    return false;
  }
}

function corsHeaders(origin) {
  return {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": isAllowedOrigin(origin) ? origin : "https://funeralcostanalyzer.com",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

function hasAffiliateLink(text) {
  const urls = text.match(/https?:\/\/[^\s)<>"\]]+/g) || [];
  return urls.some((u) => {
    let h = "";
    try { h = new URL(u.replace(/[.,;:!?]+$/, "")).hostname.replace(/^www\./, "").toLowerCase(); } catch { return false; }
    return AFFILIATE_DOMAINS.some((d) => h === d || h.endsWith("." + d));
  });
}

const MODEL = "gpt-6-luna";
const MAX_CONVERSATION_MESSAGES = 20;
const MAX_MESSAGE_CHARS = 8000; // Keep in sync with script.js. Raised from 2000 so a typical itemized quote or compact GPL can be pasted with the audit prompt.
const REQUEST_TIMEOUT_MS = 25000;

function reply(status, text, extraOrOrigin, originMaybe) {
  let extra = {};
  let origin = "";
  if (typeof extraOrOrigin === "string") {
    origin = extraOrOrigin;
  } else {
    extra = extraOrOrigin || {};
    origin = originMaybe || "";
  }
  return new Response(JSON.stringify({ reply: text, ...extra }), { status, headers: corsHeaders(origin) });
}

export default async (req, context) => {
  const origin = req.headers.get("origin") || "";
  const referer = req.headers.get("referer") || "";

  if (req.method === "OPTIONS") {
    return new Response("", { status: 200, headers: corsHeaders(origin) });
  }

  if (req.method !== "POST") {
    return reply(405, "Please send a POST request with your messages.", {}, origin);
  }

  const okOrigin = origin ? isAllowedOrigin(origin) : isAllowedReferer(referer);
  if (!okOrigin) {
    return reply(403, "Forbidden.", {}, origin);
  }

  const ip = (context && context.ip) || req.headers.get("x-nf-client-connection-ip") || "unknown";
  // Durable per-IP limit (Netlify Blobs), checked before validation and before any OpenAI call.
  const rl = await checkRateLimit(ip === "unknown" ? "" : ip);
  if (rl.limited) {
    return new Response(JSON.stringify({ reply: LIMIT_MESSAGE, rateLimited: true }), {
      status: 429,
      headers: { ...corsHeaders(origin), "Retry-After": String(rl.retryAfter || 600) }
    });
  }

  let body;
  try {
    const raw = await req.text();
    body = JSON.parse(raw || "{}");
  } catch (err) {
    return reply(400, "I had trouble understanding that request. Please try again.", origin);
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];

  if (messages.length === 0) {
    return reply(400, "No messages were provided. Please type a message and try again.", origin);
  }

  const apiKey = process.env.OPENAI_API_KEY;
  const baseUrl = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");

  if (!apiKey) {
    return reply(
      200,
      "I couldn't access the AI service because the API key is not available on the server. " +
        "The site owner will need to check the AI Gateway configuration and redeploy."
    , origin);
  }

  // Only user/assistant turns are accepted; any client "system" message is
  // dropped and the server-side prompt is used instead.
  let turns = messages
    .filter((msg) => msg && (msg.role === "user" || msg.role === "assistant") && typeof msg.content === "string")
    .map((msg) => ({ role: msg.role, content: msg.content.slice(0, MAX_MESSAGE_CHARS) }));
  if (turns.length > MAX_CONVERSATION_MESSAGES) {
    turns = turns.slice(turns.length - MAX_CONVERSATION_MESSAGES);
  }
  // Crisis screen before any model call: fixed resources, no products, no links.
  if (turns.some((m) => m.role === "user" && isCrisis(m.content))) {
    return new Response(JSON.stringify({ reply: CRISIS_REPLY, hasAffiliate: false, crisis: true }), { status: 200, headers: corsHeaders(origin) });
  }
  const managedMessages = turns.length ? [{ role: "system", content: SYSTEM_PROMPT }, ...turns] : [];

  if (managedMessages.length === 0) {
    return reply(400, "No valid messages were provided. Please type a message and try again.", origin);
  }

  let apiResponse;
  try {
    apiResponse = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: MODEL,
        messages: managedMessages,
        temperature: 0.7,
        max_completion_tokens: 1600
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
  } catch (error) {
    if (error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      return reply(
        504,
        "The request to the AI service timed out. This can happen during peak usage. Please try again in a moment."
      , origin);
    }
    return reply(
      500,
      "I'm having trouble reaching the AI service right now. Please try again in a moment."
    , origin);
  }

  // Handle rate limiting specifically
  if (apiResponse.status === 429) {
    return reply(429, "The AI service is experiencing high demand right now. Please wait a moment and try again.", origin);
  }

  // Handle authentication errors
  if (apiResponse.status === 401 || apiResponse.status === 403) {
    return reply(
      apiResponse.status,
      "There is an issue with the AI service configuration. The site owner has been notified. Please try again later."
    , origin);
  }

  let parsed;
  try {
    parsed = JSON.parse((await apiResponse.text()) || "{}");
  } catch (err) {
    return reply(502, "I received an unexpected response from the AI service. Please try again in a moment.", origin);
  }

  if (!apiResponse.ok) {
    const dres = reply(
      apiResponse.status,
      "I'm having trouble reaching the AI service right now. " +
        "Please try again in a moment. If this continues, the issue is temporary and should resolve shortly."
    , origin);
    const dh = new Headers(dres.headers);
    dh.set("X-ESG-Diag", encodeURIComponent("up=" + apiResponse.status + " " + JSON.stringify(parsed).slice(0, 600)).slice(0, 1500));
    return new Response(dres.body, { status: dres.status, headers: dh });
    return reply(
      apiResponse.status,
      "I'm having trouble reaching the AI service right now. " +
        "Please try again in a moment. If this continues, the issue is temporary and should resolve shortly."
    , origin);
  }

  const content = parsed?.choices?.[0]?.message?.content?.trim();
  if (!content) {
    return reply(200, "I'm not sure how to respond to that right now, but you can try asking again or in a different way.", { hasAffiliate: false }, origin);
  }
  return reply(200, content, { hasAffiliate: hasAffiliateLink(content) }, origin);
};

// Served at /api/ai-chat. Rate limiting is done in code above (Netlify Blobs).
export const config = {
  path: "/api/ai-chat",
};
