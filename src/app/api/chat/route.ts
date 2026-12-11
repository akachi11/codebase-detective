import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getQueryEmbedding } from "@/lib/embeddings";
import { generateAnswer } from "@/lib/groq";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "anonymous";
    const { ok } = rateLimit(`chat:${ip}`, 20, 60_000);
    if (!ok) {
      return NextResponse.json({ error: "Too many requests. Slow down a bit." }, { status: 429 });
    }

    const { question, repositoryId } = await req.json();

    if (!question || !repositoryId) {
      return NextResponse.json(
        { error: "Missing question or repositoryId" },
        { status: 400 }
      );
    }

    const { data: repo } = await supabase
      .from("repositories")
      .select("id, status, full_name")
      .eq("id", repositoryId)
      .single();

    if (!repo) {
      return NextResponse.json({ error: "Repository not found" }, { status: 404 });
    }

    if (repo.status !== "ready") {
      return NextResponse.json(
        { error: "Repository is not yet indexed" },
        { status: 400 }
      );
    }

    const queryEmbedding = await getQueryEmbedding(question);

    const { data: chunks, error: searchError } = await supabase.rpc("match_chunks", {
      query_embedding: JSON.stringify(queryEmbedding),
      match_repository_id: repositoryId,
      match_count: 10,
      match_threshold: 0.1,
    });

    if (searchError) {
      throw new Error(`Search failed: ${searchError.message}`);
    }

    if (!chunks || chunks.length === 0) {
      return NextResponse.json({
        answer: "I couldn't find any relevant code in this repository to answer your question. Try rephrasing or asking about a different aspect of the codebase.",
        sources: [],
      });
    }

    const answer = await generateAnswer(question, chunks);

    const sources = chunks.map((chunk: { file_path: string; start_line: number; end_line: number; content: string; similarity: number }) => ({
      filePath: chunk.file_path,
      startLine: chunk.start_line,
      endLine: chunk.end_line,
      content: chunk.content,
      similarity: chunk.similarity,
    }));

    return NextResponse.json({ answer, sources });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
