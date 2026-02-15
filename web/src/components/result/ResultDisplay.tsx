"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { OmniSearchResult } from "@/app/actions/search";
import { DiagramView } from "./DiagramView";

interface ResultDisplayProps {
    results: OmniSearchResult | null;
    isPending: boolean;
}

export function ResultDisplay({ results, isPending }: ResultDisplayProps) {
    if (isPending) {
        return (
            <div className="mt-16 space-y-6 animate-in fade-in duration-500">
                <Skeleton className="h-8 w-48" />
                <Card className="border-none shadow-xl bg-white/50">
                    <CardContent className="p-8 space-y-4">
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-4 w-[90%]" />
                        <Skeleton className="h-4 w-[95%]" />
                        <div className="pt-4 flex gap-2">
                            <Skeleton className="h-6 w-20 rounded-full" />
                            <Skeleton className="h-6 w-20 rounded-full" />
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (!results) return null;

    // Extract diagrams from sources
    const diagrams = results.type === 'answer'
        ? results.data.sources
            .filter(s => s.diagram)
            .map(s => ({
                imageUrl: s.diagram!.imageUrl,
                caption: s.diagram!.caption,
                id: `Ch${s.chapterNumber ?? '?'} p.${s.pageNumber}`
            }))
        : [];

    return (
        <div className="mt-16 space-y-10 animate-in fade-in slide-in-from-bottom-5 duration-700 fill-mode-both">
            <Card className="border-none shadow-2xl shadow-primary/5 bg-white/50 backdrop-blur-sm border-l-4 border-l-primary overflow-hidden">
                <CardContent className="p-8 space-y-6">
                    <div className="flex items-center justify-between border-b pb-4 border-muted/50">
                        <div className="flex items-center gap-2">
                            <Badge className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm">
                                {results.type === 'answer' ? 'AI Analysis' : 'Quiz Generator'}
                            </Badge>
                            <span className="text-sm font-bold text-muted-foreground uppercase tracking-tight opacity-70">
                                {results.type === 'answer' ? 'Verified Context' : 'Practice Mode'}
                            </span>
                        </div>
                    </div>

                    <div className="prose prose-slate max-w-none prose-p:leading-relaxed prose-headings:tracking-tight prose-strong:text-primary">
                        <p className="text-lg leading-relaxed text-foreground whitespace-pre-wrap font-medium">
                            {results.type === 'answer' ? results.data.answer : (results.fallbackMessage || '퀴즈가 생성되었습니다.')}
                        </p>
                    </div>

                    {results.type === 'answer' && results.data.sources?.length > 0 && (
                        <div className="pt-6 border-t border-muted/50">
                            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em] mb-4 opacity-70">
                                Verified Sources (Citations)
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {results.data.sources.map((s, idx) => (
                                    <Badge key={idx} variant="outline" className="bg-white/80 font-bold text-[11px] py-1 border-primary/20 hover:border-primary transition-colors">
                                        📖 Ch{s.chapterNumber ?? '?'}, p.{s.pageNumber}
                                    </Badge>
                                ))}
                            </div>
                        </div>
                    )}

                    {diagrams.length > 0 && (
                        <div className="pt-8 grid grid-cols-1 gap-8">
                            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em] mb-2 opacity-70">
                                Visual Context
                            </p>
                            {diagrams.map((d, idx) => (
                                <DiagramView
                                    key={idx}
                                    imagePath={d.imageUrl}
                                    description={d.caption || ""}
                                    title={d.id}
                                />
                            ))}
                        </div>
                    )}

                    {results.type === 'quiz' && results.data && (
                        <div className="pt-4 p-6 bg-primary/5 rounded-2xl border border-primary/10">
                            <p className="text-sm font-bold text-primary mb-2 italic">Ready for learning?</p>
                            <p className="text-sm text-muted-foreground leading-relaxed">퀴즈 인터페이스는 Phase 3 후반부에 최종 구현됩니다. 현재 퀴즈 데이터 생성 로직은 활성화되어 있습니다.</p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
