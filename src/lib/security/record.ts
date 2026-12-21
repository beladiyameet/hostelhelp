import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { catalog, operationId, rejected, validateObservation, type Metadata, type Observation, type Outcome } from "./events";

export async function record(name: Observation, actor: string | null = null, meta: Metadata = {},
  target: string | null = null, outcome?: Outcome, correlation?: string, eventId?: string) {
  try {
    const result = outcome ?? catalog[name].out as Outcome;
    const subject = catalog[name].actor === "self" ? actor : target;
    if (!validateObservation(name, result, actor, subject, meta)) throw new Error();
    const { error } = await createAdminClient().rpc("record_security_event", {
      p_kind: name, p_id: eventId ?? operationId(), p_operation: correlation ?? operationId(),
      p_result: result, p_actor: actor, p_target: subject, p_meta: meta,
    }).abortSignal(AbortSignal.timeout(750));
    if (error) throw new Error();
  } catch {
    console.warn("[security] observation unavailable");
  }
}

export async function observeAuth<T extends { error: unknown }>(
  operation: "registration" | "verification" | "recovery" | "reset" | "password" | "login",
  call: () => Promise<T>, actor: string | null = null,
) {
  let response: T;
  try {
    response = await call();
  } catch (error) {
    await record("auth.operation_unconfirmed", actor, { operation });
    throw error;
  }
  if (response.error) {
    if (!rejected(response.error)) await record("auth.operation_unconfirmed", actor, { operation });
    else if (operation === "login") await record("auth.login_failed");
    else await record("auth.operation_failed", actor, { operation });
  } else if (operation === "registration") await record("auth.registration_requested");
  else if (operation === "reset") await record("auth.password_reset_requested");
  else if (operation === "password" && actor) await record("auth.password_changed", actor);
  return response;
}

export async function observeSync<T extends { error: unknown }>(
  actor: string, target: string, operation: "ban" | "unban", call: () => Promise<T>, correlation: string,
) {
  let response: T;
  try {
    response = await call();
  } catch (error) {
    await record("admin.auth_sync", actor, { operation }, target, "UNKNOWN", correlation);
    throw error;
  }
  await record("admin.auth_sync", actor, { operation }, target,
    !response.error ? "SUCCESS" : rejected(response.error) ? "FAILURE" : "UNKNOWN", correlation);
  return response;
}
