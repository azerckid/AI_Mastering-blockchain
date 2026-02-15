"use client";

import { useState } from "react";
import { HelpCircle, Zap, Search, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { OmniSearchInput } from "@/components/search/OmniSearchInput";
import { ResultDisplay } from "@/components/result/ResultDisplay";
import { runOmniSearch, type OmniSearchResult } from "./actions/search";

export default function Home() {
  const [query, setQuery] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [results, setResults] = useState<OmniSearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setIsPending(true);
    setResults(null);
    setError(null);
    try {
      const res = await runOmniSearch(query);
      setResults(res);
    } catch (err) {
      console.error("Search failed:", err);
      setError("검색 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden font-sans selection:bg-primary/20 selection:text-primary">
      <AppSidebar />

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative">
        {/* Header */}
        <header className="h-16 border-b flex items-center justify-between px-8 bg-background/80 backdrop-blur-md sticky top-0 z-10">
          <div className="md:hidden flex items-center gap-2 font-bold text-lg">
            <Zap className="size-5 text-primary fill-current" />
            <span>BTC RAG</span>
          </div>
          <div className="hidden md:block text-sm text-muted-foreground font-medium">
            Welcome, <span className="text-foreground">Mastering Bitcoin Explorer</span>
          </div>

          <div className="flex items-center gap-4">
            <Badge variant="outline" className="text-[10px] uppercase tracking-widest border-primary/30 text-primary font-black px-2.5">
              3rd Edition
            </Badge>
            <Button variant="ghost" size="icon" className="rounded-full hover:bg-primary/5 text-muted-foreground hover:text-primary transition-colors">
              <HelpCircle className="size-4" />
            </Button>
          </div>
        </header>

        {/* Content Area */}
        <ScrollArea className="flex-1">
          <div className="max-w-4xl mx-auto px-6 py-12 md:py-20 transition-all">
            <div className={`space-y-10 ${results ? 'opacity-100' : 'md:mt-16'}`}>
              <div className="text-center space-y-5">
                <h2 className="text-4xl md:text-6xl font-black tracking-tight text-foreground leading-[1.1]">
                  Knowledge <span className="text-primary tracking-tighter italic">Unlocked</span>
                </h2>
                <p className="text-muted-foreground text-lg md:text-xl max-w-xl mx-auto font-medium opacity-80 leading-relaxed">
                  Deep search through the authoritative guide to Bitcoin.
                </p>
              </div>

              <OmniSearchInput
                query={query}
                setQuery={setQuery}
                onSearch={handleSearch}
                isPending={isPending}
              />
            </div>

            {error && (
              <div className="mt-10 p-5 rounded-2xl border border-destructive/30 bg-destructive/5 text-sm text-destructive font-medium">
                {error}
              </div>
            )}

            <ResultDisplay results={results} isPending={isPending} />

            {/* Features Info */}
            {!results && !isPending && (
              <div className="mt-28 grid grid-cols-1 md:grid-cols-2 gap-8 opacity-40 hover:opacity-100 transition-opacity duration-500">
                <div className="p-8 rounded-3xl border border-muted bg-white/50 space-y-3 group hover:border-primary/30 transition-colors">
                  <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary mb-2">
                    <Search className="size-5" />
                  </div>
                  <h4 className="font-black text-lg tracking-tight">RAG Analysis</h4>
                  <p className="text-sm text-muted-foreground font-medium leading-relaxed">
                    마스터링 비트코인 3판의 맥락을 완벽히 이해하고, 출처(챕터/페이지)를 명시하여 답변합니다.
                  </p>
                </div>
                <div className="p-8 rounded-3xl border border-muted bg-white/50 space-y-3 group hover:border-primary/30 transition-colors">
                  <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary mb-2">
                    <BookOpen className="size-5" />
                  </div>
                  <h4 className="font-black text-lg tracking-tight">Diagram Match</h4>
                  <p className="text-sm text-muted-foreground font-medium leading-relaxed">
                    개념 설명에 꼭 필요한 다이어그램을 검색 결과에 실시간으로 매칭하여 학습을 돕습니다.
                  </p>
                </div>
              </div>
            )}
          </div>
          <footer className="py-12 mt-12 border-t border-muted/30 text-center">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.3em] opacity-40">
              Crafted for Advanced Bitcoin Learners
            </p>
          </footer>
        </ScrollArea>
      </main>
    </div>
  );
}
