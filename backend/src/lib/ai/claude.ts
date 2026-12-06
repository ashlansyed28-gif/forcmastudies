import crypto from "node:crypto";

export const AI_DISCLAIMER =
  "AI can make mistakes. Check important answers with your textbook or teacher.";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface CacheEntry {
  text: string;
  expiresAt: number;
}

const responseCache = new Map<string, CacheEntry>();
const userWindowCounts = new Map<string, { count: number; resetAt: number }>();

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const AI_RATE_LIMIT_PER_HOUR = 30;

export function getActiveFreeAiProvider():
  | "gemini"
  | "groq"
  | "openrouter"
  | "anthropic"
  | "fallback" {
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.GROQ_API_KEY) return "groq";
  if (process.env.OPENROUTER_API_KEY) return "openrouter";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return "fallback";
}

export interface FreeApiGuideItem {
  envVar: string;
  name: string;
  freeTier: string;
  url: string;
  supportsImages: boolean;
  configured: boolean;
}

export function getFreeApiGuide(): FreeApiGuideItem[] {
  return [
    {
      envVar: "GEMINI_API_KEY",
      name: "Google AI Studio (Gemini Flash)",
      freeTier: "Free tier — no credit card required; supports text + photo doubts",
      url: "https://aistudio.google.com/apikey",
      supportsImages: true,
      configured: Boolean(process.env.GEMINI_API_KEY),
    },
    {
      envVar: "GROQ_API_KEY",
      name: "Groq Cloud (Llama 3.3 70B)",
      freeTier: "Free developer tier — ultra-fast step-by-step tutoring",
      url: "https://console.groq.com/keys",
      supportsImages: false,
      configured: Boolean(process.env.GROQ_API_KEY),
    },
    {
      envVar: "OPENROUTER_API_KEY",
      name: "OpenRouter (:free models)",
      freeTier: "Free tier — use :free models at $0 cost",
      url: "https://openrouter.ai/keys",
      supportsImages: false,
      configured: Boolean(process.env.OPENROUTER_API_KEY),
    },
    {
      envVar: "TAVILY_API_KEY",
      name: "Tavily Web Search (Optional)",
      freeTier: "1,000 free real-time searches/month (Wikipedia & official portals work at 0 keys)",
      url: "https://app.tavily.com/",
      supportsImages: false,
      configured: Boolean(process.env.TAVILY_API_KEY),
    },
  ];
}

export function checkAiRateLimit(userId: number): { allowed: boolean; retryAfterSec: number } {
  const key = String(userId);
  const now = Date.now();
  const entry = userWindowCounts.get(key);

  if (!entry || entry.resetAt <= now) {
    userWindowCounts.set(key, { count: 1, resetAt: now + 60 * 60 * 1000 });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (entry.count >= AI_RATE_LIMIT_PER_HOUR) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.resetAt - now) / 1000),
    };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function makeCacheKey(system: string, messages: ChatMessage[]): string {
  return crypto
    .createHash("sha256")
    .update(system + JSON.stringify(messages))
    .digest("hex");
}

function parseDataUrl(dataUrl?: string): { mimeType: string; data: string } | null {
  if (!dataUrl || !dataUrl.startsWith("data:image/")) return null;
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

async function callGeminiFree({
  system,
  messages,
  maxTokens,
  imageBase64,
}: {
  system: string;
  messages: ChatMessage[];
  maxTokens: number;
  imageBase64?: string;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return "";

  const candidateModels = Array.from(
    new Set([process.env.GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-flash-latest"].filter(Boolean) as string[])
  );
  const img = parseDataUrl(imageBase64);

  const contents = messages.map((m, idx) => {
    const isLastUser = idx === messages.length - 1 && m.role === "user";
    const parts: Array<Record<string, unknown>> = [{ text: m.content }];
    if (isLastUser && img) {
      parts.push({ inline_data: { mime_type: img.mimeType, data: img.data } });
    }
    return {
      role: m.role === "assistant" ? "model" : "user",
      parts,
    };
  });

  for (const model of candidateModels) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(12_000),
          body: JSON.stringify({
            system_instruction: { parts: [{ text: system }] },
            contents,
            generationConfig: { maxOutputTokens: maxTokens },
          }),
        }
      );
      if (!res.ok) continue;
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const out =
        json.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || "")
          .join("\n")
          .trim() || "";
      if (out) return out;
    } catch {
      // try next candidate model
    }
  }
  return "";
}

