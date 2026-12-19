import { isSupabaseSessionCookieName } from "./redirects";
import { recoveryCookie } from "./recovery-proof";

export async function finishLogout(
  names: string[],
  remove: (name: string) => void,
  revoke: (signal: AbortSignal) => Promise<boolean>,
  deadline = 5000,
) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      new Promise<false>((resolve) => {
        timer = setTimeout(() => {
          controller.abort();
          resolve(false);
        }, deadline);
      }),
      revoke(controller.signal),
    ]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    for (const name of names) {
      if (isSupabaseSessionCookieName(name) || name === recoveryCookie) remove(name);
    }
  }
}
