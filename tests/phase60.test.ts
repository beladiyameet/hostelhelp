import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  getSocialSectionCopy,
  resolveFooterSocialProfiles,
  validateSocialProfileUrl,
} from "@/lib/social-links";

describe("Phase 6.0 branding, social footer & public UI cleanup", () => {
  it("validates official HTTPS social URLs strictly and rejects unsafe inputs", () => {
    assert.equal(
      validateSocialProfileUrl("https://www.instagram.com/hostelhelp", ["instagram.com"]),
      "https://www.instagram.com/hostelhelp"
    );
    assert.equal(
      validateSocialProfileUrl("https://linkedin.com/company/hostelhelp", ["linkedin.com"]),
      "https://linkedin.com/company/hostelhelp"
    );
    assert.equal(validateSocialProfileUrl("http://instagram.com/hostelhelp", ["instagram.com"]), null);
    assert.equal(validateSocialProfileUrl("https://instagram.com/", ["instagram.com"]), null);
    assert.equal(validateSocialProfileUrl("https://evil.example/hostelhelp", ["instagram.com"]), null);
    assert.equal(validateSocialProfileUrl("https://instagram.com:8443/hostelhelp", ["instagram.com"]), null);
    assert.equal(validateSocialProfileUrl("https://user:pass@instagram.com/hostelhelp", ["instagram.com"]), null);
    assert.equal(validateSocialProfileUrl("#", ["instagram.com"]), null);
    assert.equal(validateSocialProfileUrl("", ["instagram.com"]), null);
  });

  it("uses trusted platform homepages when unconfigured or invalid in both development and production", () => {
    for (const envName of ["development", "production"] as const) {
      const profiles = resolveFooterSocialProfiles({
        NODE_ENV: envName,
        HOSTELHELP_YOUTUBE_URL: "https://evil.example/@bad",
      });
      assert.equal(profiles.length, 4);
      assert.ok(profiles.every((p) => !p.isOfficial));
      assert.equal(profiles[0].href, "https://www.instagram.com/");
      assert.equal(profiles[1].href, "https://www.linkedin.com/");
      assert.equal(profiles[2].href, "https://www.facebook.com/");
      assert.equal(profiles[3].href, "https://www.youtube.com/");
      assert.deepEqual(getSocialSectionCopy(profiles), {
        heading: "Social media",
        note: "Official HostelHelp profiles coming soon",
      });
    }
  });

  it("handles mixed and fully configured official profiles cleanly", () => {
    const mixed = resolveFooterSocialProfiles({
      NODE_ENV: "production",
      HOSTELHELP_INSTAGRAM_URL: "https://www.instagram.com/hostelhelp",
      HOSTELHELP_FACEBOOK_URL: "http://facebook.com/insecure",
    });
    assert.equal(mixed.filter((p) => p.isOfficial).length, 1);
    assert.equal(mixed[0].href, "https://www.instagram.com/hostelhelp");
    assert.equal(mixed[2].href, "https://www.facebook.com/");
    assert.deepEqual(getSocialSectionCopy(mixed), {
      heading: "Social media",
      note: "More official HostelHelp profiles coming soon",
    });

    const full = resolveFooterSocialProfiles({
      NODE_ENV: "production",
      HOSTELHELP_INSTAGRAM_URL: "https://www.instagram.com/hostelhelp",
      HOSTELHELP_LINKEDIN_URL: "https://www.linkedin.com/company/hostelhelp",
      HOSTELHELP_FACEBOOK_URL: "https://www.facebook.com/hostelhelp",
      HOSTELHELP_YOUTUBE_URL: "https://www.youtube.com/@hostelhelp",
    });
    assert.ok(full.every((p) => p.isOfficial));
    assert.deepEqual(getSocialSectionCopy(full), {
      heading: "Follow HostelHelp",
      note: null,
    });
  });

  it("removes LocationIntelligenceCard from the public property detail page", () => {
    const detailPage = fs.readFileSync(
      path.join(process.cwd(), "src/app/properties/[id]/page.tsx"),
      "utf8"
    );
    assert.equal(detailPage.includes("LocationIntelligenceCard"), false);
    assert.equal(detailPage.includes("isLocationIntelProviderEnabled"), false);
  });

  it("uses clean HostelHelp title template and ships brand icons", () => {
    const layout = fs.readFileSync(path.join(process.cwd(), "src/app/layout.tsx"), "utf8");
    assert.ok(layout.includes('default: "HostelHelp · Find Your Stay"'));
    assert.ok(layout.includes('template: "%s · HostelHelp"'));
    assert.ok(fs.existsSync(path.join(process.cwd(), "src/app/icon.svg")));
    assert.ok(fs.existsSync(path.join(process.cwd(), "src/app/apple-icon.png")));
  });
});
