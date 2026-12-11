export interface Chunk {
  filePath: string;
  startLine: number;
  endLine: number;
  content: string;
}

const CHUNK_SIZE = 60;
const OVERLAP = 10;

export function chunkFile(filePath: string, content: string): Chunk[] {
  const lines = content.split("\n");

  if (lines.length <= CHUNK_SIZE) {
    return [{ filePath, startLine: 1, endLine: lines.length, content }];
  }

  const chunks: Chunk[] = [];
  let start = 0;

  while (start < lines.length) {
    const end = Math.min(start + CHUNK_SIZE, lines.length);
    chunks.push({
      filePath,
      startLine: start + 1,
      endLine: end,
      content: lines.slice(start, end).join("\n"),
    });

    if (end >= lines.length) break;
    start += CHUNK_SIZE - OVERLAP;
  }

  return chunks;
}

export function chunkFiles(files: { path: string; content: string }[]): Chunk[] {
  return files.flatMap((file) => chunkFile(file.path, file.content));
}
