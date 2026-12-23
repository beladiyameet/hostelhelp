import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildPropertySitemapEntries, getSiteUrl } from "@/lib/seo/sitemap";

describe("SEO sitemap helper", () => {
  it("resolves environment-aware origin without trailing slashes", () => {
    assert.equal(getSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://hostelhelp.example/" }), "https://hostelhelp.example");
    assert.equal(getSiteUrl({ NEXT_PUBLIC_APP_URL: "https://app.example.org//" }), "https://app.example.org");
    assert.equal(getSiteUrl({ VERCEL_URL: "preview.vercel.app" }), "https://preview.vercel.app");
    assert.equal(getSiteUrl({}), "http://localhost:3000");
  });

  it("includes only valid, verified, deduplicated property UUIDs", () => {
    const entries = buildPropertySitemapEntries("https://hostelhelp.example/", [
      { id: "b0f993e6-6819-454e-a9d6-297987b9f5e8", is_verified: true, published_at: "2026-12-07T10:08:32Z" },
      { id: "b0f993e6-6819-454e-a9d6-297987b9f5e8", is_verified: true, published_at: "2026-12-07T10:08:32Z" },
      { id: "7cb21a45-ec28-4bfa-ba09-c33a9e0adcd7", is_verified: false, published_at: "2026-12-18T20:12:17Z" },
      { id: "../admin", is_verified: true, published_at: "2026-12-18T20:12:17Z" },
      { id: "0896284d-1ca8-44cc-aa4d-39b53e3ca4a1", is_verified: true, published_at: "not-a-date" },
    ]);

    assert.equal(entries.length, 2);
    assert.equal(entries[0].url, "https://hostelhelp.example/properties/b0f993e6-6819-454e-a9d6-297987b9f5e8");
    assert.ok(entries[0].lastModified instanceof Date);
    assert.equal(entries[1].url, "https://hostelhelp.example/properties/0896284d-1ca8-44cc-aa4d-39b53e3ca4a1");
    assert.equal(entries[1].lastModified, undefined);
  });
});
