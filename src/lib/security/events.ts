// Keep the contract in lockstep with the private SQL validator (parity test).
export const catalog = {
  "auth.login_succeeded": {"sev":"INFO","actor":"self","target":"account","meta":{},"out":"SUCCESS","source":"server"},
  "auth.email_verified": {"sev":"INFO","actor":"self","target":"account","meta":{},"out":"SUCCESS","source":"server"},
  "auth.recovery_verified": {"sev":"INFO","actor":"self","target":"account","meta":{},"out":"SUCCESS","source":"server"},
  "auth.password_changed": {"sev":"HIGH","actor":"self","target":"account","meta":{},"out":"SUCCESS","source":"server"},
  "auth.login_failed": {"sev":"LOW","actor":"none","target":null,"meta":{},"out":"FAILURE","source":"server"},
  "auth.registration_requested": {"sev":"INFO","actor":"none","target":null,"meta":{},"out":"SUCCESS","source":"server"},
  "auth.password_reset_requested": {"sev":"INFO","actor":"none","target":null,"meta":{},"out":"SUCCESS","source":"server"},
  "auth.operation_unconfirmed": {"sev":"MEDIUM","actor":"optional","target":null,"meta":{"operation":"login registration verification recovery reset password"},"out":"UNKNOWN","source":"server"},
  "auth.operation_failed": {"sev":"LOW","actor":"optional","target":null,"meta":{"operation":"registration verification recovery reset password"},"out":"FAILURE","source":"server"},
  "auth.logout_succeeded": {"sev":"INFO","actor":"none","target":null,"meta":{"provider_result":"confirmed failed unknown"},"out":"SUCCESS","source":"server"},
  "auth.logout_failed": {"sev":"MEDIUM","actor":"none","target":null,"meta":{"provider_result":"confirmed failed unknown"},"out":"FAILURE","source":"server"},
  "access.suspended_denied": {"sev":"MEDIUM","actor":"known","target":null,"meta":{"surface":"protected admin login role"},"out":"DENIED","source":"server"},
  "access.role_denied": {"sev":"MEDIUM","actor":"known","target":null,"meta":{"surface":"protected admin login role"},"out":"DENIED","source":"server"},
  "admin.auth_sync": {"sev":"HIGH","actor":"admin","target":"account","meta":{"operation":"ban unban"},"out":"SUCCESS FAILURE UNKNOWN","source":"server"},
  "admin.operation_failed": {"sev":"MEDIUM","actor":"admin","target":"account","meta":{"operation":"suspend reinstate"},"out":"FAILURE","source":"server"},
  "admin.user_reinstated": {"sev":"HIGH","actor":"admin","target":"account","meta":{"active":true},"out":"SUCCESS","source":"db"},
  "admin.owner_verified": {"sev":"MEDIUM","actor":"admin","target":"profile","meta":{"verified":true},"out":"SUCCESS","source":"db"},
  "admin.user_suspended": {"sev":"HIGH","actor":"admin","target":"account","meta":{"active":false},"out":"SUCCESS","source":"db"},
  "admin.owner_unverified": {"sev":"MEDIUM","actor":"admin","target":"profile","meta":{"verified":false},"out":"SUCCESS","source":"db"},
  "property.approved": {"sev":"HIGH","actor":"admin","target":"property","meta":{"from":"pending approved rejected changes_requested suspended","to":"approved","verification_id":"uuid"},"out":"SUCCESS","source":"db"},
  "property.rejected": {"sev":"HIGH","actor":"admin","target":"property","meta":{"from":"pending approved rejected changes_requested suspended","to":"rejected","verification_id":"uuid"},"out":"SUCCESS","source":"db"},
  "property.changes_requested": {"sev":"HIGH","actor":"admin","target":"property","meta":{"from":"pending approved rejected changes_requested suspended","to":"changes_requested","verification_id":"uuid"},"out":"SUCCESS","source":"db"},
  "property.suspended": {"sev":"HIGH","actor":"admin","target":"property","meta":{"from":"pending approved rejected changes_requested suspended draft","to":"suspended","verification_id":"optional_uuid"},"out":"SUCCESS","source":"db"},
  "property.paused": {"sev":"MEDIUM","actor":"admin","target":"property","meta":{"active":false},"out":"SUCCESS","source":"db"},
  "property.resumed": {"sev":"MEDIUM","actor":"admin","target":"property","meta":{"active":true},"out":"SUCCESS","source":"db"},
  "property.archived": {"sev":"MEDIUM","actor":"admin","target":"property","meta":{"active":false},"out":"SUCCESS","source":"db"},
  "property.restored": {"sev":"MEDIUM","actor":"admin","target":"property","meta":{"active":true},"out":"SUCCESS","source":"db"},
  "report.status_changed": {"sev":"MEDIUM","actor":"admin","target":"report","meta":{"from":"open under_review resolved dismissed","to":"open under_review resolved dismissed"},"out":"SUCCESS","source":"db"},
  "report.notes_changed": {"sev":"MEDIUM","actor":"admin","target":"report","meta":{"fields_changed":true},"out":"SUCCESS","source":"db"},
  "support.status_changed": {"sev":"MEDIUM","actor":"admin","target":"ticket","meta":{"from":"open in_progress resolved","to":"open in_progress resolved"},"out":"SUCCESS","source":"db"},
  "support.reopened": {"sev":"INFO","actor":"sender","target":"ticket","meta":{"from":"resolved","to":"open"},"out":"SUCCESS","source":"db"},
  "catalog.city_created": {"sev":"LOW","actor":"admin","target":"city","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},
  "catalog.city_updated": {"sev":"LOW","actor":"admin","target":"city","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},
  "catalog.city_deleted": {"sev":"LOW","actor":"admin","target":"city","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},
  "catalog.college_created": {"sev":"LOW","actor":"admin","target":"college","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},
  "catalog.college_updated": {"sev":"LOW","actor":"admin","target":"college","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},
  "catalog.college_deleted": {"sev":"LOW","actor":"admin","target":"college","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},
  "catalog.amenity_created": {"sev":"LOW","actor":"admin","target":"amenity","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},
  "catalog.amenity_updated": {"sev":"LOW","actor":"admin","target":"amenity","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},
  "catalog.amenity_deleted": {"sev":"LOW","actor":"admin","target":"amenity","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},
  "alert.flagged": {"sev":"MEDIUM","actor":"admin","target":"event","meta":{},"out":"SUCCESS","source":"db"},
  "alert.acknowledged": {"sev":"MEDIUM","actor":"admin","target":"event","meta":{},"out":"SUCCESS","source":"db"},
  "alert.resolved": {"sev":"MEDIUM","actor":"admin","target":"event","meta":{},"out":"SUCCESS","source":"db"},
  "alert.reopened": {"sev":"MEDIUM","actor":"admin","target":"event","meta":{},"out":"SUCCESS","source":"db"},
  "admin.security_export": {"sev":"MEDIUM","actor":"admin","target":null,"meta":{},"out":"SUCCESS","source":"db"},
  "auth.mfa_enrolled": {"sev":"HIGH","actor":"self","target":"account","meta":{},"out":"SUCCESS","source":"server"},
  "auth.mfa_removed": {"sev":"HIGH","actor":"self","target":"account","meta":{},"out":"SUCCESS","source":"server"},
  "auth.sessions_revoked": {"sev":"HIGH","actor":"self","target":"account","meta":{"operation":"local others global"},"out":"SUCCESS","source":"server"},
  "upload.accepted": {"sev":"MEDIUM","actor":"known","target":"property","meta":{"operation":"image evidence avatar"},"out":"SUCCESS","source":"server"},
  "upload.rejected": {"sev":"MEDIUM","actor":"known","target":"property","meta":{"operation":"image evidence avatar"},"out":"FAILURE","source":"server"},
  "upload.scan_unavailable": {"sev":"MEDIUM","actor":"known","target":"property","meta":{"operation":"image evidence avatar"},"out":"UNKNOWN","source":"server"},
  "admin.retention_executed": {"sev":"HIGH","actor":"admin","target":null,"meta":{},"out":"SUCCESS","source":"db"},
} as const;

export type EventName = keyof typeof catalog;
export type Observation = { [K in EventName]: typeof catalog[K]["source"] extends "server" ? K : never }[EventName];
export type Outcome = "SUCCESS" | "FAILURE" | "UNKNOWN" | "DENIED";
export type Metadata = Partial<Record<"operation" | "provider_result" | "surface" | "from" | "to" | "verified" | "active" | "fields_changed" | "verification_id", string | boolean>>;

export const retentionDays = { routine: 90, failed: 90, denial: 180, moderation: 365, critical: 365 } as const;
export function retention(name: EventName) {
  if (name.startsWith("access.")) return retentionDays.denial;
  if (!name.startsWith("auth.")) return retentionDays.moderation;
  return catalog[name].out === "FAILURE" ? retentionDays.failed : retentionDays.routine;
}

export const operationId = () => crypto.randomUUID();
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function validateObservation(name: Observation, result: Outcome, actor: string | null,
  target: string | null, meta: Metadata) {
  if (!Object.hasOwn(catalog, name)) return false;
  const spec = catalog[name];
  if (spec.source !== "server" || !spec.out.split(" ").includes(result)) return false;
  if ([actor, target].some(id => id !== null && (typeof id !== "string" || !uuid.test(id)))) return false;
  if (spec.actor === "none" ? actor !== null : spec.actor !== "optional" && !actor) return false;
  if (Boolean(target) !== Boolean(spec.target) || (spec.actor === "self" && actor !== target)) return false;
  if (!meta || Object.getPrototypeOf(meta) !== Object.prototype || Object.keys(meta).length > 5) return false;
  const rules: Record<string,string> = spec.meta;
  if (Object.keys(meta).length !== Object.keys(rules).length) return false;
  return Object.entries(meta).every(([key,value]) => Object.hasOwn(rules,key) &&
    typeof value === "string" && value.length <= 48 && rules[key].split(" ").includes(value))
    && new TextEncoder().encode(JSON.stringify(meta)).length <= 1024;
}

export function rejected(error: unknown) {
  const status = (error as { status?: number } | null)?.status;
  return typeof status === "number" && status >= 400 && status < 500 && status !== 408;
}

export function terminalRequest(headers: Pick<Headers,"get" | "has">) {
  return !headers.has("next-router-prefetch") && !headers.has("next-router-segment-prefetch")
    && !headers.has("x-middleware-prefetch") && !headers.has("rsc")
    && !/prefetch/i.test([headers.get("purpose"), headers.get("sec-purpose")].join(" "));
}
