import { createHmac, timingSafeEqual } from "node:crypto";

export const recoveryCookie = "hh-recovery";
export const lifetime = 900;

// Server-only callback proof. Never infer recovery from a redirect parameter alone.
export function recoveryProof(session: string, secret: string, expires: number) {
  if (!session || !secret) throw new Error("Recovery is unavailable");
  const mac = createHmac("sha256", secret)
    .update("hostelhelp/recovery/v1:" + session + ":" + expires).digest("hex");
  return expires + "." + mac;
}

export function validRecovery(value: string, session: string, secret: string, now: number) {
  if (!session || !secret || !/^\d{10}\.\w{64}$/.test(value)) return false;
  const expires = Number(value.split(".")[0]);
  return expires > now && expires <= now + lifetime &&
    timingSafeEqual(Buffer.from(value), Buffer.from(recoveryProof(session, secret, expires)));
}
