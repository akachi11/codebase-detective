"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import gsap from "gsap";

interface HeroProps {
  onRepoReady: (repo: { repositoryId: number; fullName: string }) => void;
}

export default function Hero({ onRepoReady }: HeroProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const subRef = useRef<HTMLParagraphElement>(null);
  const inputRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);

  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<"idle" | "indexing" | "error">("idle");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");

  useEffect(() => {
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
    tl.fromTo(
      headingRef.current,
      { y: 40, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.8 }
    )
      .fromTo(
        subRef.current,
        { y: 30, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.6 },
        "-=0.4"
      )
      .fromTo(
        inputRef.current,
        { y: 20, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.5 },
        "-=0.3"
      )
      .fromTo(
        footerRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.6 },
        "-=0.2"
      );
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!url.trim() || status === "indexing") return;

      setStatus("indexing");
      setError("");
      setProgress("Connecting to repository...");

      try {
        const statusRes = await fetch(
          `/api/status?url=${encodeURIComponent(url)}`
        );
        const statusData = await statusRes.json();

        if (statusData.status === "ready") {
          onRepoReady({
            repositoryId: statusData.repositoryId,
            fullName: statusData.fullName,
          });
          return;
        }

        setProgress("Fetching files and generating embeddings...");

        const ingestRes = await fetch("/api/ingest", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url }),
        });

        const ingestData = await ingestRes.json();

        if (!ingestRes.ok) {
          throw new Error(ingestData.error || "Failed to index repository");
        }

        onRepoReady({
          repositoryId: ingestData.repositoryId,
          fullName:
            statusData.fullName ||
            url.replace("https://github.com/", "").replace(/\/$/, ""),
        });
      } catch (err) {
        setStatus("error");
        setError(err instanceof Error ? err.message : "Something went wrong");
      }
    },
    [url, status, onRepoReady]
  );

  return (
    <div
      ref={containerRef}
      className="flex flex-col items-center justify-center min-h-screen px-6"
    >
      <div className="w-full max-w-2xl flex flex-col items-center">
        <h1
          ref={headingRef}
          className="text-5xl sm:text-7xl font-bold tracking-[-0.04em] text-center leading-[1.05] opacity-0"
        >
          Codebase
          <br />
          Detective
        </h1>

        <p
          ref={subRef}
          className="mt-5 text-muted text-base sm:text-lg text-center max-w-md leading-relaxed opacity-0"
        >
          Paste a GitHub repository. Ask questions.
          <br />
          Get answers citing exact files and lines.
        </p>

        <div ref={inputRef} className="mt-10 w-full max-w-lg opacity-0">
          <form onSubmit={handleSubmit}>
            <div className="relative group">
              <input
                type="text"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  if (status === "error") setStatus("idle");
                }}
                placeholder="https://github.com/owner/repo"
                disabled={status === "indexing"}
                className="w-full h-14 px-5 pr-14 bg-surface border border-border rounded-2xl text-foreground text-base font-mono outline-none transition-all duration-300 focus:border-border-hover focus:ring-1 focus:ring-border-hover disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!url.trim() || status === "indexing"}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-xl bg-foreground text-background transition-all duration-200 hover:scale-105 active:scale-95 disabled:opacity-30 disabled:hover:scale-100"
              >
                {status === "indexing" ? (
                  <svg
                    className="w-4 h-4 animate-spin"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      opacity="0.25"
                    />
                    <path
                      d="M12 2a10 10 0 0 1 10 10"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 12h14M12 5l7 7-7 7" />
                  </svg>
                )}
              </button>
            </div>
          </form>

          {status === "indexing" && (
            <p className="mt-4 text-sm text-muted text-center animate-pulse">
              {progress}
            </p>
          )}

          {status === "error" && (
            <p className="mt-4 text-sm text-red-400 text-center">{error}</p>
          )}
        </div>

        <div
          ref={footerRef}
          className="mt-16 flex items-center gap-6 text-xs text-muted opacity-0"
        >
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            RAG-powered
          </span>
          <span>Next.js</span>
          <span>Supabase pgvector</span>
          <span>Groq</span>
        </div>
      </div>
    </div>
  );
}
