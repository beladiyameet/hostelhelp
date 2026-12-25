import { resolveEmailAppBaseUrl } from "@/lib/email/config";

export interface RenderedEmailTemplate {
  subject: string;
  html: string;
  text: string;
  htmlWithCover?: (cid: string) => string;
}

interface EmailDetailRow {
  label: string;
  value: string;
}

interface BrandedEmailLayoutInput {
  subject: string;
  preheader: string;
  badge: string;
  statusTone?: "neutral" | "success" | "review" | "alert";
  heading: string;
  greeting: string;
  paragraphs: string[];
  details?: EmailDetailRow[];
  ctaLabel?: string;
  ctaUrl?: string;
  footerReason: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sanitizeHeaderLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function sanitizeUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return null;
  }
  return trimmed;
}

/**
 * Renders a responsive HostelHelp-branded HTML email with a matching plain-text body.
 */
function renderHostelHelpEmail(
  input: BrandedEmailLayoutInput
): RenderedEmailTemplate {
  const safeSubject = sanitizeHeaderLine(input.subject);
  const safePreheader = sanitizeHeaderLine(input.preheader);
  const safeCtaUrl = sanitizeUrl(input.ctaUrl);
  const siteUrl = resolveEmailAppBaseUrl();
  const supportUrl = `${siteUrl}/contact`;
  const logoUrl = `${siteUrl}/apple-icon.png`;
  const tone = {
    neutral: { background: "#e7eef5", foreground: "#20364b" },
    success: { background: "#e4f1e9", foreground: "#215541" },
    review: { background: "#f6ead6", foreground: "#714b1c" },
    alert: { background: "#f6e6e6", foreground: "#8b3437" },
  }[input.statusTone ?? "neutral"];

  const paragraphsHtml = input.paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#222d3d;">${escapeHtml(
          p
        )}</p>`
    )
    .join("");

  const detailsRows = (input.details ?? []).filter((d) => d.value.trim().length > 0);
  const detailsHtml =
    detailsRows.length > 0
      ? `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:18px 0;background-color:#f8f6f2;border:1px solid #d8dee5;border-radius:12px;">
          <tr>
            <td style="padding:14px 16px;">
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                ${detailsRows
                  .map(
                    (row) => `<tr>
                      <td style="padding:5px 0;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#526071;vertical-align:top;width:35%;padding-right:10px;word-break:break-word;">${escapeHtml(
                        row.label
                      )}</td>
                      <td style="padding:5px 0;font-size:14px;font-weight:600;color:#222d3d;vertical-align:top;word-break:break-word;overflow-wrap:anywhere;">${escapeHtml(
                        row.value
                      )}</td>
                    </tr>`
                  )
                  .join("")}
              </table>
            </td>
          </tr>
        </table>`
      : "";

  const ctaHtml =
    input.ctaLabel && safeCtaUrl
      ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 12px 0;">
          <tr>
            <td align="center" bgcolor="#20364b" style="border-radius:10px;background-color:#20364b;">
              <a href="${escapeHtml(
                safeCtaUrl
              )}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">${escapeHtml(
          input.ctaLabel
        )}</a>
            </td>
          </tr>
        </table>
        <p style="margin:0 0 16px 0;font-size:12px;line-height:1.5;color:#526071;">
          If the button does not work, copy this link into your browser:<br />
          <a href="${escapeHtml(
            safeCtaUrl
          )}" style="color:#304f6d;text-decoration:underline;word-break:break-all;overflow-wrap:anywhere;">${escapeHtml(
          safeCtaUrl
        )}</a>
        </p>`
      : "";

  const renderHtml = (coverCid?: string) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeHtml(safeSubject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8f6f2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#222d3d;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(
    safePreheader
  )}</div>
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f8f6f2;">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <!--[if mso]><table role="presentation" cellpadding="0" cellspacing="0" width="600"><tr><td><![endif]-->
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="width:100%;max-width:600px;background-color:#ffffff;border:1px solid #d8dee5;border-radius:16px;overflow:hidden;">
          <tr>
            <td bgcolor="#20364b" style="background-color:#20364b;padding:19px 20px;border-bottom:3px solid #c6a46d;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td width="44" valign="middle" style="padding-right:12px;">
                    <img src="${escapeHtml(logoUrl)}" width="40" height="40" alt="" style="display:block;border:0;border-radius:9px;" />
                  </td>
                  <td valign="middle">
                    <p style="margin:0;font-size:19px;line-height:1.2;font-weight:700;color:#ffffff;">HostelHelp</p>
                    <p style="margin:4px 0 0;font-size:12px;line-height:1.3;color:#dce6ef;">Gujarat Stays</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 20px 20px;word-break:break-word;overflow-wrap:anywhere;">
              <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:${tone.background};color:${tone.foreground};font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;">${escapeHtml(
                input.badge
              )}</span>
              <h1 style="margin:14px 0 12px 0;font-size:22px;line-height:1.3;font-weight:800;color:#222d3d;">${escapeHtml(
                input.heading
              )}</h1>
              <p style="margin:0 0 14px 0;font-size:15px;font-weight:600;color:#222d3d;">${escapeHtml(
                input.greeting
              )}</p>
              ${paragraphsHtml}
              ${coverCid ? `<img src="cid:${escapeHtml(coverCid)}" alt="Property cover photo" width="556" style="display:block;width:100%;max-width:556px;height:auto;border:0;margin:0 0 16px;border-radius:10px;" />` : ""}
              ${detailsHtml}
              ${ctaHtml}
            </td>
          </tr>
          <tr>
            <td style="border-top:1px solid #d8dee5;background-color:#f8f6f2;padding:16px 20px;">
              <p style="margin:0 0 6px 0;font-size:12px;line-height:1.5;color:#526071;">${escapeHtml(
                input.footerReason
              )}</p>
              <p style="margin:10px 0 0;font-size:12px;line-height:1.5;color:#526071;">
                <a href="${escapeHtml(siteUrl)}" style="color:#304f6d;text-decoration:underline;">Visit HostelHelp</a>
                &nbsp;·&nbsp; <a href="${escapeHtml(supportUrl)}" style="color:#304f6d;text-decoration:underline;">Contact support</a>
              </p>
            </td>
          </tr>
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textParts = [
    `HostelHelp — ${input.badge}`,
    "",
    input.heading,
    "",
    input.greeting,
    "",
    ...input.paragraphs,
  ];

  if (detailsRows.length > 0) {
    textParts.push("", ...detailsRows.map((row) => `${row.label}: ${row.value}`));
  }
  if (input.ctaLabel && safeCtaUrl) {
    textParts.push("", `${input.ctaLabel}: ${safeCtaUrl}`);
  }
  textParts.push("", "---", input.footerReason, `Visit HostelHelp: ${siteUrl}`, `Contact support: ${supportUrl}`);

  return {
    subject: safeSubject,
    html: renderHtml(),
    htmlWithCover: (cid) => renderHtml(cid),
    text: textParts.join("\n"),
  };
}

