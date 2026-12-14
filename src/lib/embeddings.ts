const EMBED_URL = process.env.EMBED_URL;
const GOOGLE_AI_KEY = process.env.GOOGLE_AI_KEY;

export async function getEmbeddings(texts: string[]): Promise<number[][]> {
  if (EMBED_URL) {
    const res = await fetch(EMBED_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texts }),
    });

    if (!res.ok) {
      throw new Error(`Embedding server error: ${await res.text()}`);
    }

    const { embeddings } = await res.json();
    return embeddings;
  }

  if (!GOOGLE_AI_KEY) {
    throw new Error("Set EMBED_URL or GOOGLE_AI_KEY environment variable");
  }

  const results: number[][] = [];

  for (const text of texts) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1/models/gemini-embedding-001:embedContent?key=${GOOGLE_AI_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: { parts: [{ text }] },
          outputDimensionality: 384,
        }),
      }
    );

    if (!res.ok) {
      const errorBody = await res.text();
      throw new Error(`Google AI embedding error ${res.status}: ${errorBody}`);
    }

    const data = await res.json();
    results.push(data.embedding.values);
  }

  return results;
}

export async function getQueryEmbedding(text: string): Promise<number[]> {
  const [embedding] = await getEmbeddings([text]);
  return embedding;
}
