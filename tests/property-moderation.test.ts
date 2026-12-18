import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MAX_REVIEW_NOTES_LENGTH } from "@/lib/admin/constants";
import {
  getAdminSidebarBadges,
  sanitizeAdminReturnPath,
} from "@/lib/admin/format";
import { resolveSelectedVerificationId } from "@/lib/admin/validation";
import {
  executePropertyLifecycleModeration,
  type PropertyModerationDbClientLike,
} from "@/lib/admin/property-moderation-service";

const ADMIN_ID = "0d4af47e-3813-4798-ad0d-2ba543f56ee4";
const OWNER_ID = "564be0c9-3810-4329-baf3-eb34ed8270b1";
const SEEKER_ID = "f461547b-c0a1-4378-9315-efe50ba884bb";
const PROP_ID = "0896284d-1ca8-44cc-aa4d-39b53e3ca4a1";
const VR_ID = "77777777-7777-4777-8777-777777777777";

describe("Admin verification history selection", () => {
  it("only selects a requested verification record that belongs to the property", () => {
    const recordIds = [
      "77777777-7777-4777-8777-777777777777",
      "88888888-8888-4888-8888-888888888888",
    ];
    assert.equal(resolveSelectedVerificationId(recordIds), recordIds[0]);
    assert.equal(
      resolveSelectedVerificationId(recordIds, recordIds[1]),
      recordIds[1]
    );
    assert.equal(
      resolveSelectedVerificationId(
        recordIds,
        "99999999-9999-4999-8999-999999999999"
      ),
      null
    );
  });
});

