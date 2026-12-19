import { test } from "node:test";
import assert from "node:assert/strict";
import { finishLogout } from "@/lib/auth/logout";

for (const mode of ["success", "denied", "offline", "stall"]) {
  test("local logout cleanup on " + mode, async () => {
    const remove: string[] = [];
    const expected = ["sb-local-auth-token.0", "sb-local-auth-token.1", "hh-recovery"];
    let aborted = false;
    const result = await finishLogout(
      [...expected, "theme", "sb-local-auth-token-code-verifier"],
      (name) => remove.push(name),
      async (signal) => {
        if (mode === "offline") throw new Error("offline");
        if (mode === "stall") return new Promise<boolean>(() => {
          signal.addEventListener("abort", () => { aborted = true; });
        });
        return mode === "success";
      },
      10,
    );
    assert.equal(result, mode === "success");
    assert.equal(aborted, mode === "stall");
    assert.deepEqual(remove, expected);
  });
}
