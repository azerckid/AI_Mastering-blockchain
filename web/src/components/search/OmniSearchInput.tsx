"use client";

import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface OmniSearchInputProps {
    query: string;
    setQuery: (q: string) => void;
    onSearch: (e: React.FormEvent) => void;
    isPending: boolean;
}

export function OmniSearchInput({ query, setQuery, onSearch, isPending }: OmniSearchInputProps) {
    const suggestions = ["5장 요약해줘", "퀴즈 5개 생성해줘", "What is Lightning?", "다이어그램 보여줘"];

    return (
        <div className="space-y-6">
            <form onSubmit={onSearch} className="group relative max-w-2xl mx-auto drop-shadow-sm">
                <div className="absolute inset-y-0 left-5 flex items-center pointer-events-none">
                    <Search className="size-5 text-muted-foreground group-focus-within:text-primary transition-colors" />
                </div>
                <Input
                    className="h-16 pl-14 pr-32 rounded-2xl border-2 border-muted bg-white text-lg shadow-xl shadow-primary/5 focus-visible:ring-primary focus-visible:border-primary transition-all"
                    placeholder="e.g., Explain Taproot vs SegWit"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                />
                <Button
                    disabled={isPending}
                    className="absolute right-2 top-2 bottom-2 h-auto px-6 rounded-xl font-bold tracking-tight shadow-md hover:-translate-y-px active:translate-y-0 transition-all"
                    type="submit"
                >
                    {isPending ? "Analysing..." : "Omni-Search"}
                </Button>
            </form>
            <p className="text-center text-muted-foreground text-sm font-medium opacity-90">
                그래프 시각화가 나오려면 검색 시 용어를 영어로 입력하세요.
            </p>
            <div className="space-y-3">
                <div className="flex flex-wrap justify-center items-center gap-3 text-xs md:text-sm">
                    <span className="text-muted-foreground py-1 font-medium opacity-60">Try asking:</span>
                    {suggestions.map((tag) => (
                        <Button
                            key={tag}
                            variant="outline"
                            size="sm"
                            className="rounded-full bg-white font-medium hover:bg-primary/5 hover:text-primary hover:border-primary transition-all px-4"
                            onClick={() => setQuery(tag)}
                        >
                            {tag}
                        </Button>
                    ))}
                </div>
                <div className="flex flex-wrap justify-center items-center gap-3 text-xs md:text-sm">
                    <span className="text-muted-foreground py-1 font-medium opacity-60">Knowledge graph 예시:</span>
                    {["Bitcoin mining and proof-of-work", "Satoshi Nakamoto and Bitcoin", "Private key and Bitcoin wallet"].map((q) => (
                        <Button
                            key={q}
                            variant="outline"
                            size="sm"
                            className="rounded-full bg-white font-medium hover:bg-primary/5 hover:text-primary hover:border-primary transition-all px-4"
                            onClick={() => setQuery(q)}
                        >
                            {q}
                        </Button>
                    ))}
                </div>
            </div>
        </div>
    );
}