function createModerationStub(initial: {
  property: {
    id: string;
    status: string;
    is_verified: boolean;
    is_available: boolean;
    archived_at: string | null;
    updated_at: string;
  } | null;
  verificationRecord: {
    id: string;
    decision: string;
    checklist: Record<string, string>;
  } | null;
}) {
  let propState = initial.property ? { ...initial.property } : null;
  let vrState = initial.verificationRecord
    ? { ...initial.verificationRecord }
    : null;
  const rpcCalls: {
    fn: string;
    args: {
      p_verification_id: string;
      p_property_id: string;
      p_decision: string;
      p_review_notes: string;
      p_checklist: unknown;
    };
  }[] = [];

  const client = {
    from(table: string) {
      if (table === "properties") {
        let eqId = "";
        let updatePayload: Record<string, unknown> | null = null;
        return {
          select() {
            return {
              eq(_col: string, val: string) {
                eqId = val;
                return {
                  async maybeSingle() {
                    if (!propState || propState.id !== eqId) {
                      return { data: null, error: null };
                    }
                    return { data: { ...propState }, error: null };
                  },
                };
              },
            };
          },
          update(payload: Record<string, unknown>) {
            updatePayload = payload;
            return {
              async eq(_col: string, val: string) {
                if (!propState || propState.id !== val || !updatePayload) {
                  return { error: { code: "P0002", message: "not found" } };
                }
                propState = {
                  ...propState,
                  ...updatePayload,
                  updated_at: "2026-12-08T06:40:00.000Z",
                };
                return { error: null };
              },
            };
          },
        };
      }

      if (table === "verification_records") {
        let eqProp = "";
        return {
          select() {
            return {
              eq(_col: string, val: string) {
                eqProp = val;
                return {
                  order() {
                    return {
                      order() {
                        return {
                          limit() {
                            return {
                              async maybeSingle() {
                                if (!propState || eqProp !== propState.id || !vrState) {
                                  return { data: null, error: null };
                                }
                                return { data: { ...vrState }, error: null };
                              },
                            };
                          },
                        };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    },
    async rpc(
      fn: string,
      args: {
        p_verification_id: string;
        p_property_id: string;
        p_decision: string;
        p_review_notes: string;
        p_checklist: unknown;
      }
    ) {
      rpcCalls.push({ fn, args });
      if (!args.p_property_id || !args.p_verification_id) {
        return {
          error: {
            code: "22023",
            message: "Both verification record ID and property ID are required.",
          },
        };
      }
      if (vrState && vrState.id === args.p_verification_id) {
        vrState = { ...vrState, decision: args.p_decision };
      }
      if (propState && propState.id === args.p_property_id && args.p_decision === "suspended") {
        propState = {
          ...propState,
          status: "suspended",
          is_verified: false,
          is_available: false,
          updated_at: "2026-12-08T06:40:00.000Z",
        };
      }
      return { error: null };
    },
  } as unknown as PropertyModerationDbClientLike;

  return {
    client,
    rpcCalls,
    getProperty: () => propState,
    getVerificationRecord: () => vrState,
  };
}

describe("Admin Property Suspension & Moderation", () => {
  const admin = { id: ADMIN_ID, role: "admin", isActive: true };

  it("blocks unauthenticated, inactive, and non-admin callers", async () => {
    const stub = createModerationStub({
      property: {
        id: PROP_ID,
        status: "approved",
        is_verified: true,
        is_available: true,
        archived_at: null,
        updated_at: "2026-12-08T06:00:00.000Z",
      },
      verificationRecord: null,
    });

    for (const caller of [
      null,
      { id: SEEKER_ID, role: "seeker", isActive: true },
      { id: OWNER_ID, role: "owner", isActive: true },
      { id: ADMIN_ID, role: "admin", isActive: false },
    ]) {
      const res = await executePropertyLifecycleModeration({
        input: {
          propertyId: PROP_ID,
          operation: "suspend",
          reason: "Safety policy violation verified.",
        },
        admin: caller,
        supabase: stub.client,
      });
      assert.equal(res.ok, false);
      if (!res.ok) {
        assert.ok(
          res.error.code === "AUTH_REQUIRED" || res.error.code === "FORBIDDEN"
        );
      }
    }
  });

  it("validates property ID, operation, and suspension reason bounds", async () => {
    const stub = createModerationStub({ property: null, verificationRecord: null });

    const badId = await executePropertyLifecycleModeration({
      input: { propertyId: "invalid-id", operation: "suspend", reason: "Valid reason." },
      admin,
      supabase: stub.client,
    });
    assert.equal(badId.ok, false);
    if (!badId.ok) assert.equal(badId.error.code, "INVALID_INPUT");

    const shortReason = await executePropertyLifecycleModeration({
      input: { propertyId: PROP_ID, operation: "suspend", reason: "no" },
      admin,
      supabase: stub.client,
    });
    assert.equal(shortReason.ok, false);
    if (!shortReason.ok) {
      assert.equal(shortReason.error.code, "INVALID_INPUT");
      assert.ok(shortReason.error.fieldErrors?.reason);
    }

    const longReason = await executePropertyLifecycleModeration({
      input: {
        propertyId: PROP_ID,
        operation: "suspend",
        reason: "x".repeat(MAX_REVIEW_NOTES_LENGTH + 1),
      },
      admin,
      supabase: stub.client,
    });
    assert.equal(longReason.ok, false);
    if (!longReason.ok) assert.equal(longReason.error.code, "INVALID_INPUT");
  });

  it("passes p_property_id to review_property_verification and suspends atomically", async () => {
    const stub = createModerationStub({
      property: {
        id: PROP_ID,
        status: "approved",
        is_verified: true,
        is_available: true,
        archived_at: null,
        updated_at: "2026-12-08T06:00:00.000Z",
      },
      verificationRecord: {
        id: VR_ID,
        decision: "approved",
        checklist: {
          property_identity: "passed",
          owner_identity: "passed",
          address: "passed",
          photos: "passed",
          safety_review: "passed",
        },
      },
    });

    const res = await executePropertyLifecycleModeration({
      input: {
        propertyId: PROP_ID,
        operation: "suspend",
        reason: "  Misleading rent details reported by tenants. ",
      },
      admin,
      supabase: stub.client,
    });

    assert.equal(res.ok, true);
    assert.equal(stub.rpcCalls.length, 1);
    assert.equal(stub.rpcCalls[0].fn, "review_property_verification");
    assert.equal(stub.rpcCalls[0].args.p_verification_id, VR_ID);
    assert.equal(stub.rpcCalls[0].args.p_property_id, PROP_ID);
    assert.equal(stub.rpcCalls[0].args.p_decision, "suspended");
    assert.equal(
      stub.rpcCalls[0].args.p_review_notes,
      "Misleading rent details reported by tenants."
    );

    if (res.ok) {
      assert.equal(res.data.status, "suspended");
      assert.equal(res.data.isVerified, false);
      assert.equal(res.data.isAvailable, false);
    }
    assert.equal(stub.getVerificationRecord()?.decision, "suspended");

    const duplicateSuspend = await executePropertyLifecycleModeration({
      input: {
        propertyId: PROP_ID,
        operation: "suspend",
        reason: "Duplicate suspension attempt.",
      },
      admin,
      supabase: stub.client,
    });
    assert.equal(duplicateSuspend.ok, false);
    if (!duplicateSuspend.ok) {
      assert.equal(duplicateSuspend.error.code, "INVALID_TRANSITION");
    }
  });

  it("suspends via direct property update fallback while preserving rejected history", async () => {
    const stub = createModerationStub({
      property: {
        id: PROP_ID,
        status: "rejected",
        is_verified: false,
        is_available: true,
        archived_at: null,
        updated_at: "2026-12-08T06:00:00.000Z",
      },
      verificationRecord: {
        id: VR_ID,
        decision: "rejected",
        checklist: { property_identity: "failed" },
      },
    });

    const res = await executePropertyLifecycleModeration({
      input: {
        propertyId: PROP_ID,
        operation: "suspend",
        reason: "Repeated spam resubmissions.",
      },
      admin,
      supabase: stub.client,
    });

    assert.equal(res.ok, true);
    assert.equal(stub.rpcCalls.length, 0);
    if (res.ok) {
      assert.equal(res.data.status, "suspended");
      assert.equal(res.data.isVerified, false);
      assert.equal(res.data.isAvailable, false);
    }
    assert.equal(stub.getVerificationRecord()?.decision, "rejected");
  });

  it("computes consistent Admin sidebar badges including under_review reports", () => {
    const badges = getAdminSidebarBadges({
      pendingVerificationCount: 4,
      reports: { openCount: 3, underReviewCount: 2 },
    });
    assert.deepEqual(badges, {
      pendingVerifications: 4,
      openReports: 5,
    });
  });

  it("sanitizes internal Admin return paths while rejecting unsafe inputs", () => {
    const reportsFallback = "/admin/reports";
    const queueFallback = "/admin/properties?tab=queue";

    // Accepted internal /admin and nested /admin/... paths
    assert.equal(sanitizeAdminReturnPath("/admin", reportsFallback), "/admin");
    assert.equal(sanitizeAdminReturnPath("/admin/", reportsFallback), "/admin/");
    assert.equal(
      sanitizeAdminReturnPath("/admin?section=reports", reportsFallback),
      "/admin?section=reports"
    );
    assert.equal(
      sanitizeAdminReturnPath("/admin/reports", reportsFallback),
      "/admin/reports"
    );
    assert.equal(
      sanitizeAdminReturnPath(
        "/admin/properties?tab=queue&page=2",
        queueFallback
      ),
      "/admin/properties?tab=queue&page=2"
    );
    assert.equal(
      sanitizeAdminReturnPath(
        "/admin/reports/11111111-1111-4111-8111-111111111111?returnTo=%2Fadmin",
        reportsFallback
      ),
      "/admin/reports/11111111-1111-4111-8111-111111111111?returnTo=%2Fadmin"
    );

    // Rejected external, protocol-relative, traversal, non-admin, and malformed paths
    for (const unsafe of [
      undefined,
      "",
      "   ",
      "https://evil.example/admin",
      "http://localhost:3000/admin",
      "//example.com/admin",
      "//example.com",
      "/\\example.com",
      "/admin\\@example.com",
      "/admin-evil",
      "/administrator",
      "/dashboard",
      "/admin/../dashboard",
      "/admin/reports/../../owner",
      "javascript:alert(1)",
      "/admin\nLocation: https://evil.example",
    ]) {
      assert.equal(
        sanitizeAdminReturnPath(unsafe, reportsFallback),
        reportsFallback
      );
      assert.equal(
        sanitizeAdminReturnPath(unsafe, queueFallback),
        queueFallback
      );
    }
  });
});
