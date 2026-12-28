"use client";

import { useEffect } from "react";

export function HomeMotionObserver() {
  useEffect(() => {
    const root = document.querySelector("[data-hh-home]");
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    if (!root || !("IntersectionObserver" in window)) return;

    const selector = "[data-hh-reveal], [data-hh-cue]";
    const seen = new WeakSet<Element>();
    const pending = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !root.contains(target) || !motion.matches || seen.has(target)) continue;
        seen.add(target);
        pending.delete(target);
        observer.unobserve(target);
        target.classList.add("hh-motion-seen");
      }
    }, { threshold: 0.01 });

    const observe = (target: Element) => {
      if (!seen.has(target) && !pending.has(target) && root.contains(target)) {
        pending.add(target);
        observer.observe(target);
      }
    };
    const addedTargets = (node: Node) => {
      if (!(node instanceof Element)) return;
      if (node.matches(selector)) observe(node);
      node.querySelectorAll(selector).forEach(observe);
    };

    // Suspense can insert cards after the initial scan. Watch only this homepage.
    const streamed = new MutationObserver((records) => {
      if (!motion.matches) return;
      for (const target of pending) {
        if (!root.contains(target)) {
          observer.unobserve(target);
          pending.delete(target);
        }
      }
      for (const record of records) record.addedNodes.forEach(addedTargets);
    });
    const syncPreference = () => {
      observer.disconnect();
      streamed.disconnect();
      pending.clear();
      if (!motion.matches) return;
      streamed.observe(root, { childList: true, subtree: true });
      root.querySelectorAll(selector).forEach(observe);
    };
    syncPreference();
    motion.addEventListener("change", syncPreference);
    return () => {
      observer.disconnect();
      streamed.disconnect();
      motion.removeEventListener("change", syncPreference);
    };
  }, []);

  return null;
}
