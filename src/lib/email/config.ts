import "server-only";

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromEmail: string;
  fromName: string;
  adminEmail: string | null;
}

function cleanEnvValue(value: string | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Strips CR/LF to protect email headers from injection.
 */
export function sanitizeEmailHeader(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

/**
 * Reads Gmail/SMTP configuration from Next.js server environment variables.
 * Returns null if required SMTP transport credentials are not configured yet.
 */
export function getSmtpConfig(): SmtpConfig | null {
  const host = cleanEnvValue(process.env.SMTP_HOST);
  const rawPort = cleanEnvValue(process.env.SMTP_PORT) || "587";
  const user = cleanEnvValue(process.env.SMTP_USER);
  const pass = cleanEnvValue(process.env.SMTP_PASS);
  const fromEmail = cleanEnvValue(process.env.EMAIL_FROM) || user;
  const fromName =
    sanitizeEmailHeader(cleanEnvValue(process.env.EMAIL_FROM_NAME)) ||
    "HostelHelp";
  const adminEmail = cleanEnvValue(process.env.ADMIN_EMAIL) || null;

  if (!host || !user || !pass || !fromEmail) {
    return null;
  }

  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return null;
  }

  return {
    host,
    port,
    secure: port === 465,
    user,
    pass,
    fromEmail: sanitizeEmailHeader(fromEmail),
    fromName,
    adminEmail: adminEmail ? sanitizeEmailHeader(adminEmail) : null,
  };
}

/**
 * Resolves the configured Admin notification inbox from Next.js server env.
 */
export function getConfiguredAdminEmail(): string | null {
  const adminEmail = cleanEnvValue(process.env.ADMIN_EMAIL);
  if (!adminEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
    return null;
  }
  return sanitizeEmailHeader(adminEmail);
}

/**
 * Resolves the application base URL for transactional email action links.
 */
export function resolveEmailAppBaseUrl(): string {
  const siteUrl =
    cleanEnvValue(process.env.NEXT_PUBLIC_SITE_URL) ||
    cleanEnvValue(process.env.NEXT_PUBLIC_APP_URL);

  if (siteUrl && /^https?:\/\//i.test(siteUrl)) {
    return siteUrl.replace(/\/+$/, "");
  }

  const vercelUrl = cleanEnvValue(process.env.VERCEL_URL);
  if (vercelUrl) {
    return `https://${vercelUrl.replace(/\/+$/, "")}`;
  }

  return "http://127.0.0.1:3000";
}
