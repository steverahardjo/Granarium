import { useState, useCallback, useRef, useEffect } from "react";
import { getFileViewMode, type FileState } from "../fileHandler";
import { cachedFetch } from "../cachedFetch";

export function useFileSelection(owner: string, repo: string, branch: string) {
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileState, setFileState] = useState<FileState>(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const fileAbortRef = useRef<AbortController | null>(null);

  const handleFileSelect = useCallback((path: string) => {
    fileAbortRef.current?.abort();
    setSelectedFile(path);
    setFileLoading(false);
    setFileError(null);
    setAttempt((a) => a + 1);

    const viewMode = getFileViewMode(path, owner, repo, branch);

    if (viewMode.mode === "pdf") {
      setFileState({ content: "", filename: viewMode.filename, mode: "pdf", pdfUrl: viewMode.url });
      return;
    }
    if (viewMode.mode === "image") {
      setFileState({ content: "", filename: viewMode.filename, mode: "image", rawUrl: viewMode.url });
      return;
    }
    if (viewMode.mode === "audio") {
      setFileState({ content: "", filename: viewMode.filename, mode: "audio", rawUrl: viewMode.url });
      return;
    }
    if (viewMode.mode === "binary") {
      setFileState({ content: "", filename: viewMode.filename, mode: "binary" });
      return;
    }

    setFileLoading(true);
    setFileState(null);
  }, [owner, repo, branch]);

  const clearSelection = useCallback(() => {
    fileAbortRef.current?.abort();
    setFileState(null);
    setFileLoading(false);
    setFileError(null);
    setSelectedFile(null);
  }, []);

  /** Re-run the failed blob request for the still-selected file. */
  const retryFile = useCallback(() => {
    setFileError(null);
    setAttempt((a) => a + 1);
  }, []);

  useEffect(() => {
    if (!selectedFile || !branch) return;
    const viewMode = getFileViewMode(selectedFile, owner, repo, branch);
    if (viewMode.mode !== "code" && viewMode.mode !== "markdown" && viewMode.mode !== "table") return;

    const controller = new AbortController();
    fileAbortRef.current?.abort();
    fileAbortRef.current = controller;

    setFileLoading(true);
    setFileState(null);
    setFileError(null);

    cachedFetch<{ type: string; content?: string; name?: string }>(
      `/api/github/${owner}/${repo}/blob/${branch}/${selectedFile}`,
      "blob",
      { signal: controller.signal },
    )
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (data.type === "file" && data.content) {
          setFileState({
            content: data.content,
            filename: data.name ?? selectedFile.split("/").pop() ?? selectedFile,
            mode: viewMode.mode,
          });
        }
        setFileLoading(false);
      })
      .catch((e) => {
        if (!controller.signal.aborted && e.name !== "AbortError") {
          // Keep the selection so the error page can retry the same file.
          setFileError(e.message);
          setFileState(null);
          setFileLoading(false);
        }
      });

    return () => controller.abort();
  }, [owner, repo, branch, selectedFile, attempt]);

  return {
    selectedFile,
    fileState,
    fileLoading,
    fileError,
    handleFileSelect,
    clearSelection,
    retryFile,
  };
}
