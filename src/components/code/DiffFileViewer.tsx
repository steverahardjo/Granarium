import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { MultiFileDiff } from "@pierre/diffs/react";
import type {
  DiffLineAnnotation,
  SelectedLineRange,
} from "@pierre/diffs";
import {
  Code,
  CaretDown,
  Palette,
  ArrowsOut,
  ArrowsIn,
  TextWrap,
  TextH,
  PaperPlaneTilt,
  X,
  User,
} from "@phosphor-icons/react";
import { useDiffComments, type DiffComment, type PendingComment } from "./hooks/useDiffComments";
import { useMentions } from "./hooks/useMentions";
import { useClickOutside } from "./hooks/useClickOutside";
import { THEMES, type ThemeId } from "./types";

type DiffStyle = "split" | "unified";

interface DiffFileViewerProps {
  oldFile: { name: string; contents: string };
  newFile: { name: string; contents: string };
  mode: "dark" | "light";
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
}

export function DiffFileViewer({
  oldFile,
  newFile,
  mode,
  theme,
  onThemeChange,
}: DiffFileViewerProps) {
  const [diffStyle, setDiffStyle] = useState<DiffStyle>("split");
  const [wrapEnabled, setWrapEnabled] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const themeRef = useClickOutside(useCallback(() => setThemeOpen(false), []));

  const {
    comments,
    pendingComment,
    lineAnnotations: getLineAnnotations,
    startComment,
    cancelComment,
    submitComment,
  } = useDiffComments();

  const annotations = useMemo(
    () => getLineAnnotations(),
    [getLineAnnotations],
  );

  const currentTheme = THEMES.find((t) => t.id === theme) ?? THEMES[0];

  return (
    <div className="rounded-xl bg-card ring-1 ring-border overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-secondary">
        <div className="flex items-center gap-2 text-xs text-muted-foreground/85">
          <Code weight="bold" className="w-3.5 h-3.5" />
          <span className="font-mono text-[11px]">{newFile.name}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setDiffStyle(diffStyle === "split" ? "unified" : "split")}
            className="p-1.5 rounded text-muted-foreground/55 hover:text-muted-foreground/80 hover:bg-muted transition-colors"
            title={diffStyle === "split" ? "Switch to unified" : "Switch to split"}
          >
            {diffStyle === "split" ? (
              <ArrowsIn weight="bold" className="w-3.5 h-3.5" />
            ) : (
              <ArrowsOut weight="bold" className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            onClick={() => setWrapEnabled(!wrapEnabled)}
            className={`p-1.5 rounded transition-colors ${
              wrapEnabled
                ? "text-foreground bg-muted"
                : "text-muted-foreground/55 hover:text-muted-foreground/80 hover:bg-muted"
            }`}
            title={wrapEnabled ? "Disable word wrap" : "Enable word wrap"}
          >
            {wrapEnabled ? (
              <TextWrap weight="bold" className="w-3.5 h-3.5" />
            ) : (
              <TextH weight="bold" className="w-3.5 h-3.5" />
            )}
          </button>
          <div ref={themeRef} className="relative">
            <button
              onClick={() => setThemeOpen(!themeOpen)}
              className="flex items-center gap-1 text-[10px] text-muted-foreground/55 hover:text-muted-foreground/80 transition-colors px-1.5 py-1 rounded"
            >
              <Palette className="w-3 h-3" />
              <span className="max-w-[80px] truncate hidden sm:inline">{currentTheme.label}</span>
              <CaretDown className={`w-2.5 h-2.5 transition-transform ${themeOpen ? "rotate-180" : ""}`} />
            </button>
            {themeOpen && (
              <div className="absolute right-0 top-full mt-1 z-50 min-w-[180px] rounded-lg bg-popover ring-1 ring-border shadow-lg py-1 max-h-[260px] overflow-y-auto">
                {THEMES.filter((t) => t.kind === mode).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => { onThemeChange(t.id as ThemeId); setThemeOpen(false); }}
                    className={`w-full text-left px-3 py-1.5 text-[11px] transition-colors ${
                      theme === t.id
                        ? "text-foreground bg-muted"
                        : "text-muted-foreground/70 hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto overflow-y-auto max-h-[600px] min-w-0">
        <MultiFileDiff
          oldFile={oldFile}
          newFile={newFile}
          lineAnnotations={annotations}
          renderAnnotation={(annotation) => (
            <CommentAnnotationRenderer
              annotation={annotation}
              pendingComment={pendingComment}
              onSubmit={submitComment}
              onCancel={cancelComment}
            />
          )}
          options={{
            theme,
            themeType: mode,
            diffStyle,
            overflow: wrapEnabled ? "wrap" : "scroll",
            enableGutterUtility: true,
            lineHoverHighlight: "line",
            onGutterUtilityClick: (range: SelectedLineRange) => {
              startComment(range.side ?? "additions", range.start);
            },
          }}
        />
      </div>
    </div>
  );
}

function CommentAnnotationRenderer({
  annotation,
  pendingComment,
  onSubmit,
  onCancel,
}: {
  annotation: DiffLineAnnotation<DiffComment[]>;
  pendingComment: PendingComment | null;
  onSubmit: (text: string) => void;
  onCancel: () => void;
}) {
  const comments = annotation.metadata ?? [];
  const isPending =
    pendingComment !== null &&
    pendingComment.side === annotation.side &&
    pendingComment.lineNumber === annotation.lineNumber;

  return (
    <div className="px-4 py-1 border-t border-border/40 bg-secondary/30">
      {comments.map((comment, i) => (
        <CommentBubble
          key={comment.id}
          comment={comment}
          isLast={i === comments.length - 1}
        />
      ))}
      {isPending && (
        <CommentComposer onSubmit={onSubmit} onCancel={onCancel} hasExistingComments={comments.length > 0} />
      )}
    </div>
  );
}

function CommentBubble({ comment, isLast }: { comment: DiffComment; isLast: boolean }) {
  return (
    <div className={`flex items-start gap-2 py-2 ${!isLast ? "border-b border-border/30" : ""}`}>
      <div className="w-5 h-5 rounded-full bg-secondary ring-1 ring-border flex items-center justify-center shrink-0 mt-0.5">
        <User className="w-3 h-3 text-muted-foreground/50" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-foreground/80">{comment.author}</span>
          <span className="text-[10px] text-muted-foreground/50 font-mono">
            {formatCommentTime(comment.timestamp)}
          </span>
        </div>
        <p className="text-[12px] text-muted-foreground/85 mt-0.5 whitespace-pre-wrap break-words">
          {renderCommentText(comment.text)}
        </p>
      </div>
    </div>
  );
}

function CommentComposer({
  onSubmit,
  onCancel,
  hasExistingComments,
}: {
  onSubmit: (text: string) => void;
  onCancel: () => void;
  hasExistingComments: boolean;
}) {
  const [text, setText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const hasSubmittedRef = useRef(false);

  const handleSelectMention = useCallback((login: string) => {
    // noop
  }, []);

  const {
    filteredUsers,
    mentionIndex,
    mentionPosition,
    detectMention,
    insertMention,
    moveMentionIndex,
  } = useMentions(handleSelectMention);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const handleSend = useCallback(() => {
    if (!text.trim() || hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;
    onSubmit(text);
  }, [text, onSubmit]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && e.shiftKey) {
        e.preventDefault();
        handleSend();
        return;
      }

      if (filteredUsers.length > 0) {
        if (e.key === "Tab" || e.key === "Enter") {
          e.preventDefault();
          const user = filteredUsers[mentionIndex];
          if (user) {
            const pos = e.currentTarget.selectionStart;
            const result = insertMention(text, pos, user);
            setText(result.text);
            requestAnimationFrame(() => {
              const el = textareaRef.current;
              if (el) el.selectionStart = el.selectionEnd = result.cursorPos;
            });
          }
          return;
        }
        if (e.key === "ArrowDown") { e.preventDefault(); moveMentionIndex(1); }
        if (e.key === "ArrowUp") { e.preventDefault(); moveMentionIndex(-1); }
        if (e.key === "Escape") { setText(text + " "); }
      }
    },
    [filteredUsers, mentionIndex, text, insertMention, moveMentionIndex, handleSend],
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const val = e.target.value;
      setText(val);
      detectMention(val, e.target.selectionStart);
    },
    [detectMention],
  );

  return (
    <div className={`relative ${hasExistingComments ? "pt-2 border-t border-border/30" : ""}`}>
      <div className="flex flex-col gap-2">
        <div className="relative">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder="Leave a comment… (@ to mention, Shift+Enter to send)"
            className="w-full bg-background/50 rounded-lg border border-border px-3 py-2 text-[12px] text-foreground placeholder:text-muted-foreground/40 resize-none focus:outline-none focus:ring-1 focus:ring-ring min-h-[60px]"
            rows={2}
          />
          {mentionPosition && filteredUsers.length > 0 && (
            <div
              className="absolute z-50 min-w-[160px] rounded-lg bg-popover ring-1 ring-border shadow-lg py-1 max-h-[140px] overflow-y-auto"
              style={{ top: mentionPosition.top, left: mentionPosition.left }}
            >
              {filteredUsers.map((user, i) => (
                <button
                  key={user.login}
                  className={`w-full flex items-center gap-2 px-3 py-1.5 text-[11px] transition-colors ${
                    i === mentionIndex
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground/70 hover:bg-muted hover:text-foreground"
                  }`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    const result = insertMention(text, textareaRef.current?.selectionStart ?? 0, user);
                    setText(result.text);
                    requestAnimationFrame(() => {
                      const el = textareaRef.current;
                      if (el) el.selectionStart = el.selectionEnd = result.cursorPos;
                    });
                  }}
                >
                  {user.avatar_url ? (
                    <img src={user.avatar_url} alt={user.login} className="w-4 h-4 rounded-full ring-1 ring-border" />
                  ) : (
                    <User className="w-4 h-4 text-muted-foreground/50" />
                  )}
                  <span className="font-mono text-[11px]">@{user.login}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-muted-foreground/40">
            Markdown supported · Shift+Enter to send
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={onCancel}
              className="flex items-center gap-1 px-2 py-1 rounded text-[11px] text-muted-foreground/60 hover:text-foreground hover:bg-muted transition-colors"
            >
              <X className="w-3 h-3" />
              Cancel
            </button>
            <button
              onClick={handleSend}
              disabled={!text.trim()}
              className="flex items-center gap-1.5 px-3 py-1 rounded text-[11px] font-medium bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
            >
              <PaperPlaneTilt weight="bold" className="w-3 h-3" />
              Comment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function renderCommentText(text: string): React.ReactNode {
  const parts = text.split(/(@[\w-]+)/g);
  return parts.map((part, i) =>
    part.startsWith("@") ? (
      <span key={i} className="text-primary/80 font-medium">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

function formatCommentTime(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
