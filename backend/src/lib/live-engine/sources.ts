const OFFICIAL_WHITELIST_DOMAINS = [
  "icmai.in",
  "cbic.gov.in",
  "gstcouncil.gov.in",
  "incometax.gov.in",
  "incometaxindia.gov.in",
  "rbi.org.in",
  "sebi.gov.in",
  "ugc.gov.in",
  "education.gov.in",
  "finmin.nic.in",
  "pib.gov.in",
  "mca.gov.in",
  "nta.ac.in",
  "iitjam.ac.in",
];

const BLOCKED_COACHING_KEYWORDS = [
  "chegg",
  "brainly",
  "toppr",
  "byjus",
  "vedantu",
  "testbook",
  "sanfoundry",
  "geeksforgeeks",
  "studocu",
  "coursehero",
];

export function isWhitelistedSourceUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

    if (BLOCKED_COACHING_KEYWORDS.some((kw) => host.includes(kw))) {
      return false;
    }

    if (
      OFFICIAL_WHITELIST_DOMAINS.some(
        (allowed) => host === allowed || host.endsWith(`.${allowed}`)
      )
    ) {
      return true;
    }

    // Allow Indian accredited university / government syllabus pages (.ac.in, .edu.in, .gov.in, .nic.in)
    if (
      host.endsWith(".gov.in") ||
      host.endsWith(".nic.in") ||
      host.endsWith(".ac.in") ||
      host.endsWith(".edu.in")
    ) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

export async function fetchWhitelistedSourceExcerpt(url: string): Promise<{
  ok: boolean;
  title: string;
  excerpt: string;
  error?: string;
}> {
  if (!isWhitelistedSourceUrl(url)) {
    return {
      ok: false,
      title: "",
      excerpt: "",
      error: "URL domain is not in the official whitelist.",
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "SkillPrepBot/1.0 (+official-syllabus-monitor)" },
    });
    clearTimeout(timer);

    if (!res.ok) {
      return { ok: false, title: "", excerpt: "", error: `HTTP ${res.status}` };
    }

    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = titleMatch ? titleMatch[1].trim() : url;
    const stripped = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 3500);

    return { ok: true, title, excerpt: stripped };
  } catch (err) {
    return {
      ok: false,
      title: "",
      excerpt: "",
      error: err instanceof Error ? err.message : "Fetch failed",
    };
  }
}
