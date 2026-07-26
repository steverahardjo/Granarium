import { useMemo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";
import { Table as TableIcon } from "@phosphor-icons/react";

interface TableRendererProps {
  content: string;
  filename: string;
}

function parseCSVLine(line: string, delimiter: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    const next = line[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        fields.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
  }
  fields.push(current.trim());
  return fields;
}

function parseCSV(content: string, delimiter: string): string[][] {
  const normalized = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = normalized.split("\n");

  const rows: string[][] = [];
  let buffer = "";
  let inQuotes = false;

  for (const line of lines) {
    buffer += (buffer ? "\n" : "") + line;

    for (let i = 0; i < line.length; i++) {
      if (line[i] === '"') {
        if (inQuotes && line[i + 1] === '"') {
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      }
    }

    if (!inQuotes) {
      rows.push(parseCSVLine(buffer, delimiter));
      buffer = "";
    }
  }

  if (buffer) {
    rows.push(parseCSVLine(buffer, delimiter));
  }

  return rows;
}

function detectDelimiter(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".tsv") || lower.endsWith(".tab")) return "\t";
  return ",";
}

function getExtensionLabel(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".tsv") || lower.endsWith(".tab")) return "TSV";
  if (lower.endsWith(".xls") || lower.endsWith(".xlsx")) return "XLS";
  return "CSV";
}

const MAX_ROWS = 2000;

export function TableRenderer({ content, filename }: TableRendererProps) {
  const { rows, maxCols, truncated } = useMemo(() => {
    if (!content) return { rows: [] as string[][], maxCols: 0, truncated: false };

    const delimiter = detectDelimiter(filename);
    const parsed = parseCSV(content, delimiter);
    const sliced = parsed.length > MAX_ROWS ? parsed.slice(0, MAX_ROWS) : parsed;
    const cols = sliced.reduce((max, r) => Math.max(max, r.length), 0);

    return {
      rows: sliced,
      maxCols: cols,
      truncated: parsed.length > MAX_ROWS,
    };
  }, [content, filename]);

  if (rows.length === 0) {
    return (
      <div className="rounded-xl bg-card ring-1 ring-border p-12 flex flex-col items-center justify-center gap-3">
        <TableIcon weight="bold" className="w-8 h-8 text-muted-foreground/25" />
        <span className="text-muted-foreground/60 text-sm">Empty file or unable to parse</span>
        <span className="text-muted-foreground/65 text-xs font-mono">{filename}</span>
      </div>
    );
  }

  const headerRow = rows[0]!;
  const dataRows = rows.slice(1);

  return (
    <div className="rounded-xl bg-card ring-1 ring-border overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-2.5 border-b border-border bg-secondary/50">
        <TableIcon weight="bold" className="w-4 h-4 text-muted-foreground/60 shrink-0" />
        <span className="text-xs text-muted-foreground/80 font-mono">{filename}</span>
        <span className="text-[10px] text-muted-foreground/50">
          {getExtensionLabel(filename)}
        </span>
        <div className="flex items-center gap-3 ml-auto text-[10px] text-muted-foreground/50 font-mono tabular-nums">
          <span title="Rows">{dataRows.length} rows</span>
          <span className="opacity-30">·</span>
          <span title="Columns">{maxCols} cols</span>
          {truncated && (
            <>
              <span className="opacity-30">·</span>
              <span className="text-amber-400/60">truncated to {MAX_ROWS}</span>
            </>
          )}
        </div>
      </div>

      <div className="overflow-auto max-h-[70vh]">
        <Table>
          <TableHeader>
            <TableRow className="bg-secondary/30 hover:bg-secondary/30">
              <TableHead className="w-10 text-[10px] text-muted-foreground/40 text-center font-mono">
                #
              </TableHead>
              {headerRow.map((cell, ci) => (
                <TableHead
                  key={ci}
                  className="text-[11px] font-semibold text-muted-foreground whitespace-nowrap"
                >
                  {cell || `Col ${ci + 1}`}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {dataRows.map((row, ri) => (
              <TableRow key={ri}>
                <TableCell className="text-[10px] text-muted-foreground/35 text-center font-mono align-top py-2">
                  {ri + 1}
                </TableCell>
                {Array.from({ length: maxCols }).map((_, ci) => (
                  <TableCell
                    key={ci}
                    className="text-[12px] text-foreground/75 font-mono whitespace-pre py-2 max-w-[400px] truncate"
                    title={row[ci] ?? ""}
                  >
                    {row[ci] ?? ""}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
