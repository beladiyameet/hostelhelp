import "server-only";

import nodemailer, { type Transporter } from "nodemailer";
import {
  getSmtpConfig,
  sanitizeEmailHeader,
  type SmtpConfig,
} from "@/lib/email/config";
import { loadEmailCover, type EmailCoverRequest } from "@/lib/email/property-cover";
import type { RenderedEmailTemplate } from "@/lib/email/templates";
import { createAdminClient } from "@/lib/supabase/admin";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let cachedTransportKey = "";
let cachedTransporter: Transporter | null = null;

function getOrCreateTransporter(config: SmtpConfig): Transporter {
  const key = `${config.host}:${config.port}:${config.user}`;
  if (cachedTransporter && cachedTransportKey === key) {
    return cachedTransporter;
  }

  cachedTransportKey = key;
  cachedTransporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    auth: {
      user: config.user,
      pass: config.pass,
    },
  });

  return cachedTransporter;
}

export interface EmailDispatchResult {
  sent: boolean;
  status:
    | "sent"
    | "duplicate_skipped"
    | "skipped_unconfigured"
    | "invalid_recipient"
    | "failed";
}

function formatSafeErrorMessage(err: unknown): string {
  // Provider messages can contain credentials or recipient addresses.
  return err instanceof Error && err.name === "TimeoutError" ? "Delivery timeout" : "Mail service unavailable";
}

async function finalizeDispatch(
  client: ReturnType<typeof createAdminClient>,
  id: string,
  eventType: string,
  values: { status: "sent"; sent_at: string; error_message: null } | { status: "failed"; error_message: string },
): Promise<void> {
  try {
    const { error } = await client.from("email_dispatch_logs").update(values).eq("id", id);
    if (!error) return;
  } catch {
    // Preserve the actual SMTP outcome even if the dispatch ledger is unavailable.
  }
  console.error("[email] Unable to finalize email dispatch", { eventType, status: values.status });
}

/**
 * Claims an idempotency key in public.email_dispatch_logs, dispatches a branded
 * HTML + plain-text email over Gmail SMTP, and records sent/failed status cleanly.
 * Never throws so primary business actions are never rolled back by SMTP errors.
 */
export async function sendIdempotentEmail(params: {
  idempotencyKey: string;
  eventType: string;
  to: string;
  template: RenderedEmailTemplate;
  cover?: EmailCoverRequest;
}): Promise<EmailDispatchResult> {
  const recipient = sanitizeEmailHeader(params.to).toLowerCase();
  if (!EMAIL_PATTERN.test(recipient)) {
    return { sent: false, status: "invalid_recipient" };
  }

  const smtp = getSmtpConfig();
  if (!smtp) {
    console.warn("[email] SMTP env vars not configured; delivery skipped", {
      eventType: params.eventType,
    });
    return { sent: false, status: "skipped_unconfigured" };
  }

  let logId: string;
  let adminClient: ReturnType<typeof createAdminClient>;

  try {
    adminClient = createAdminClient();
    const { data: claimed, error: claimError } = await adminClient
      .from("email_dispatch_logs")
      .insert({
        idempotency_key: params.idempotencyKey,
        event_type: params.eventType,
        recipient_email: recipient,
        status: "pending",
      })
      .select("id")
      .single();

    if (claimError) {
      if (claimError.code === "23505") {
        return { sent: false, status: "duplicate_skipped" };
      }

      console.error("[email] Unable to claim email dispatch lock", {
        eventType: params.eventType,
        code: claimError.code,
      });
      return { sent: false, status: "failed" };
    }

    if (!claimed?.id) {
      console.error("[email] Email dispatch claim returned no identifier", { eventType: params.eventType });
      return { sent: false, status: "failed" };
    }
    logId = claimed.id;
  } catch (err) {
    console.error("[email] Email dispatch ledger unavailable", {
      eventType: params.eventType,
      error: formatSafeErrorMessage(err),
    });
    return { sent: false, status: "failed" };
  }

  try {
    const transporter = getOrCreateTransporter(smtp);
    const cover = params.cover && params.template.htmlWithCover
      ? await loadEmailCover(adminClient, params.cover, recipient)
      : null;
    await transporter.sendMail({
      from: `"${smtp.fromName}" <${smtp.fromEmail}>`,
      to: recipient,
      subject: sanitizeEmailHeader(params.template.subject),
      text: params.template.text,
      html: cover && params.template.htmlWithCover
        ? params.template.htmlWithCover(cover.cid)
        : params.template.html,
      disableFileAccess: true,
      disableUrlAccess: true,
      ...(cover ? { attachments: [cover] } : {}),
    });

    await finalizeDispatch(adminClient, logId, params.eventType, {
      status: "sent",
      sent_at: new Date().toISOString(),
      error_message: null,
    });

    return { sent: true, status: "sent" };
  } catch (err) {
    const safeError = formatSafeErrorMessage(err);
    console.error("[email] SMTP delivery failed", {
      eventType: params.eventType,
      error: safeError,
    });

    await finalizeDispatch(adminClient, logId, params.eventType, {
      status: "failed",
      error_message: safeError,
    });

    return { sent: false, status: "failed" };
  }
}
