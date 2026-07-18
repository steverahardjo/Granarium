import { useState, useCallback, useRef, useEffect } from "react";

interface MentionUser {
  login: string;
  avatar_url?: string;
}

const MOCK_USERS: MentionUser[] = [
  { login: "alex-codes", avatar_url: "https://github.com/alex-codes.png" },
  { login: "jordan-review", avatar_url: "https://github.com/jordan-review.png" },
  { login: "taylor-dev", avatar_url: "https://github.com/taylor-dev.png" },
  { login: "casey-engineer", avatar_url: "https://github.com/casey-engineer.png" },
  { login: "morgan-sre", avatar_url: "https://github.com/morgan-sre.png" },
];

export function useMentions(onMentionSelect?: (login: string) => void) {
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [mentionPosition, setMentionPosition] = useState<{ top: number; left: number } | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const filteredUsers = mentionQuery
    ? MOCK_USERS.filter((u) => u.login.toLowerCase().includes(mentionQuery.toLowerCase()))
    : [];

  const detectMention = useCallback((text: string, cursorPos: number) => {
    const beforeCursor = text.slice(0, cursorPos);
    const match = beforeCursor.match(/@([\w-]*)$/);
    if (match) {
      setMentionQuery(match[1]!);
      setMentionIndex(0);
      return true;
    }
    setMentionQuery(null);
    setMentionIndex(0);
    return false;
  }, []);

  const insertMention = useCallback(
    (text: string, cursorPos: number, user: MentionUser): { text: string; cursorPos: number } => {
      const beforeCursor = text.slice(0, cursorPos);
      const afterCursor = text.slice(cursorPos);
      const mentionStart = beforeCursor.lastIndexOf("@");
      const newText = beforeCursor.slice(0, mentionStart) + `@${user.login} ` + afterCursor;
      const newCursor = mentionStart + user.login.length + 2;
      setMentionQuery(null);
      setMentionIndex(0);
      onMentionSelect?.(user.login);
      return { text: newText, cursorPos: newCursor };
    },
    [onMentionSelect],
  );

  const moveMentionIndex = useCallback(
    (direction: 1 | -1) => {
      setMentionIndex((prev) => {
        const max = Math.max(0, filteredUsers.length - 1);
        if (direction === 1) return prev >= max ? 0 : prev + 1;
        return prev <= 0 ? max : prev - 1;
      });
    },
    [filteredUsers.length],
  );

  useEffect(() => {
    if (mentionQuery !== null && filteredUsers.length > 0 && inputRef.current) {
      const textarea = inputRef.current;
      const { selectionStart } = textarea;
      const textBefore = textarea.value.slice(0, selectionStart);
      const lineBreaks = textBefore.split("\n");
      const currentLine = lineBreaks.length;
      const charsInLine = lineBreaks[lineBreaks.length - 1]!.length;
      const lineHeight = 20;
      const charWidth = 8;
      setMentionPosition({
        top: (currentLine - 1) * lineHeight + lineHeight + 4,
        left: charsInLine * charWidth + 4,
      });
    } else {
      setMentionPosition(null);
    }
  }, [mentionQuery, filteredUsers.length]);

  return {
    mentionQuery,
    filteredUsers,
    mentionIndex,
    mentionPosition,
    inputRef,
    detectMention,
    insertMention,
    moveMentionIndex,
  };
}
