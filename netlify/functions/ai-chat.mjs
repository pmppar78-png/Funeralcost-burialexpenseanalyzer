// AI chat endpoint (served at /api/ai-chat).
// RETIRED December 23, 2026: the paid OpenAI chat backend is switched off.
// This endpoint makes ZERO calls to api.openai.com (or any AI provider) and
// returns a clean static JSON response pointing callers to the free,
// client-side Quote & Overcharge Auditor on /chat.html.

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

function corsHeaders(origin) {
  return {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": isAllowedOrigin(origin) ? origin : "https://funeralcostanalyzer.com",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Cache-Control": "no-store",
    "Vary": "Origin"
  };
}

const RETIRED_REPLY =
  "The AI chat guide has been retired. Please use the free Quote & Overcharge Auditor on https://funeralcostanalyzer.com/chat.html, " +
  "which checks a funeral home quote for FTC Funeral Rule red flags and looks up real posted local General Price Lists by ZIP code, " +
  "all in your browser. If you may hurt yourself, call or text 988. In an emergency, call 911.";

export default async (req) => {
  const origin = req.headers.get("origin") || "";
  if (req.method === "OPTIONS") {
    return new Response("", { status: 200, headers: corsHeaders(origin) });
  }
  return new Response(JSON.stringify({
    reply: RETIRED_REPLY,
    retired: true,
    auditor_url: "https://funeralcostanalyzer.com/chat.html",
    hasAffiliate: false
  }), { status: 200, headers: corsHeaders(origin) });
};

// Served at /api/ai-chat.
export const config = {
  path: "/api/ai-chat",
};
