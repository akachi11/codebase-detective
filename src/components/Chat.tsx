"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import gsap from "gsap";
import ReactMarkdown from "react-markdown";
import SourceCard from "./SourceCard";

interface Source {
  filePath: string;
  startLine: number;
  endLine: number;
  content: string;
  similarity: number;
}

interface Message {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
}

interface ChatProps {
  repositoryId: number;
  repoName: string;
  onBack: () => void;
}

export default function Chat({ repositoryId, repoName, onBack }: ChatProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputBoxRef = useRef<HTMLDivElement>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [expandedSource, setExpandedSource] = useState<number | null>(null);

  useEffect(() => {
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
    tl.fromTo(
      headerRef.current,
      { y: -20, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5 }
    ).fromTo(
      inputBoxRef.current,
      { y: 20, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.4 },
      "-=0.2"
    );
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const animateMessage = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    gsap.fromTo(
      el,
      { y: 12, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.4, ease: "power2.out" }
    );
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!input.trim() || loading) return;

      const question = input.trim();
      setInput("");
      setMessages((prev) => [...prev, { role: "user", content: question }]);
      setLoading(true);

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question, repositoryId }),
        });

        const data = await res.json();

        if (!res.ok) {
          setMessages((prev) => [
            ...prev,
            { role: "assistant", content: data.error || "Something went wrong." },
          ]);
        } else {
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              content: data.answer,
              sources: data.sources,
            },
          ]);
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: "Failed to reach the server." },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [input, loading, repositoryId]
  );

  return (
    <div
      ref={containerRef}
      className="flex flex-col h-screen max-h-screen bg-background"
    >
      {/* Header */}
      <div
        ref={headerRef}
        className="flex items-center justify-between px-6 h-14 border-b border-border shrink-0 opacity-0"
      >
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-muted hover:text-foreground transition-colors duration-200"
        >
          <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          Back
        </button>

        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="text-sm font-mono text-muted">{repoName}</span>
        </div>

        <div className="w-14" />
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-8">
        <div className="max-w-3xl mx-auto space-y-8">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <p className="text-2xl font-semibold tracking-tight">
                Ask anything
              </p>
              <p className="mt-2 text-sm text-muted max-w-sm">
                Ask about the codebase structure, functions, dependencies, or
                how specific features work.
              </p>
            </div>
          )}

          {messages.map((msg, i) => (
            <div
              key={i}
              ref={i === messages.length - 1 ? animateMessage : undefined}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-2xl ${
                  msg.role === "user"
                    ? "bg-surface-2 border border-border rounded-2xl rounded-br-sm px-5 py-3"
                    : "w-full"
                }`}
              >
                {msg.role === "user" ? (
                  <p className="text-sm leading-relaxed">{msg.content}</p>
                ) : (
                  <div className="space-y-4">
                    <div className="prose-invert text-sm leading-relaxed [&_pre]:bg-surface [&_pre]:border [&_pre]:border-border [&_pre]:rounded-xl [&_pre]:p-4 [&_pre]:overflow-x-auto [&_code]:font-mono [&_code]:text-xs [&_p]:text-[#cccccc] [&_li]:text-[#cccccc] [&_strong]:text-foreground [&_h1]:text-lg [&_h2]:text-base [&_h3]:text-sm [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-medium [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-2">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>

                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-4">
                        <p className="text-xs text-muted uppercase tracking-wider mb-2">
                          Sources
                        </p>
                        <div className="grid gap-2">
                          {msg.sources.map((source, si) => (
                            <SourceCard
                              key={si}
                              source={source}
                              index={si}
                              expanded={expandedSource === i * 100 + si}
                              onToggle={() =>
                                setExpandedSource(
                                  expandedSource === i * 100 + si
                                    ? null
                                    : i * 100 + si
                                )
                              }
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="flex items-center gap-1.5 px-4 py-3">
                <span className="w-1.5 h-1.5 rounded-full bg-muted animate-bounce [animation-delay:0ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-muted animate-bounce [animation-delay:150ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-muted animate-bounce [animation-delay:300ms]" />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input */}
      <div
        ref={inputBoxRef}
        className="shrink-0 border-t border-border px-6 py-4 opacity-0"
      >
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
          <div className="relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about this codebase..."
              disabled={loading}
              className="w-full h-12 px-5 pr-12 bg-surface border border-border rounded-xl text-foreground text-sm outline-none transition-all duration-300 focus:border-border-hover focus:ring-1 focus:ring-border-hover disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg bg-foreground text-background transition-all duration-200 hover:scale-105 active:scale-95 disabled:opacity-20 disabled:hover:scale-100"
            >
              <svg
                className="w-3.5 h-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
