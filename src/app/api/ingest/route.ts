import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { parseRepoUrl, fetchRepoFiles } from "@/lib/github";
import { chunkFiles } from "@/lib/chunker";
import { getEmbeddings } from "@/lib/embeddings";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "anonymous";
    const { ok } = rateLimit(`ingest:${ip}`, 5, 60_000);
    if (!ok) {
      return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
    }

    const { url, force } = await req.json();
    if (!url) {
      return NextResponse.json({ error: "Missing repository URL" }, { status: 400 });
    }

    const parsed = parseRepoUrl(url);
    if (!parsed) {
      return NextResponse.json({ error: "Invalid GitHub repository URL" }, { status: 400 });
    }

    const { owner, name } = parsed;
    const fullName = `${owner}/${name}`;

    const { data: existing } = await supabase
      .from("repositories")
      .select("id, status")
      .eq("full_name", fullName)
      .single();

    if (existing?.status === "ready" && !force) {
      return NextResponse.json({ repositoryId: existing.id, status: "ready" });
    }

    if (existing?.status === "indexing") {
      return NextResponse.json({ repositoryId: existing.id, status: "indexing" });
    }

    if (existing && force) {
      await supabase.from("chunks").delete().eq("repository_id", existing.id);
      await supabase.from("repositories").update({ status: "indexing" }).eq("id", existing.id);
    }

    const { data: repo, error: repoError } = await supabase
      .from("repositories")
      .upsert(
        { owner, name, full_name: fullName, status: "indexing" },
        { onConflict: "full_name" }
      )
      .select("id")
      .single();

    if (repoError || !repo) {
      return NextResponse.json(
        { error: `Failed to create repository record: ${repoError?.message ?? "no row returned"}` },
        { status: 500 }
      );
    }

    const repositoryId = repo.id;

    try {
      const files = await fetchRepoFiles(owner, name);

      if (files.length === 0) {
        await supabase.from("repositories").update({ status: "error" }).eq("id", repositoryId);
        return NextResponse.json({ error: "No code files found in repository" }, { status: 400 });
      }

      const chunks = chunkFiles(files);

      const batchSize = 16;
      for (let i = 0; i < chunks.length; i += batchSize) {
        const batch = chunks.slice(i, i + batchSize);
        const texts = batch.map((c) => c.content);
        const embeddings = await getEmbeddings(texts);

        const rows = batch.map((chunk, idx) => ({
          repository_id: repositoryId,
          file_path: chunk.filePath,
          start_line: chunk.startLine,
          end_line: chunk.endLine,
          content: chunk.content,
          embedding: JSON.stringify(embeddings[idx]),
        }));

        const { error: insertError } = await supabase.from("chunks").insert(rows);
        if (insertError) {
          throw new Error(`Failed to insert chunks: ${insertError.message}`);
        }
      }

      await supabase.from("repositories").update({ status: "ready" }).eq("id", repositoryId);

      return NextResponse.json({
        repositoryId,
        status: "ready",
        filesProcessed: files.length,
        chunksCreated: chunks.length,
      });
    } catch (err) {
      await supabase.from("repositories").update({ status: "error" }).eq("id", repositoryId);
      throw err;
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
