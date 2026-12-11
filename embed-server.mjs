import { pipeline } from "@xenova/transformers";
import { createServer } from "http";

let extractor = null;

async function getExtractor() {
  if (!extractor) {
    console.log("Loading embedding model...");
    extractor = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
    console.log("Model loaded.");
  }
  return extractor;
}

// Pre-load the model on startup
getExtractor();

const server = createServer(async (req, res) => {
  if (req.method !== "POST") {
    res.writeHead(405);
    res.end();
    return;
  }

  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = JSON.parse(Buffer.concat(chunks).toString());

  try {
    const ext = await getExtractor();
    const texts = Array.isArray(body.texts) ? body.texts : [body.texts];
    const embeddings = [];

    for (const text of texts) {
      const output = await ext(text, { pooling: "mean", normalize: true });
      embeddings.push(Array.from(output.data));
    }

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ embeddings }));
  } catch (err) {
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: err.message }));
  }
});

server.listen(3001, () => console.log("Embedding server on http://localhost:3001"));
