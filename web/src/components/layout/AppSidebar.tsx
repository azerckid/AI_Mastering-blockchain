"use client";

import { LayoutDashboard, History, BookOpen, Settings, ChevronRight, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

export function AppSidebar() {
    return (
        <aside className="hidden border-r bg-muted/30 w-64 flex-col md:flex h-screen sticky top-0">
            <div className="p-6">
                <div className="flex items-center gap-2 font-bold text-xl tracking-tight">
                    <div className="size-8 bg-primary rounded-lg flex items-center justify-center text-primary-foreground shadow-lg shadow-primary/20">
                        <Zap className="size-5 fill-current" />
                    </div>
                    <span>Mastering <span className="text-primary tracking-tighter">BTC</span></span>
                </div>
            </div>

            <ScrollArea className="flex-1 px-4">
                <div className="space-y-1 py-2">
                    <Button variant="ghost" className="w-full justify-start gap-3 text-muted-foreground hover:text-primary hover:bg-primary/5">
                        <LayoutDashboard className="size-4" /> Dashboard
                    </Button>
                    <Button variant="ghost" className="w-full justify-start gap-3 text-muted-foreground hover:text-primary hover:bg-primary/5">
                        <History className="size-4" /> History
                    </Button>
                    <Button variant="ghost" className="w-full justify-start gap-3 text-muted-foreground hover:text-primary hover:bg-primary/5">
                        <BookOpen className="size-4" /> Chapters
                    </Button>
                </div>

                <div className="mt-8 px-4">
                    <h4 className="mb-2 text-xs font-bold text-muted-foreground uppercase tracking-widest opacity-60">Recent Topics</h4>
                    <div className="space-y-1 -mx-2">
                        {["Schnorr Signatures", "Taproot", "Lightning Network"].map((topic) => (
                            <Button key={topic} variant="ghost" className="w-full justify-start text-xs font-medium py-1 h-8 opacity-70 hover:opacity-100 hover:text-primary transition-all">
                                <ChevronRight className="size-3 mr-1 opacity-50" /> {topic}
                            </Button>
                        ))}
                    </div>
                </div>
            </ScrollArea>

            <div className="p-4 border-t mt-auto">
                <Button variant="ghost" className="w-full justify-start gap-3 text-muted-foreground hover:text-primary">
                    <Settings className="size-4" /> Settings
                </Button>
            </div>
        </aside>
    );
}
