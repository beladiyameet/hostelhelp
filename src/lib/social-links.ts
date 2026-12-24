export type SocialPlatform = "instagram" | "linkedin" | "facebook" | "youtube";

export interface SocialProfileConfig {
  platform: SocialPlatform;
  label: string;
  envKey: string;
  hosts: readonly string[];
  href: string;
  isOfficial: boolean;
}

const SOCIAL_SPECS: ReadonlyArray<{
  platform: SocialPlatform;
  label: string;
  envKey: string;
  hosts: readonly string[];
  fallbackUrl: string;
}> = [
  {
    platform: "instagram",
    label: "Instagram",
    envKey: "HOSTELHELP_INSTAGRAM_URL",
    hosts: ["instagram.com"],
    fallbackUrl: "https://www.instagram.com/",
  },
  {
    platform: "linkedin",
    label: "LinkedIn",
    envKey: "HOSTELHELP_LINKEDIN_URL",
    hosts: ["linkedin.com"],
    fallbackUrl: "https://www.linkedin.com/",
  },
  {
    platform: "facebook",
    label: "Facebook",
    envKey: "HOSTELHELP_FACEBOOK_URL",
    hosts: ["facebook.com"],
    fallbackUrl: "https://www.facebook.com/",
  },
  {
    platform: "youtube",
    label: "YouTube",
    envKey: "HOSTELHELP_YOUTUBE_URL",
    hosts: ["youtube.com"],
    fallbackUrl: "https://www.youtube.com/",
  },
];

export function validateSocialProfileUrl(
  value: string | undefined,
  allowedHosts: readonly string[]
): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (
      url.protocol === "https:" &&
      allowedHosts.includes(host) &&
      !url.port &&
      !url.username &&
      !url.password &&
      url.pathname !== "/"
    ) {
      return url.href;
    }
  } catch {
    // Malformed or invalid URLs are rejected safely.
  }

  return null;
}

export function resolveFooterSocialProfiles(
  env: Record<string, string | undefined> = process.env
): SocialProfileConfig[] {
  return SOCIAL_SPECS.map<SocialProfileConfig>((spec) => {
    const officialUrl = validateSocialProfileUrl(env[spec.envKey], spec.hosts);
    if (officialUrl) {
      return {
        platform: spec.platform,
        label: spec.label,
        envKey: spec.envKey,
        hosts: spec.hosts,
        href: officialUrl,
        isOfficial: true,
      };
    }
    return {
      platform: spec.platform,
      label: spec.label,
      envKey: spec.envKey,
      hosts: spec.hosts,
      href: spec.fallbackUrl,
      isOfficial: false,
    };
  });
}

export function getSocialSectionCopy(profiles: ReadonlyArray<SocialProfileConfig>): {
  heading: string;
  note: string | null;
} {
  const officialCount = profiles.filter((p) => p.isOfficial).length;
  if (officialCount === profiles.length) {
    return { heading: "Follow HostelHelp", note: null };
  }
  return {
    heading: "Social media",
    note:
      officialCount > 0
        ? "More official HostelHelp profiles coming soon"
        : "Official HostelHelp profiles coming soon",
  };
}
