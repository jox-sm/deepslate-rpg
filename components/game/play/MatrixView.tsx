"use client";

import type { AiExtraDesc } from "@/types/ai-server";

interface MatrixViewProps {
  desc: AiExtraDesc;
}

/** Renders `Extra_desc` as a styled matrix table instead of raw JSON text. */
export function MatrixView({ desc }: MatrixViewProps) {
  const headers = desc.headers ?? [];
  const rows = desc.rows ?? [];

  return (
    <div className="mt-2 overflow-x-auto rounded-xl border border-border bg-bg-base/60">
      {desc.title && (
        <div className="border-b border-border px-4 py-2 text-xs font-semibold uppercase tracking-wide text-accent">
          {desc.title}
        </div>
      )}
      <table className="w-full min-w-[320px] border-collapse text-left text-sm">
        {headers.length > 0 && (
          <thead>
            <tr className="border-b border-border text-[11px] uppercase tracking-wider text-text-muted">
              {headers.map((header, index) => (
                <th key={`${header}-${index}`} className="px-4 py-2 font-medium">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-b border-border/50 last:border-0">
              {row.map((cell, cellIndex) => (
                <td
                  key={cellIndex}
                  className={`px-4 py-2 align-top ${
                    cellIndex === 0 ? "font-mono text-text-muted" : "text-text-secondary"
                  }`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