export function buildWelcomeEmail(params: {
  fullName: string;
  role: "seeker" | "owner";
  dashboardUrl: string;
}): RenderedEmailTemplate {
  const roleLabel = params.role === "owner" ? "Property Owner" : "Stay Seeker";
  const nextStep =
    params.role === "owner"
      ? "You can now complete your Host Brand Name, add your hostel or PG property details, upload photos and room options, and submit listings for Admin verification."
      : "You can now explore hostels, PGs, and student rooms across Gujarat, save favourites, and message hosts directly.";

  return renderHostelHelpEmail({
    subject: "Welcome to HostelHelp — your email is verified",
    preheader: `Your ${roleLabel} account is now verified and active.`,
    badge: "Email Verified",
    statusTone: "success",
    heading: "Welcome to HostelHelp",
    greeting: `Hi ${params.fullName},`,
    paragraphs: [
      `Thank you for confirming your email address. Your ${roleLabel} account is now verified and ready to use.`,
      nextStep,
    ],
    details: [
      { label: "Account Role", value: roleLabel },
      { label: "Verification Status", value: "Email Verified" },
    ],
    ctaLabel: params.role === "owner" ? "Open Owner Portal" : "Open Seeker Dashboard",
    ctaUrl: params.dashboardUrl,
    footerReason:
      "You received this email because your HostelHelp account email address was just verified.",
  });
}

