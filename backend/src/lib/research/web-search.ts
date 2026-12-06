import { fetchWhitelistedSourceExcerpt, isWhitelistedSourceUrl } from "@/lib/live-engine/sources";

export interface WebSearchHit {
  title: string;
  url: string;
  snippet: string;
  trusted: boolean;
}

const searchCache = new Map<string, { hits: WebSearchHit[]; expiresAt: number }>();
const SEARCH_CACHE_TTL_MS = 30 * 60 * 1000;
let lastSearchTimestamp = 0;

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, attempt * 400));
      }
    }
  }
  throw lastErr;
}

function isPreferredEducationalDomain(url: string): boolean {
  if (isWhitelistedSourceUrl(url)) return true;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return (
      host.includes("ncert") ||
      host.includes("ignou") ||
      host.includes("nptel") ||
      host.includes("swayam") ||
      host.endsWith(".ac.in") ||
      host.endsWith(".edu.in") ||
      host.endsWith(".gov.in")
    );
  } catch {
    return false;
  }
}

export function getSearchProviderStatus(): {
  configured: boolean;
  provider: "tavily" | "serper" | "brave" | "none";
} {
  if (process.env.TAVILY_API_KEY) return { configured: true, provider: "tavily" };
  if (process.env.SERPER_API_KEY) return { configured: true, provider: "serper" };
  if (process.env.BRAVE_SEARCH_API_KEY) return { configured: true, provider: "brave" };
  return { configured: false, provider: "none" };
}

export async function searchTrustedWeb(
  query: string,
  fallbackUrl?: string
): Promise<{ hits: WebSearchHit[]; provider: string; fromCache: boolean }> {
  const cached = searchCache.get(query);
  if (cached && cached.expiresAt > Date.now()) {
    return { hits: cached.hits, provider: "cache", fromCache: true };
  }

  // Simple rate-limit pacing (min 250ms between live search API calls)
  const waitMs = Math.max(0, 250 - (Date.now() - lastSearchTimestamp));
  if (waitMs > 0) await new Promise((r) => setTimeout(r, waitMs));
  lastSearchTimestamp = Date.now();

  const { provider } = getSearchProviderStatus();
  let hits: WebSearchHit[] = [];

  if (provider === "tavily" && process.env.TAVILY_API_KEY) {
    hits = await withRetry(async () => {
      const res = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY,
          query,
          search_depth: "basic",
          max_results: 5,
        }),
      });
      if (!res.ok) throw new Error(`Tavily HTTP ${res.status}`);
      const json = (await res.json()) as {
        results?: Array<{ title: string; url: string; content: string }>;
      };
      return (json.results || []).map((r) => ({
        title: r.title,
        url: r.url,
        snippet: r.content,
        trusted: isPreferredEducationalDomain(r.url),
      }));
    });
  } else if (provider === "serper" && process.env.SERPER_API_KEY) {
    hits = await withRetry(async () => {
      const res = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers: {
          "X-API-KEY": process.env.SERPER_API_KEY!,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ q: query, num: 5 }),
      });
      if (!res.ok) throw new Error(`Serper HTTP ${res.status}`);
      const json = (await res.json()) as {
        organic?: Array<{ title: string; link: string; snippet: string }>;
      };
      return (json.organic || []).map((r) => ({
        title: r.title,
        url: r.link,
        snippet: r.snippet || "",
        trusted: isPreferredEducationalDomain(r.link),
      }));
    });
  } else if (provider === "brave" && process.env.BRAVE_SEARCH_API_KEY) {
    hits = await withRetry(async () => {
      const res = await fetch(
        `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=5`,
        {
          headers: {
            "X-Subscription-Token": process.env.BRAVE_SEARCH_API_KEY!,
            Accept: "application/json",
          },
        }
      );
      if (!res.ok) throw new Error(`Brave HTTP ${res.status}`);
      const json = (await res.json()) as {
        web?: { results?: Array<{ title: string; url: string; description: string }> };
      };
      return (json.web?.results || []).map((r) => ({
        title: r.title,
        url: r.url,
        snippet: r.description || "",
        trusted: isPreferredEducationalDomain(r.url),
      }));
    });
  } else {
    // 100% FREE zero-API-key research sources: Official whitelist + Wikipedia + DuckDuckGo Instant Answer
    if (fallbackUrl && isWhitelistedSourceUrl(fallbackUrl)) {
      const fetched = await fetchWhitelistedSourceExcerpt(fallbackUrl).catch(() => null);
      if (fetched?.ok) {
        hits.push({
          title: fetched.title || fallbackUrl,
          url: fallbackUrl,
          snippet: fetched.excerpt.slice(0, 700),
          trusted: true,
        });
      }
    }

    // Wikipedia Open Search / Summary API + DuckDuckGo Instant Answer (free, zero-key)
    const cleanTerm = query
      .replace(/site:\S+/gi, "")
      .replace(/\bOR\b/g, " ")
      .replace(/syllabus|previous year|important questions|exam pattern|updates|2025|2026|India/gi, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 65);

    if (cleanTerm.length >= 3) {
      try {
        const wikiRes = await fetch(
          `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanTerm)}&format=json&srlimit=3`,
          { signal: AbortSignal.timeout(7000) }
        );
        if (wikiRes.ok) {
          const wJson = (await wikiRes.json()) as {
            query?: { search?: Array<{ title: string; pageid: number; snippet: string }> };
          };
          for (const item of wJson.query?.search || []) {
            hits.push({
              title: item.title,
              url: `https://en.wikipedia.org/?curid=${item.pageid}`,
              snippet: item.snippet.replace(/<[^>]+>/g, ""),
              trusted: true,
            });
          }
        }
      } catch {
        // Offline / network disabled cleanly falls back
      }

      try {
        const ddgRes = await fetch(
          `https://api.duckduckgo.com/?q=${encodeURIComponent(cleanTerm)}&format=json&no_html=1&skip_disambig=1`,
          { signal: AbortSignal.timeout(6000) }
        );
        if (ddgRes.ok) {
          const ddg = (await ddgRes.json()) as {
            Heading?: string;
            AbstractText?: string;
            AbstractURL?: string;
          };
          if (ddg.AbstractText && ddg.AbstractURL) {
            hits.push({
              title: ddg.Heading || cleanTerm,
              url: ddg.AbstractURL,
              snippet: ddg.AbstractText.slice(0, 500),
              trusted: isPreferredEducationalDomain(ddg.AbstractURL),
            });
          }
        }
      } catch {
        // optional DuckDuckGo enrichment
      }
    }
  }

  // Sort trusted official/educational sources first
  hits.sort((a, b) => Number(b.trusted) - Number(a.trusted));
  searchCache.set(query, { hits, expiresAt: Date.now() + SEARCH_CACHE_TTL_MS });

  return { hits, provider, fromCache: false };
}
