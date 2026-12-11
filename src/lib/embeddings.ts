const EMBED_URL = process.env.EMBED_URL;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let extractor: any = null;

async function getLocalExtractor() {
  if (!extractor) {
    const { pipeline, env } = await import("@xenova/transformers");
    env.cacheDir = "/tmp/transformers-cache";
    extractor = await pipeline(
      "feature-extraction",
      "Xenova/all-MiniLM-L6-v2"
    );
  }
  return extractor;
}

export async function getEmbeddings(texts: string[]): Promise<number[][]> {
  if (EMBED_URL) {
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

  const ext = await getLocalExtractor();
  const embeddings: number[][] = [];
  for (const text of texts) {
    const output = await ext(text, {
      pooling: "mean",
      normalize: true,
    });
    embeddings.push(Array.from(output.data));
  }
  return embeddings;
}

export async function getQueryEmbedding(text: string): Promise<number[]> {
  const [embedding] = await getEmbeddings([text]);
  return embedding;
}