export function buildNewInquiryOwnerEmail(params: {
  ownerName: string;
  propertyTitle: string;
  locality: string;
  roomLabel: string | null;
  occupantCount: number;
  preferredMoveInDate: string | null;
  seekerDisplayName: string;
  conversationUrl: string;
}): RenderedEmailTemplate {
  return renderHostelHelpEmail({
    subject: `New inquiry for ${params.propertyTitle} — HostelHelp`,
    preheader: `${params.seekerDisplayName} sent an inquiry for ${params.propertyTitle}.`,
    badge: "New Inquiry",
    heading: "You received a new stay inquiry",
    greeting: `Hi ${params.ownerName},`,
    paragraphs: [
      `${params.seekerDisplayName} submitted a new inquiry about your listing "${params.propertyTitle}" on HostelHelp.`,
      "Reply promptly inside your Owner Inquiries inbox to answer questions or coordinate a property visit.",
    ],
    details: [
      { label: "Property", value: params.propertyTitle },
      { label: "Locality", value: params.locality },
      { label: "Room Option", value: params.roomLabel ?? "Any suitable room" },
      { label: "Occupants", value: String(params.occupantCount) },
      {
        label: "Preferred Move-in",
        value: params.preferredMoveInDate ?? "Flexible / not specified",
      },
    ],
    ctaLabel: "View & Reply to Inquiry",
    ctaUrl: params.conversationUrl,
    footerReason:
      "You received this email because a prospective resident submitted an inquiry on a listing you manage on HostelHelp.",
  });
}

export function buildInquiryConfirmationSeekerEmail(params: {
  seekerName: string;
  propertyTitle: string;
  locality: string;
  roomLabel: string | null;
  occupantCount: number;
  preferredMoveInDate: string | null;
  conversationUrl: string;
}): RenderedEmailTemplate {
  return renderHostelHelpEmail({
    subject: `Inquiry sent for ${params.propertyTitle} — HostelHelp`,
    preheader: `Your inquiry for ${params.propertyTitle} was delivered to the host.`,
    badge: "Inquiry Sent",
    statusTone: "success",
    heading: "Your inquiry has been submitted",
    greeting: `Hi ${params.seekerName},`,
    paragraphs: [
      `We have sent your inquiry for "${params.propertyTitle}" to the property owner. You can follow replies and continue the conversation from your Inquiries inbox.`,
    ],
    details: [
      { label: "Property", value: params.propertyTitle },
      { label: "Locality", value: params.locality },
      { label: "Room Option", value: params.roomLabel ?? "General inquiry" },
      { label: "Occupants", value: String(params.occupantCount) },
      {
        label: "Preferred Move-in",
        value: params.preferredMoveInDate ?? "Flexible / not specified",
      },
    ],
    ctaLabel: "Open Conversation",
    ctaUrl: params.conversationUrl,
    footerReason:
      "You received this confirmation because you submitted a stay inquiry from your HostelHelp Seeker account.",
  });
}

export function buildNewMessageEmail(params: {
  recipientName: string;
  senderRoleLabel: "Stay Seeker" | "Property Host";
  propertyTitle: string;
  conversationUrl: string;
}): RenderedEmailTemplate {
  return renderHostelHelpEmail({
    subject: `New message about ${params.propertyTitle} — HostelHelp`,
    preheader: `A ${params.senderRoleLabel.toLowerCase()} sent a new message in your inquiry thread.`,
    badge: "New Message",
    heading: "You have a new conversation reply",
    greeting: `Hi ${params.recipientName},`,
    paragraphs: [
      `A ${params.senderRoleLabel.toLowerCase()} sent a new message regarding "${params.propertyTitle}".`,
      "Open your HostelHelp inbox to read the message and reply safely inside the platform.",
    ],
    details: [
      { label: "Property", value: params.propertyTitle },
      { label: "Sent By", value: params.senderRoleLabel },
    ],
    ctaLabel: "Open Conversation",
    ctaUrl: params.conversationUrl,
    footerReason:
      "You received this email because you are a participant in an active HostelHelp inquiry conversation.",
  });
}

