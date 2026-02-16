"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { OmniSearchResult } from "@/app/actions/search";
import type { QuizItem } from "@/lib/quiz";
import type { StructuredSummary } from "@/lib/summary";
import { DiagramView } from "./DiagramView";
import { KnowledgeGraphView } from "./KnowledgeGraphView";

function QuizBlock({
    item,
    index,
    selected,
    onSelect,
}: {
    item: QuizItem;
    index: number;
    selected: string | undefined;
    onSelect: (choice: string) => void;
}) {
    const isCorrect = selected !== undefined && selected === item.correctAnswer;
    const showFeedback = selected !== undefined;

    return (
        <div className="p-5 rounded-2xl border border-muted/60 bg-muted/5 space-y-4">
            <p className="font-semibold text-foreground">
                {index + 1}. {item.question}
            </p>
            <div className="grid gap-2">
                {item.answerChoices.map((choice) => {
                    const isChosen = selected === choice;
                    const isCorrectChoice = choice === item.correctAnswer;
                    let variant: "default" | "secondary" | "outline" | "ghost" | "link" | "destructive" = "outline";
                    if (showFeedback && isChosen) {
                        variant = isCorrect ? "default" : "destructive";
                    } else if (showFeedback && isCorrectChoice) {
                        variant = "default";
                    }
                    return (
                        <Button
                            key={choice}
                            type="button"
                            variant={variant}
                            className="justify-start text-left h-auto py-3 px-4 font-medium"
                            onClick={() => onSelect(choice)}
                            disabled={showFeedback}
                        >
                            {choice}
                        </Button>
                    );
                })}
            </div>
            {showFeedback && item.explanation && (
                <p className="text-sm text-muted-foreground border-t pt-3 mt-2 border-muted/50">
                    {item.explanation}
                </p>
            )}
        </div>
    );
}

function SectionAccordion({ heading, content }: { heading: string; content: string }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="border border-muted/50 rounded-xl overflow-hidden">
            <button
                type="button"
                className="w-full flex items-center justify-between p-4 text-left hover:bg-muted/10 transition-colors"
                onClick={() => setOpen((v) => !v)}
            >
                <span className="font-semibold text-foreground text-sm">{heading}</span>
                <ChevronDown className={cn("size-4 text-muted-foreground transition-transform duration-200", open && "rotate-180")} />
            </button>
            {open && (
                <div className="px-4 pb-4 text-sm leading-relaxed text-foreground/80 border-t border-muted/30 pt-3">
                    {content}
                </div>
            )}
        </div>
    );
}

function StructuredSummaryView({ structured }: { structured: StructuredSummary }) {
    return (
        <div className="space-y-6">
            {/* Overview */}
            <div className="rounded-xl bg-primary/5 p-5">
                <p className="text-[10px] font-black text-primary uppercase tracking-[0.15em] mb-2">Overview</p>
                <p className="text-foreground leading-relaxed font-medium">{structured.overview}</p>
            </div>

            {/* Key Concepts */}
            <div>
                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.15em] mb-3">Key Concepts</p>
                <div className="space-y-2">
                    {structured.keyConcepts.map((c, i) => (
                        <div key={i} className="flex gap-3 items-start">
                            <Badge variant="secondary" className="shrink-0 mt-0.5 font-bold text-xs">{c.term}</Badge>
                            <span className="text-sm text-foreground/80 leading-relaxed">{c.definition}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Sections */}
            <div>
                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.15em] mb-3">Sections</p>
                <div className="space-y-2">
                    {structured.sections.map((sec, i) => (
                        <SectionAccordion key={i} heading={sec.heading} content={sec.content} />
                    ))}
                </div>
            </div>

            {/* Study Points */}
            <div>
                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.15em] mb-3">Study Points</p>
                <ol className="space-y-2 list-none">
                    {structured.studyPoints.map((pt, i) => (
                        <li key={i} className="flex gap-3 items-start text-sm">
                            <span className="shrink-0 size-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">{i + 1}</span>
                            <span className="text-foreground/80 leading-relaxed pt-0.5">{pt}</span>
                        </li>
                    ))}
                </ol>
            </div>
        </div>
    );
}

