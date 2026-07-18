import { useState, useCallback } from "react";
import type { AnnotationSide, DiffLineAnnotation } from "@pierre/diffs";

export interface DiffComment {
  id: string;
  text: string;
  author: string;
  timestamp: number;
  resolved?: boolean;
}

export interface PendingComment {
  side: AnnotationSide;
  lineNumber: number;
}

export function useDiffComments() {
  const [comments, setComments] = useState<Map<string, DiffComment[]>>(new Map());
  const [pendingComment, setPendingComment] = useState<PendingComment | null>(null);

  const lineAnnotations = useCallback((): DiffLineAnnotation<DiffComment[]>[] => {
    const seen = new Set<string>();
    const annotations: DiffLineAnnotation<DiffComment[]>[] = [];

    comments.forEach((list, key) => {
      const [side, lineStr] = key.split(":");
      const lineNumber = parseInt(lineStr!, 10);
      seen.add(key);
      annotations.push({
        side: side as AnnotationSide,
        lineNumber,
        metadata: list,
      });
    });

    if (pendingComment) {
      const key = `${pendingComment.side}:${pendingComment.lineNumber}`;
      if (!seen.has(key)) {
        annotations.push({
          side: pendingComment.side,
          lineNumber: pendingComment.lineNumber,
          metadata: comments.get(key) ?? [],
        });
      }
    }

    return annotations;
  }, [comments, pendingComment]);

  const startComment = useCallback((side: AnnotationSide, lineNumber: number) => {
    setPendingComment({ side, lineNumber });
  }, []);

  const cancelComment = useCallback(() => {
    setPendingComment(null);
  }, []);

  const submitComment = useCallback(
    (text: string) => {
      if (!pendingComment || !text.trim()) return;
      const key = `${pendingComment.side}:${pendingComment.lineNumber}`;
      const newComment: DiffComment = {
        id: crypto.randomUUID(),
        text: text.trim(),
        author: "You",
        timestamp: Date.now(),
      };
      setComments((prev) => {
        const next = new Map(prev);
        const existing = next.get(key) ?? [];
        next.set(key, [...existing, newComment]);
        return next;
      });
      setPendingComment(null);
    },
    [pendingComment],
  );

  const resolveComment = useCallback((side: AnnotationSide, line: number, commentId: string) => {
    const key = `${side}:${line}`;
    setComments((prev) => {
      const next = new Map(prev);
      const list = next.get(key);
      if (list) {
        next.set(
          key,
          list.map((c) => (c.id === commentId ? { ...c, resolved: !c.resolved } : c)),
        );
      }
      return next;
    });
  }, []);

  return {
    comments,
    pendingComment,
    lineAnnotations,
    startComment,
    cancelComment,
    submitComment,
    resolveComment,
  };
}
