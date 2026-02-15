"use client";

import { useState } from "react";
import Image from "next/image";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Image as ImageIcon, ImageOff } from "lucide-react";

interface DiagramViewProps {
    imagePath: string;
    description: string;
    title?: string;
}

export function DiagramView({ imagePath, description, title }: DiagramViewProps) {
    const [hasError, setHasError] = useState(false);

    return (
        <Card className="overflow-hidden border-2 border-primary/10 shadow-lg group">
            <div className="bg-muted/30 p-2 flex items-center justify-between border-b">
                <div className="flex items-center gap-2">
                    <ImageIcon className="size-4 text-primary" />
                    <span className="text-xs font-bold tracking-tight uppercase opacity-70">Concept Visual</span>
                </div>
                {title && <Badge variant="outline" className="text-[10px]">{title}</Badge>}
            </div>
            <CardContent className="p-0 bg-white">
                <div className="relative aspect-video w-full overflow-hidden flex items-center justify-center p-4">
                    {hasError ? (
                        <div className="flex flex-col items-center gap-3 text-muted-foreground">
                            <ImageOff className="size-10 opacity-30" />
                            <p className="text-xs font-medium opacity-50">Diagram not yet extracted</p>
                            <p className="text-[10px] font-mono opacity-30">{imagePath}</p>
                        </div>
                    ) : imagePath.startsWith("/") ? (
                        <Image
                            src={imagePath}
                            alt={description}
                            fill
                            sizes="(max-width: 768px) 100vw, 50vw"
                            className="object-contain transition-transform duration-500 group-hover:scale-[1.02]"
                            onError={() => setHasError(true)}
                        />
                    ) : (
                        <img
                            src={imagePath}
                            alt={description}
                            className="max-h-full max-w-full object-contain transition-transform duration-500 group-hover:scale-[1.02]"
                            onError={() => setHasError(true)}
                        />
                    )}
                </div>
                <div className="p-4 bg-muted/10 border-t">
                    <p className="text-sm leading-relaxed text-muted-foreground italic">
                        {description}
                    </p>
                </div>
            </CardContent>
        </Card>
    );
}
