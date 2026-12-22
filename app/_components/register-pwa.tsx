"use client";

import { useEffect } from "react";

export function RegisterPwa() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((error) => {
        console.warn("EasyPOS service worker registration failed", error);
      });
    }
  }, []);

  return null;
}
