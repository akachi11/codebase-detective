const EMBED_URL = process.env.EMBED_URL;
const HF_TOKEN = process.env.HF_TOKEN;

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

  if (HF_TOKEN) {
    const res = await fetch(
      "https://api-inference.huggingface.co/models/sentence-transformers/all-MiniLM-L6-v2",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${HF_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          inputs: texts,
          options: { wait_for_model: true },
        }),
      }
    );

    if (!res.ok) {
      const error = await res.text();
      throw new Error(`HuggingFace API error: ${error}`);
    }

    return res.json();
  }

  throw new Error(
    "No embedding backend configured. Set EMBED_URL or HF_TOKEN."
  );
}

export async function getQueryEmbedding(text: string): Promise<number[]> {
  const [embedding] = await getEmbeddings([text]);
  return embedding;
}
