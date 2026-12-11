"use client";

import { useRef, useEffect } from "react";
import gsap from "gsap";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

interface Source {
  filePath: string;
  startLine: number;
  endLine: number;
  content: string;
  similarity: number;
}

interface SourceCardProps {
  source: Source;
  index: number;
  expanded: boolean;
  onToggle: () => void;
}

function getLanguage(filePath: string): string {
  const ext = filePath.split(".").pop()?.toLowerCase() || "";
  const map: Record<string, string> = {
    ts: "typescript",
    tsx: "tsx",
    js: "javascript",
    jsx: "jsx",
    py: "python",
    rs: "rust",
    go: "go",
    java: "java",
    css: "css",
    scss: "scss",
    html: "html",
    json: "json",
    yaml: "yaml",
    yml: "yaml",
    md: "markdown",
    sql: "sql",
    sh: "bash",
    rb: "ruby",
    php: "php",
    swift: "swift",
    kt: "kotlin",
  };
  return map[ext] || "text";
}

export default function SourceCard({
  source,
  index,
  expanded,
  onToggle,
}: SourceCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (cardRef.current) {
      gsap.fromTo(
        cardRef.current,
        { y: 8, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.3, delay: index * 0.05, ease: "power2.out" }
      );
    }
  }, [index]);

  useEffect(() => {
    if (contentRef.current) {
      if (expanded) {
        gsap.fromTo(
          contentRef.current,
          { height: 0, opacity: 0 },
          { height: "auto", opacity: 1, duration: 0.3, ease: "power2.out" }
        );
      } else {
        gsap.to(contentRef.current, {
          height: 0,
          opacity: 0,
          duration: 0.2,
          ease: "power2.in",
        });
      }
    }
  }, [expanded]);

  return (
    <div
      ref={cardRef}
      className="border border-border rounded-xl overflow-hidden opacity-0 hover:border-border-hover transition-colors duration-200"
    >
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3 text-left"
      >
        <div className="flex items-center gap-3 min-w-0">
          <svg
            className="w-3.5 h-3.5 text-muted shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
          </svg>
          <span className="text-xs font-mono text-foreground truncate">
            {source.filePath}
          </span>
          <span className="text-[10px] text-muted shrink-0">
            L{source.startLine}–{source.endLine}
          </span>
        </div>
        <svg
          className={`w-3.5 h-3.5 text-muted shrink-0 transition-transform duration-200 ${
            expanded ? "rotate-180" : ""
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      <div ref={contentRef} className="overflow-hidden h-0 opacity-0">
        <div className="border-t border-border">
          <SyntaxHighlighter
            language={getLanguage(source.filePath)}
            style={oneDark}
            showLineNumbers
            startingLineNumber={source.startLine}
            customStyle={{
              margin: 0,
              padding: "16px",
              background: "#0a0a0a",
              fontSize: "12px",
              lineHeight: "1.6",
              borderRadius: 0,
            }}
            lineNumberStyle={{
              color: "#333",
              minWidth: "2.5em",
              paddingRight: "1em",
            }}
          >
            {source.content}
          </SyntaxHighlighter>
        </div>
      </div>
    </div>
  );
}
