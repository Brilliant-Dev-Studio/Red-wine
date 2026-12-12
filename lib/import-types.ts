/** What an Excel import found (preview) or did (commit). Shared by server and client. */
export type ImportRow = { line: number; name: string; action: "add" | "update" | "skip"; detail: string };
export type ImportSummary = {
  add: number;
  update: number;
  skip: number;
  /** Rows that can't go in, with the spreadsheet row number. */
  problems: { line: number; msg: string }[];
  /** First rows, to show what will happen. */
  sample: ImportRow[];
  /** Headers in the file that matched nothing (so the user can spot a typo). */
  unknownColumns: string[];
};
export type ImportResult = { ok: true; summary: ImportSummary; done: boolean } | { ok: false; error: string };
