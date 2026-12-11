import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { parseRepoUrl } from "@/lib/github";

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get("url");
  const id = req.nextUrl.searchParams.get("id");

  if (!url && !id) {
    return NextResponse.json({ error: "Missing url or id parameter" }, { status: 400 });
  }

  let query = supabase.from("repositories").select("id, full_name, status, indexed_at");

  if (id) {
    query = query.eq("id", id);
  } else if (url) {
    const parsed = parseRepoUrl(url);
    if (!parsed) {
      return NextResponse.json({ error: "Invalid GitHub URL" }, { status: 400 });
    }
    query = query.eq("full_name", `${parsed.owner}/${parsed.name}`);
  }

  const { data, error } = await query.single();

  if (error || !data) {
    return NextResponse.json({ status: "not_indexed" });
  }

  return NextResponse.json({
    repositoryId: data.id,
    fullName: data.full_name,
    status: data.status,
    indexedAt: data.indexed_at,
  });
}
