interface ChunkContext {
  filePath: string;
  startLine: number;
  endLine: number;
  content: string;
}

export async function generateAnswer(question: string, chunks: ChunkContext[]): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY is not set");

  const context = chunks
    .map(
      (chunk) =>
        `--- ${chunk.filePath} (lines ${chunk.startLine}-${chunk.endLine}) ---\n${chunk.content}`
    )
    .join("\n\n");

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "qwen/qwen3.8-27b",
      messages: [
        {
          role: "system",
          content: `You are Codebase Detective, an expert code analyst. You answer questions about codebases using the provided code context.

Rules:
- Always cite your sources using the format \`file_path:line_number\`
- If you reference a specific line, use the exact line numbers from the context
- If the context doesn't contain enough information to answer, say so
- Be concise and precise
- Format code snippets with proper syntax highlighting using markdown`,
        },
        {
          role: "user",
          content: `Context from the codebase:\n\n${context}\n\nQuestion: ${question}`,
        },
      ],
      temperature: 0.2,
      max_tokens: 2048,
    }),
  });

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`Groq API error: ${error}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || "No response generated.";
}