export function buildPropertySubmittedOwnerEmail(params: {
  ownerName: string;
  propertyTitle: string;
  locality: string;
  ownerPropertyUrl: string;
}): RenderedEmailTemplate {
  return renderHostelHelpEmail({
    subject: `Submission received: ${params.propertyTitle} — HostelHelp`,
    preheader: "Your property is now pending verification review.",
    badge: "Pending Verification",
    statusTone: "review",
    heading: "Property submitted for Admin review",
    greeting: `Hi ${params.ownerName},`,
    paragraphs: [
      `Your listing "${params.propertyTitle}" has been submitted for HostelHelp Administrator verification.`,
      "Your property is not verified or publicly visible yet. While verification is pending, property details and photos remain locked until an administrator completes the review.",
    ],
    details: [
      { label: "Property", value: params.propertyTitle },
      { label: "Locality", value: params.locality },
      { label: "Current Status", value: "Pending Verification Review" },
    ],
    ctaLabel: "View Submission Status",
    ctaUrl: params.ownerPropertyUrl,
    footerReason:
      "You received this confirmation because you submitted a property for verification from your HostelHelp Owner Portal.",
  });
}

export function buildPropertySubmittedAdminEmail(params: {
  propertyTitle: string;
  locality: string;
  hostDisplayName: string;
  adminReviewUrl: string;
}): RenderedEmailTemplate {
  return renderHostelHelpEmail({
    subject: `Admin Review Needed: ${params.propertyTitle} — HostelHelp`,
    preheader: `New property verification submission from ${params.hostDisplayName}.`,
    badge: "Verification Queue",
    statusTone: "review",
    heading: "New property submitted for verification",
    greeting: "Hello HostelHelp Admin,",
    paragraphs: [
      `A property owner submitted "${params.propertyTitle}" for verification review.`,
      "Review photos, room options, and verification evidence in the Admin Verification Queue before deciding whether to approve or reject.",
    ],
    details: [
      { label: "Property", value: params.propertyTitle },
      { label: "Locality", value: params.locality },
      { label: "Host Brand", value: params.hostDisplayName },
      { label: "Queue Status", value: "Pending Admin Verification" },
    ],
    ctaLabel: "Open Verification Review",
    ctaUrl: params.adminReviewUrl,
    footerReason:
      "You received this alert because your address is configured as ADMIN_EMAIL for HostelHelp moderation.",
  });
}

export function buildPropertyApprovedEmail(params: {
  ownerName: string;
  propertyTitle: string;
  locality: string;
  ownerPropertyUrl: string;
}): RenderedEmailTemplate {
  return renderHostelHelpEmail({
    subject: `Approved: ${params.propertyTitle} was approved — HostelHelp`,
    preheader: "Your listing review is complete. Check availability and visibility in the Owner Portal.",
    badge: "Listing Approved",
    statusTone: "success",
    heading: "Your property has been approved",
    greeting: `Hi ${params.ownerName},`,
    paragraphs: [
      `An administrator approved the listing "${params.propertyTitle}" in HostelHelp.`,
      "Listings labeled as demos are illustrative and do not represent available accommodation.",
      "As long as your listing has availability enabled and at least one active room option with available beds > 0, it will appear to stay seekers in public search.",
    ],
    details: [
      { label: "Property", value: params.propertyTitle },
      { label: "Locality", value: params.locality },
      { label: "Status", value: "Approved in HostelHelp" },
    ],
    ctaLabel: "Manage Property",
    ctaUrl: params.ownerPropertyUrl,
    footerReason:
      "You received this email because an administrator approved a property registered to your HostelHelp Owner account.",
  });
}