interface ResultDisplayProps {
    results: OmniSearchResult | null;
    isPending: boolean;
}

export function ResultDisplay({ results, isPending }: ResultDisplayProps) {
    const [selectedByIndex, setSelectedByIndex] = useState<Record<number, string>>({});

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
                                {results.type === "answer"
                                    ? "AI Analysis"
                                    : results.type === "summary"
                                        ? "Chapter Summary"
                                        : "Quiz Generator"}
                            </Badge>
                            <span className="text-sm font-bold text-muted-foreground uppercase tracking-tight opacity-70">
                                {results.type === "answer"
                                    ? "Verified Context"
                                    : results.type === "summary"
                                        ? "챕터 요약"
                                        : "Practice Mode"}
                            </span>
                        </div>
                    </div>

                    {results.type === 'answer' && (
                        <div className="prose prose-slate max-w-none prose-p:leading-relaxed prose-headings:tracking-tight prose-strong:text-primary">
                            <p className="text-lg leading-relaxed text-foreground whitespace-pre-wrap font-medium">
                                {results.data.answer}
                            </p>
                        </div>
                    )}
                    {results.type === "quiz" && !results.data && (
                        <p className="text-muted-foreground font-medium">
                            {results.fallbackMessage || "퀴즈를 생성할 수 없습니다."}
                        </p>
                    )}
                    {results.type === "summary" && !results.data && (
                        <p className="text-muted-foreground font-medium">
                            {results.fallbackMessage || "요약을 생성할 수 없습니다. 챕터 번호를 지정해 주세요. (예: 5장 요약)"}
                        </p>
                    )}
                    {results.type === "summary" && results.data && (
                        <div className="space-y-6">
                            <p className="text-sm font-bold text-muted-foreground">
                                Ch.{results.data.chapterNumber} {results.data.chapterTitle}
                            </p>
                            {results.data.structured ? (
                                <StructuredSummaryView structured={results.data.structured} />
                            ) : (
                                <div className="prose prose-slate max-w-none prose-p:leading-relaxed prose-headings:tracking-tight prose-strong:text-primary">
                                    <div className="text-foreground whitespace-pre-wrap leading-relaxed font-medium">
                                        {results.data.summary}
                                    </div>
                                </div>
                            )}
                            {results.data.diagrams && results.data.diagrams.length > 0 && (
                                <div className="pt-6 border-t border-muted/50 grid grid-cols-1 gap-8">
                                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em] mb-2 opacity-70">
                                        Chapter Diagrams
                                    </p>
                                    {results.data.diagrams.map((d, idx) => (
                                        <DiagramView
                                            key={idx}
                                            imagePath={d.imageUrl}
                                            description={d.caption || ""}
                                            title={`Ch.${results.data!.chapterNumber} p.${d.pageNumber}`}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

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

                    {results.type === 'answer' && results.knowledgeGraph && results.knowledgeGraph.relations.length > 0 && (
                        <div className="pt-6 border-t border-muted/50">
                            <KnowledgeGraphView data={results.knowledgeGraph} />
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
                        <div className="pt-6 space-y-8">
                            {results.data.items?.length > 0 ? (
                                <>
                                    <p className="text-sm font-bold text-muted-foreground">
                                        Ch.{results.data.chapterNumber} {results.data.chapterTitle}
                                    </p>
                                    {results.data.items.map((item: QuizItem, idx: number) => (
                                        <QuizBlock
                                            key={idx}
                                            item={item}
                                            index={idx}
                                            selected={selectedByIndex[idx]}
                                            onSelect={(choice) => setSelectedByIndex((prev) => ({ ...prev, [idx]: choice }))}
                                        />
                                    ))}
                                </>
                            ) : (
                                <p className="text-muted-foreground font-medium">
                                    {results.fallbackMessage || "퀴즈를 생성할 수 없습니다. 챕터에 내용이 없거나 요청 형식을 확인해 주세요."}
                                </p>
                            )}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
