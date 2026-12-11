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

  const requests = texts.map((text) => ({
    model: "models/text-embedding-004",
    content: { parts: [{ text }] },
    outputDimensionality: 384,
  }));

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:batchEmbedContents?key=${GOOGLE_AI_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requests }),
    }
  );

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Google AI embedding error ${res.status}: ${errorBody}`);
  }

  const data = await res.json();
  return data.embeddings.map(
    (e: { values: number[] }) => e.values
  );
}

export async function getQueryEmbedding(text: string): Promise<number[]> {
  const [embedding] = await getEmbeddings([text]);
  return embedding;
}
