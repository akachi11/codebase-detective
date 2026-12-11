"use client";

import { useState } from "react";
import Hero from "@/components/Hero";
import Chat from "@/components/Chat";

interface RepoState {
  repositoryId: number;
  fullName: string;
}

export default function Home() {
  const [repo, setRepo] = useState<RepoState | null>(null);

  if (repo) {
    return (
      <Chat
        repositoryId={repo.repositoryId}
        repoName={repo.fullName}
        onBack={() => setRepo(null)}
      />
    );
  }

  return <Hero onRepoReady={setRepo} />;
}