async function callOpenAiCompatibleFree({
  endpoint,
  apiKey,
  models,
  system,
  messages,
  maxTokens,
}: {
  endpoint: string;
  apiKey: string;
  models: string[];
  system: string;
  messages: ChatMessage[];
  maxTokens: number;
}): Promise<string> {
  for (const model of models) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          messages: [
            { role: "system", content: system },
            ...messages.map((m) => ({ role: m.role, content: m.content })),
          ],
        }),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const out = json.choices?.[0]?.message?.content?.trim() || "";
      if (out) return out;
    } catch {
      // try next candidate model
    }
  }
  return "";
}

/**
 * Unified AI helper prioritizing 100% FREE providers first:
 * 1) GEMINI_API_KEY (Google AI Studio free tier + Vision)
 * 2) GROQ_API_KEY (Groq free tier Llama 3.3)
 * 3) OPENROUTER_API_KEY (OpenRouter :free tier)
 * 4) ANTHROPIC_API_KEY (optional if present)
 * 5) Built-in deterministic curriculum fallback
 */
export async function callClaude({
  system,
  messages,
  maxTokens = 900,
  useCache = false,
  imageBase64,
}: {
  system: string;
  messages: ChatMessage[];
  maxTokens?: number;
  useCache?: boolean;
  imageBase64?: string;
}): Promise<{ text: string; fromCache: boolean; usedFallback: boolean }> {
  const cacheKey = useCache && !imageBase64 ? makeCacheKey(system, messages) : null;
  if (cacheKey) {
    const cached = responseCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return { text: cached.text, fromCache: true, usedFallback: false };
    }
  }

  let text = "";
  try {
    if (process.env.GEMINI_API_KEY) {
      text = await callGeminiFree({ system, messages, maxTokens, imageBase64 });
    }
    if (!text && process.env.GROQ_API_KEY) {
      text = await callOpenAiCompatibleFree({
        endpoint: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: process.env.GROQ_API_KEY,
        models: Array.from(
          new Set(
            [process.env.GROQ_MODEL, "openai/gpt-oss-120b", "openai/gpt-oss-20b"].filter(Boolean) as string[]
          )
        ),
        system,
        messages,
        maxTokens,
      });
    }
    if (!text && process.env.OPENROUTER_API_KEY) {
      text = await callOpenAiCompatibleFree({
        endpoint: "https://openrouter.ai/api/v1/chat/completions",
        apiKey: process.env.OPENROUTER_API_KEY,
        models: Array.from(
          new Set(
            [
              process.env.OPENROUTER_MODEL,
              "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
              "google/gemma-4-31b-it:free",
              "nvidia/nemotron-3-ultra-550b-a55b:free",
            ].filter(Boolean) as string[]
          )
        ),
        system,
        messages,
        maxTokens,
      });
    }
    if (!text && process.env.ANTHROPIC_API_KEY) {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": process.env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-latest",
          max_tokens: maxTokens,
          system,
          messages,
        }),
      });
      if (response.ok) {
        const data = (await response.json()) as {
          content?: Array<{ type: string; text?: string }>;
        };
        text =
          data.content
            ?.filter((c) => c.type === "text" && c.text)
            .map((c) => c.text)
            .join("\n")
            .trim() || "";
      }
    }
  } catch (err) {
    console.error("AI provider error:", err);
  }

  if (!text) {
    return { text: "", fromCache: false, usedFallback: true };
  }

  if (cacheKey) {
    responseCache.set(cacheKey, {
      text,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
  }

  return { text, fromCache: false, usedFallback: false };
}

export function buildTrackSystemPrompt(
  trackSlug: "bcom" | "bsc" | "cma",
  contextSummary: string
): string {
  const trackRules =
    trackSlug === "cma"
      ? "Focus on ICMAI CMA syllabus (Foundation, Intermediate, Final): Cost & Management Accounting, Cost Accounting Standards (CAS), Marginal/Standard Costing, Direct & Indirect Taxation (GST, Income Tax), Corporate Laws, and Cost Audit (CRA-1 to 4). Include worked steps and Topper Tips."
      : trackSlug === "bsc"
      ? "Focus on Indian undergraduate BSc concepts: derivations, formulas with SI units, ASCII diagrams in plain text, lab precautions, data science/computing steps, and clear worked numerical steps."
      : "Focus on Indian undergraduate BCom topics: journal entries, accounting formats, GST rules, Excel/Tally steps, Corporate/Business Law, and simple clean text tables.";

  return [
    "You are SkillPrep's patient, encouraging AI Study Coach for Indian undergraduate BCom, BSc, and CMA students.",
    trackRules,
    "Keep answers concise, clear, mobile-readable, and encouraging.",
    contextSummary ? `Student performance context:\n${contextSummary}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}
