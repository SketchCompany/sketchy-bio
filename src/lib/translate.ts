import "server-only";

// DeepL API Free: 500,000 characters/month at no cost. Keys of the free plan
// end in ":fx" and use the api-free host.
export function translationEnabled(): boolean {
  return !!process.env.DEEPL_API_KEY?.trim();
}

export async function translateDeToEn(texts: string[]): Promise<string[]> {
  const key = process.env.DEEPL_API_KEY?.trim();
  if (!key) throw new Error("DEEPL_API_KEY ist nicht gesetzt");
  const idx = texts.map((t, i) => (t.trim() ? i : -1)).filter((i) => i >= 0);
  const out = texts.map(() => "");
  if (idx.length === 0) return out;
  const host = key.endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com";
  const res = await fetch(`${host}/v2/translate`, {
    method: "POST",
    headers: { Authorization: `DeepL-Auth-Key ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      text: idx.map((i) => texts[i]),
      source_lang: "DE",
      target_lang: "EN-GB",
      preserve_formatting: true,
      // Keep markdown links/formatting intact.
      tag_handling: undefined,
    }),
    cache: "no-store",
  });
  if (res.status === 456) throw new Error("DeepL-Kontingent für diesen Monat aufgebraucht");
  if (!res.ok) throw new Error(`DeepL-Fehler ${res.status}`);
  const json = (await res.json()) as { translations: { text: string }[] };
  idx.forEach((i, k) => (out[i] = json.translations[k]?.text ?? ""));
  return out;
}
