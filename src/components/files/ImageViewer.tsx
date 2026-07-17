export function ImageViewer({ src, filename }: { src: string; filename: string }) {
  return (
    <div className="rounded-xl bg-card ring-1 ring-border overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-secondary">
        <span className="text-xs text-muted-foreground/85 font-mono truncate">{filename}</span>
        <a
          href={src}
          target="_blank"
          rel="noreferrer"
          className="ml-auto text-xs text-muted-foreground/65 hover:text-muted-foreground transition-colors shrink-0"
        >
          Open full size
        </a>
      </div>
      <div className="flex items-center justify-center p-6 bg-[repeating-conic-gradient(var(--secondary)_0%_25%,transparent_0%_50%)_50%_/_20px_20px]">
        <img
          src={src}
          alt={filename}
          className="max-w-full max-h-[70vh] object-contain rounded-lg"
        />
      </div>
    </div>
  );
}
