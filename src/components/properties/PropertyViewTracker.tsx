"use client";

import { useEffect } from "react";

const TOKEN_KEY = "hostelhelp.view-token.v1";

function getOrCreateToken(): string | null {
  try {
    let token = window.sessionStorage.getItem(TOKEN_KEY);
    if (!token || !/^[A-Za-z0-9_-]{16,128}$/.test(token)) {
      const bytes = new Uint8Array(18);
      window.crypto.getRandomValues(bytes);
      token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      window.sessionStorage.setItem(TOKEN_KEY, token);
    }
    return token;
  } catch {
    return null;
  }
}

export function PropertyViewTracker({ propertyId }: { propertyId: string }) {
  useEffect(() => {
    if (typeof document !== "undefined" && document.visibilityState !== "visible") {
      return;
    }
    const token = getOrCreateToken();
    if (!token) return;
    const controller = new AbortController();
    fetch("/api/property-views", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ propertyId, visitorToken: token }),
      signal: controller.signal,
      keepalive: true,
    }).catch(() => undefined);
    return () => controller.abort();
  }, [propertyId]);

  return null;
}
