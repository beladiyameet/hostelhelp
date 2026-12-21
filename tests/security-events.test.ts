import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  catalog, operationId, rejected, retention, retentionDays, terminalRequest,
  validateObservation, type Metadata, type Observation,
} from "@/lib/security/events";

test("SQL classification and exact metadata domains match the application", () => {
  const sql = readFileSync("supabase/migrations/20261221130000_secure_files_retention.sql", "utf8");
  assert.deepEqual(JSON.parse(sql.split("$catalog$")[1]), catalog);
  assert.equal(Object.keys(catalog).length, 52);
  assert.ok(Object.values(catalog).every(s => Object.keys(s.meta).length <= 5));
});

test("anonymous failures, verified subjects and untrusted observations", () => {
  const id = operationId();
  assert.ok(validateObservation("auth.login_failed","FAILURE",null,null,{}));
  assert.ok(!validateObservation("auth.login_failed","FAILURE",id,null,{}));
  assert.ok(validateObservation("auth.login_succeeded","SUCCESS",id,id,{}));
  assert.ok(!validateObservation("auth.login_succeeded","SUCCESS",id,operationId(),{}));
  assert.ok(!validateObservation("auth.login_succeeded","SUCCESS","bad","bad",{}));
  assert.ok(!validateObservation("auth.login_succeeded","UNKNOWN",id,id,{}));
  for (const name of ["unknown","constructor","admin.user_suspended"]) {
    assert.ok(!validateObservation(name as Observation,"SUCCESS",id,id,{}));
  }
});

test("reject raw credentials, nested values, unknown fields and oversized objects", () => {
  for (const value of [[], {operation:["login"]}, {operation:{token:"test"}},
    {operation:"test@example.invalid"},{operation:"a".repeat(1025)}, {operation:"login",reason_code:"raw"},
    {operation:"login",password:"test"}, {operation:"login",headers:"test"}]) {
    assert.ok(!validateObservation("auth.operation_unconfirmed","UNKNOWN",null,null,value as Metadata));
  }
  assert.ok(validateObservation("auth.operation_unconfirmed","UNKNOWN",null,null,{operation:"login"}));
  assert.ok(!rejected({ status: 503 }));
  assert.ok(!rejected({ status: 408 }));
  assert.ok(rejected({ status: 400 }));
});

test("retention boundaries are independent of operational history", () => {
  assert.deepEqual([retention("auth.login_succeeded"),retention("auth.login_failed"),
    retention("access.role_denied"),retention("property.archived"),retentionDays.critical],[90,90,180,365,365]);
});

test("internal renders and prefetches are excluded", () => {
  assert.ok(terminalRequest(new Headers()));
  for (const h of ["rsc","next-router-prefetch","next-router-segment-prefetch","purpose","sec-purpose"]) {
    assert.ok(!terminalRequest(new Headers({ [h]: "prefetch" })));
  }
});

// Use the real server adapter with a synthetic fetch boundary. No network or provider writes.
test("bounded adapter, correlation, provider ambiguity and sanitized failure", async () => {
  const previous = { ...process.env };
  const fetchBefore = global.fetch;
  const warn = console.warn;
  const diagnostics: unknown[] = [];
  const events: Record<string, string>[] = [];
  try {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:1";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "synthetic";
    global.fetch = async (_, init) => {
      assert.ok(init?.signal);
      events.push(JSON.parse(String(init.body)));
      return new Response(null, {status:204});
    };
    const { record, observeAuth, observeSync } = await import("@/lib/security/record");
    const actor = operationId(), target = operationId(), op = operationId();
    await observeSync(actor,target,"unban",async () => ({error:null}),op);
    await record("admin.operation_failed",actor,{operation:"reinstate"},target,"FAILURE",op);
    assert.equal(events[0].p_operation,events[1].p_operation);
    assert.notEqual(events[0].p_id,events[1].p_id);
    await observeAuth("login",async () => ({error:{status:400}}));
    await observeAuth("login",async () => ({error:{status:503}}));
    assert.equal(events[2].p_actor,null);
    assert.notEqual(events[2].p_operation,events[3].p_operation);
    assert.equal(events[3].p_result,"UNKNOWN");
    for (const flow of ["registration","reset","password"] as const) {
      await observeAuth(flow,async () => ({error:null}),flow==="password"?actor:null);
    }
    assert.deepEqual(events.slice(4).map(e=>e.p_kind),["auth.registration_requested","auth.password_reset_requested","auth.password_changed"]);
    await record("auth.logout_succeeded",null,{provider_result:"unknown"});
    assert.equal(events[7].p_result,"SUCCESS");
    const failure = { error: { status: 403 } };
    assert.equal(await observeSync(actor,target,"ban",async () => failure,operationId()),failure);
    assert.equal(events.at(-1)?.p_result,"FAILURE");
    await assert.rejects(observeSync(actor,target,"unban",async () => { throw new Error("timeout"); },operationId()));
    assert.equal(events.at(-1)?.p_result,"UNKNOWN");
    await observeAuth("verification",async () => ({error:{status:400}}));
    assert.equal(events.at(-1)?.p_kind,"auth.operation_failed");
    console.warn = (...details) => { diagnostics.push(details); };
    global.fetch = async () => new Response("synthetic sensitive failure",{status:400});
    const result = await observeAuth("reset", async () => ({error:null}));
    assert.equal(result.error,null);
    let aborted = false;
    global.fetch = async (_,init) => new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener("abort", () => {
        aborted = true;
        reject(new Error("synthetic timeout"));
      }, {once:true});
    });
    const watchdog = setTimeout(() => assert.fail("unbounded audit transport"),3000);
    try {
      await record("auth.login_succeeded",actor);
      assert.ok(aborted);
    } finally {
      clearTimeout(watchdog);
    }
    assert.deepEqual(diagnostics,Array(2).fill(["[security] observation unavailable"]));
  } finally {
    global.fetch = fetchBefore;
    console.warn = warn;
    process.env = previous;
  }
});
