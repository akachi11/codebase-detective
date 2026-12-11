const EMBED_URL = process.env.EMBED_URL || "http://localhost:3001";

export async function getEmbeddings(texts: string[]): Promise<number[][]> {
  const res = await fetch(EMBED_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ texts }),
  });

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`Embedding server error: ${error}`);
  }

  const { embeddings } = await res.json();
  return embeddings;
}

export async function getQueryEmbedding(text: string): Promise<number[]> {
  const [embedding] = await getEmbeddings([text]);
  return embedding;
}
