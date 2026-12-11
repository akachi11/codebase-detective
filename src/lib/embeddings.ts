const EMBED_URL = process.env.EMBED_URL;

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

  const hfToken = process.env.HF_TOKEN;
  if (!hfToken) {
    throw new Error("Set EMBED_URL or HF_TOKEN environment variable");
  }

  const results: number[][] = [];

  for (const text of texts) {
    let res: Response;
    try {
      res = await fetch(
        "https://router.huggingface.co/hf-inference/models/sentence-transformers/all-MiniLM-L6-v2",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${hfToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            inputs: text,
            options: { wait_for_model: true },
          }),
        }
      );
    } catch (fetchErr: unknown) {
      const cause =
        fetchErr instanceof Error && "cause" in fetchErr
          ? String((fetchErr as unknown as Record<string, unknown>).cause)
          : "";
      throw new Error(
        `HF API network error: ${fetchErr}${cause ? ` | cause: ${cause}` : ""}`
      );
    }

    if (!res.ok) {
      const errorBody = await res.text();
      throw new Error(
        `HuggingFace API error ${res.status}: ${errorBody}`
      );
    }

    const data = await res.json();

    if (Array.isArray(data) && Array.isArray(data[0])) {
      const tokens: number[][] = data;
      const dim = tokens[0].length;
      const mean = new Array(dim).fill(0);
      for (const tok of tokens) {
        for (let i = 0; i < dim; i++) mean[i] += tok[i];
      }
      for (let i = 0; i < dim; i++) mean[i] /= tokens.length;
      const norm = Math.sqrt(mean.reduce((s, v) => s + v * v, 0));
      results.push(mean.map((v) => v / norm));
    } else if (Array.isArray(data) && typeof data[0] === "number") {
      results.push(data);
    } else {
      throw new Error(
        `Unexpected HF response: ${JSON.stringify(data).slice(0, 200)}`
      );
    }
  }

  return results;
}

export async function getQueryEmbedding(text: string): Promise<number[]> {
  const [embedding] = await getEmbeddings([text]);
  return embedding;
}
