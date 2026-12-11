interface GitHubFile {
  path: string;
  content: string;
}

interface TreeItem {
  path?: string;
  type?: string;
  size?: number;
}

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;

const CODE_EXTENSIONS = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".py", ".rs", ".go", ".java", ".c", ".cpp",
  ".h", ".hpp", ".cs", ".rb", ".php", ".swift", ".kt", ".scala", ".vue",
  ".svelte", ".css", ".scss", ".html", ".sql", ".sh", ".bash", ".zsh",
  ".yaml", ".yml", ".toml", ".json", ".md", ".mdx", ".graphql", ".prisma",
]);

const MAX_FILE_SIZE = 100_000; // 100KB

function isCodeFile(path: string): boolean {
  const ext = "." + path.split(".").pop()?.toLowerCase();
  return CODE_EXTENSIONS.has(ext);
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { Accept: "application/vnd.github.v3+json" };
  if (GITHUB_TOKEN) h.Authorization = `Bearer ${GITHUB_TOKEN}`;
  return h;
}

export function parseRepoUrl(url: string): { owner: string; name: string } | null {
  const match = url.match(/github\.com\/([^/]+)\/([^/]+)/);
  if (!match) return null;
  return { owner: match[1], name: match[2].replace(/\.git$/, "") };
}

export async function fetchRepoFiles(owner: string, name: string): Promise<GitHubFile[]> {
  const repoRes = await fetch(`https://api.github.com/repos/${owner}/${name}`, { headers: headers() });
  if (!repoRes.ok) throw new Error(`Repository not found: ${owner}/${name}`);
  const repo = await repoRes.json();
  const branch = repo.default_branch;

  const treeRes = await fetch(
    `https://api.github.com/repos/${owner}/${name}/git/trees/${branch}?recursive=1`,
    { headers: headers() }
  );
  if (!treeRes.ok) throw new Error("Failed to fetch repository tree");
  const tree = await treeRes.json();

  const codeFiles = (tree.tree as TreeItem[]).filter(
    (item) => item.type === "blob" && item.path && isCodeFile(item.path) && (item.size || 0) < MAX_FILE_SIZE
  );

  const files: GitHubFile[] = [];

  for (const file of codeFiles) {
    try {
      const res = await fetch(
        `https://api.github.com/repos/${owner}/${name}/contents/${file.path}?ref=${branch}`,
        { headers: headers() }
      );
      if (!res.ok) continue;
      const data = await res.json();
      if (data.encoding === "base64" && data.content) {
        files.push({
          path: file.path!,
          content: Buffer.from(data.content, "base64").toString("utf-8"),
        });
      }
    } catch {
      continue;
    }
  }

  return files;
}