export function buildPropertyRejectedEmail(params: {
  ownerName: string;
  propertyTitle: string;
  locality: string;
  reason: string | null;
  isChangesRequested: boolean;
  ownerPropertyUrl: string;
}): RenderedEmailTemplate {
  const statusLabel = params.isChangesRequested
    ? "Changes Requested"
    : "Verification Rejected";

  return renderHostelHelpEmail({
    subject: `Verification update for ${params.propertyTitle} — HostelHelp`,
    preheader: "Administrator review feedback is ready for your property.",
    badge: statusLabel,
    statusTone: params.isChangesRequested ? "review" : "alert",
    heading: params.isChangesRequested
      ? "Updates requested for your listing"
      : "Your listing verification was not approved",
    greeting: `Hi ${params.ownerName},`,
    paragraphs: [
      `An administrator reviewed your verification submission for "${params.propertyTitle}" and could not approve it in its current state.`,
      "Please review the feedback below, update your property details, photos, or room options, and resubmit when ready.",
    ],
    details: [
      { label: "Property", value: params.propertyTitle },
      { label: "Locality", value: params.locality },
      { label: "Decision", value: statusLabel },
      {
        label: "Reason / Feedback",
        value: params.reason?.trim() || "Please review your verification checklist in the Owner Portal.",
      },
    ],
    ctaLabel: "Update & Resubmit Listing",
    ctaUrl: params.ownerPropertyUrl,
    footerReason:
      "You received this email because an administrator reviewed a verification submission for your HostelHelp property.",
  });
}

export function buildPropertyModerationStatusEmail(params: {
  ownerName: string;
  propertyTitle: string;
  locality: string;
  badge: string;
  heading: string;
  statusLabel: string;
  explanation: string;
  reason?: string | null;
  ownerPropertyUrl: string;
}): RenderedEmailTemplate {
  const details: EmailDetailRow[] = [
    { label: "Property", value: params.propertyTitle },
    { label: "Locality", value: params.locality },
    { label: "Updated Status", value: params.statusLabel },
  ];
  if (params.reason && params.reason.trim().length > 0) {
    details.push({ label: "Reason", value: params.reason.trim() });
  }

  return renderHostelHelpEmail({
    subject: `${params.statusLabel}: ${params.propertyTitle} — HostelHelp`,
    preheader: params.explanation,
    badge: params.badge,
    statusTone: params.statusLabel === "Suspended" ? "alert" : "neutral",
    heading: params.heading,
    greeting: `Hi ${params.ownerName},`,
    paragraphs: [params.explanation],
    details,
    ctaLabel: "Open Property Workspace",
    ctaUrl: params.ownerPropertyUrl,
    footerReason:
      "You received this email because an administrator updated the lifecycle or visibility status of your HostelHelp property.",
  });
}

export function buildSupportTicketAdminEmail(params: {
  senderName: string;
  senderRoleLabel: "Stay Seeker" | "Property Owner";
  categoryLabel: string;
  subject: string;
  messagePreview: string;
  adminTicketUrl: string;
}): RenderedEmailTemplate {
  return renderHostelHelpEmail({
    subject: `New Support Query (${params.senderRoleLabel}): ${params.subject} — HostelHelp`,
    preheader: `${params.senderName} (${params.senderRoleLabel}) submitted a support request.`,
    badge: `Support · ${params.senderRoleLabel}`,
    heading: "New support query submitted",
    greeting: "Hello HostelHelp Admin,",
    paragraphs: [
      `${params.senderName} (${params.senderRoleLabel}) submitted a support request through the Contact Us page.`,
      params.messagePreview,
    ],
    details: [
      { label: "Sender Role", value: params.senderRoleLabel },
      { label: "Category", value: params.categoryLabel },
      { label: "Subject", value: params.subject },
    ],
    ctaLabel: "Open in Admin Support",
    ctaUrl: params.adminTicketUrl,
    footerReason:
      "You received this internal alert because you are configured as the HostelHelp Admin notification recipient.",
  });
}

export function buildSupportReplyUserEmail(params: {
  recipientName: string;
  categoryLabel: string;
  subject: string;
  replyPreview: string;
  ticketUrl: string;
}): RenderedEmailTemplate {
  return renderHostelHelpEmail({
    subject: `Support Reply: ${params.subject} — HostelHelp`,
    preheader: "HostelHelp Support replied to your support conversation.",
    badge: "HostelHelp Support",
    heading: "You have a new reply from HostelHelp Support",
    greeting: `Hi ${params.recipientName},`,
    paragraphs: [
      `Our support team posted a new reply to your support ticket "${params.subject}".`,
      params.replyPreview,
    ],
    details: [
      { label: "Category", value: params.categoryLabel },
      { label: "Subject", value: params.subject },
    ],
    ctaLabel: "View Conversation",
    ctaUrl: params.ticketUrl,
    footerReason:
      "You received this email because HostelHelp Support responded to your support request.",
  });
}
