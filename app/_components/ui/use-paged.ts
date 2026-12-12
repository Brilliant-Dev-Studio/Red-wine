"use client";

import { useState } from "react";

/**
 * Client-side paging over an already-filtered list. Goes back to page 1
 * whenever `resetKey` (the filters) changes — no effect needed.
 */
export function usePaged<T>(list: T[], size: number, resetKey: string) {
  const [state, setState] = useState({ key: resetKey, page: 1 });
  const pages = Math.max(1, Math.ceil(list.length / size));
  const page = Math.min(state.key === resetKey ? state.page : 1, pages);
  return {
    page,
    pages,
    items: list.slice((page - 1) * size, page * size),
    offset: (page - 1) * size,
    setPage: (n: number) => setState({ key: resetKey, page: n }),
  };
}
