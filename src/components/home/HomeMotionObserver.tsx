"use client";

import { useEffect } from "react";

export function HomeMotionObserver() {
  useEffect(() => {
    if (!("IntersectionObserver" in window) ||
        !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("hh-motion-seen");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.12 });

    document.querySelectorAll("[data-hh-cue]").forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, []);

  return null;
}
