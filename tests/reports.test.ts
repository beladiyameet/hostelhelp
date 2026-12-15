import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateReportUpdateInput } from "@/lib/admin/validation";
import {
  executeAdminReportModeration,
  type AdminReportsDbClientLike,
} from "@/lib/admin/report-moderation-service";
import {
  REPORT_DETAILS_MAX_LENGTH,
  REPORT_DETAILS_MIN_LENGTH,
} from "@/lib/reports/constants";
import {
  executeSubmitListingReport,
  type ReportsDbClientLike,
} from "@/lib/reports/submission-service";
import {
  mapReportSubmissionDbError,
  validateSubmitReportInput,
} from "@/lib/reports/validation";

const VALID_PROPERTY_ID = "0896284d-1ca8-44cc-aa4d-39b53e3ca4a1";
const DRAFT_PROPERTY_ID = "11111111-1111-4111-8111-111111111111";
const MISSING_PROPERTY_ID = "22222222-2222-4222-8222-222222222222";
const SEEKER_ID = "f461547b-c0a1-4378-9315-efe50ba884bb";
const OWNER_ID = "564be0c9-3810-4329-baf3-eb34ed8270b1";
const ADMIN_ID = "0d4af47e-3813-4798-ad0d-2ba543f56ee4";

interface ReportRecordRow {
  id: string;
  property_id: string;
  reporter_id: string;
  reason: string;
  details: string;
  status: "open" | "under_review" | "resolved" | "dismissed";
  reviewed_by: string | null;
  resolution_notes: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Stateful in-memory Supabase client stub enforcing table lookups,
 * unique open/under_review report constraint, and admin update behavior
 * for isolated unit/workflow verification.
 */
function createMockSupabase(initial?: {
  reports?: ReportRecordRow[];
  extraApprovedPropertyIds?: string[];
  simulateDuplicateRaceOnInsert?: boolean;
  simulateRateLimitOnInsert?: boolean;
}) {
  const properties = new Map([
    [
      VALID_PROPERTY_ID,
      { id: VALID_PROPERTY_ID, status: "approved", archived_at: null },
    ],
    [
      DRAFT_PROPERTY_ID,
      { id: DRAFT_PROPERTY_ID, status: "draft", archived_at: null },
    ],
    ...(initial?.extraApprovedPropertyIds ?? []).map(
      (id): [string, { id: string; status: string; archived_at: null }] => [
        id,
        { id, status: "approved", archived_at: null },
      ]
    ),
  ]);

  const reports = new Map<string, ReportRecordRow>(
    (initial?.reports ?? []).map((r) => [r.id, { ...r }])
  );

  let seq = 1;

  return {
    reports,
    from(table: string) {
      if (table === "properties") {
        let eqId = "";
        return {
          select() {
            return this;
          },
          eq(col: string, val: string) {
            if (col === "id") eqId = val;
            return this;
          },
          async maybeSingle() {
            const prop = properties.get(eqId) ?? null;
            return { data: prop, error: null };
          },
        };
      }

      if (table === "reports") {
        const filters: {
          id?: string;
          property_id?: string;
          reporter_id?: string;
          statuses?: string[];
        } = {};
        let insertPayload: Record<string, unknown> | null = null;
        let updatePayload: Record<string, unknown> | null = null;

        return {
          select() {
            return this;
          },
          eq(col: string, val: string) {
            if (col === "id") filters.id = val;
            if (col === "property_id") filters.property_id = val;
            if (col === "reporter_id") filters.reporter_id = val;
            return this;
          },
          in(col: string, vals: string[]) {
            if (col === "status") filters.statuses = vals;
            return this;
          },
          limit() {
            return this;
          },
          insert(payload: Record<string, unknown>) {
            insertPayload = payload;
            return this;
          },
          update(payload: Record<string, unknown>) {
            updatePayload = payload;
            return this;
          },
          async maybeSingle() {
            if (filters.id) {
              return { data: reports.get(filters.id) ?? null, error: null };
            }
            const match = Array.from(reports.values()).find((r) => {
              if (
                filters.property_id &&
                r.property_id !== filters.property_id
              ) {
                return false;
              }
              if (
                filters.reporter_id &&
                r.reporter_id !== filters.reporter_id
              ) {
                return false;
              }
              if (filters.statuses && !filters.statuses.includes(r.status)) {
                return false;
              }
              return true;
            });
            return { data: match ?? null, error: null };
          },
          async single() {
            if (insertPayload) {
              if (initial?.simulateDuplicateRaceOnInsert) {
                return {
                  data: null,
                  error: {
                    code: "23505",
                    message:
                      'duplicate key value violates unique constraint "uq_reports_open_user_property"',
                  },
                };
              }
              if (initial?.simulateRateLimitOnInsert) {
                return {
                  data: null,
                  error: {
                    code: "P0429",
                    message:
                      "You have reached the limit of 5 new listing reports per hour. Please try again in about 38 minutes.",
                  },
                };
              }
              const newId = `33333333-3333-4333-8333-00000000000${seq++}`;
              const now = "2026-12-08T05:40:00.000Z";
              const row: ReportRecordRow = {
                id: newId,
                property_id: String(insertPayload.property_id),
                reporter_id: String(insertPayload.reporter_id),
                reason: String(insertPayload.reason),
                details: String(insertPayload.details),
                status: "open",
                reviewed_by: null,
                resolution_notes: null,
                created_at: now,
                updated_at: now,
              };
              reports.set(newId, row);
              return { data: row, error: null };
            }

            if (updatePayload && filters.id) {
              const existing = reports.get(filters.id);
              if (!existing) {
                return { data: null, error: { code: "P0002", message: "not found" } };
              }
              const updated: ReportRecordRow = {
                ...existing,
                status: updatePayload.status as ReportRecordRow["status"],
                resolution_notes:
                  (updatePayload.resolution_notes as string | null) ?? null,
                reviewed_by: ADMIN_ID,
                updated_at: "2026-12-08T05:45:00.000Z",
              };
              reports.set(filters.id, updated);
              return { data: updated, error: null };
            }

            return { data: null, error: { code: "SERVER_ERROR", message: "bad op" } };
          },
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    },
  } as unknown as ReportsDbClientLike & AdminReportsDbClientLike & {
    reports: Map<string, ReportRecordRow>;
  };
}

describe("Seeker Report Validation", () => {
  it("accepts a valid report submission and trims fields", () => {
    const res = validateSubmitReportInput({
      propertyId: `  ${VALID_PROPERTY_ID} `,
      reason: "wrong_pricing",
      details: "  Monthly rent listed as 7500 but owner quoted 9500 in person.  ",
    });
    assert.equal(res.valid, true);
    if (res.valid) {
      assert.equal(res.data.propertyId, VALID_PROPERTY_ID);
      assert.equal(res.data.reason, "wrong_pricing");
      assert.equal(
        res.data.details,
        "Monthly rent listed as 7500 but owner quoted 9500 in person."
      );
    }
  });

  it("rejects invalid property IDs and unsupported reasons", () => {
    const badId = validateSubmitReportInput({
      propertyId: "not-a-uuid",
      reason: "fake_listing",
      details: "Valid length description for listing.",
    });
    assert.equal(badId.valid, false);
    if (!badId.valid) {
      assert.ok(badId.fieldErrors.propertyId);
    }

    const badReason = validateSubmitReportInput({
      propertyId: VALID_PROPERTY_ID,
      reason: "spam_made_up",
      details: "Valid length description for listing.",
    });
    assert.equal(badReason.valid, false);
    if (!badReason.valid) {
      assert.ok(badReason.fieldErrors.reason);
    }
  });

  it("rejects empty, too-short, and over-limit descriptions", () => {
    const tooShort = validateSubmitReportInput({
      propertyId: VALID_PROPERTY_ID,
      reason: "other",
      details: "short",
    });
    assert.equal(tooShort.valid, false);
    if (!tooShort.valid) {
      assert.match(
        tooShort.fieldErrors.details ?? "",
        new RegExp(String(REPORT_DETAILS_MIN_LENGTH))
      );
    }

    const empty = validateSubmitReportInput({
      propertyId: VALID_PROPERTY_ID,
      reason: "other",
      details: "         ",
    });
    assert.equal(empty.valid, false);

    const tooLong = validateSubmitReportInput({
      propertyId: VALID_PROPERTY_ID,
      reason: "other",
      details: "a".repeat(REPORT_DETAILS_MAX_LENGTH + 1),
    });
    assert.equal(tooLong.valid, false);
  });

  it("maps duplicate and permission DB error codes accurately", () => {
    assert.equal(
      mapReportSubmissionDbError({ code: "23505" }).code,
      "CONFLICT"
    );
    assert.equal(
      mapReportSubmissionDbError({ code: "42501" }).code,
      "FORBIDDEN"
    );
    assert.equal(
      mapReportSubmissionDbError({ code: "23503" }).code,
      "NOT_FOUND"
    );

    const rateLimited = mapReportSubmissionDbError({
      code: "P0429",
      message:
        "You have reached the limit of 5 new listing reports per hour. Please try again in about 42 minutes.",
    });
    assert.equal(rateLimited.code, "RATE_LIMITED");
    assert.match(rateLimited.message, /about 42 minutes/i);

    const rateLimitedFallback = mapReportSubmissionDbError({
      code: "P0429",
      message: "listing_report_rate_limit",
    });
    assert.equal(rateLimitedFallback.code, "RATE_LIMITED");
    assert.match(rateLimitedFallback.message, /limit of 5 new listing reports per hour/i);
  });
});

describe("Seeker Report Submission Workflow", () => {
  it("blocks unauthenticated, suspended, Owner, and Admin callers", async () => {
    const sb = createMockSupabase();
    const validInput = {
      propertyId: VALID_PROPERTY_ID,
      reason: "fake_listing",
      details: "Photos do not match the Vesu street address.",
    };

    const anon = await executeSubmitListingReport({
      input: validInput,
      user: null,
      supabase: sb,
    });
    assert.equal(anon.ok, false);
    if (!anon.ok) assert.equal(anon.error.code, "AUTH_REQUIRED");

    const suspended = await executeSubmitListingReport({
      input: validInput,
      user: { id: SEEKER_ID, role: "seeker", isActive: false },
      supabase: sb,
    });
    assert.equal(suspended.ok, false);
    if (!suspended.ok) assert.equal(suspended.error.code, "FORBIDDEN");

    const owner = await executeSubmitListingReport({
      input: validInput,
      user: { id: OWNER_ID, role: "owner", isActive: true },
      supabase: sb,
    });
    assert.equal(owner.ok, false);
    if (!owner.ok) assert.equal(owner.error.code, "FORBIDDEN");

    const admin = await executeSubmitListingReport({
      input: validInput,
      user: { id: ADMIN_ID, role: "admin", isActive: true },
      supabase: sb,
    });
    assert.equal(admin.ok, false);
    if (!admin.ok) assert.equal(admin.error.code, "FORBIDDEN");
  });

  it("rejects nonexistent or draft property IDs cleanly", async () => {
    const sb = createMockSupabase();
    const seeker = { id: SEEKER_ID, role: "seeker", isActive: true };

    const missing = await executeSubmitListingReport({
      input: {
        propertyId: MISSING_PROPERTY_ID,
        reason: "other",
        details: "Listing could not be visited at stated address.",
      },
      user: seeker,
      supabase: sb,
    });
    assert.equal(missing.ok, false);
    if (!missing.ok) assert.equal(missing.error.code, "NOT_FOUND");

    const draft = await executeSubmitListingReport({
      input: {
        propertyId: DRAFT_PROPERTY_ID,
        reason: "other",
        details: "Listing is still a draft and shouldn't be reported.",
      },
      user: seeker,
      supabase: sb,
    });
    assert.equal(draft.ok, false);
    if (!draft.ok) assert.equal(draft.error.code, "NOT_FOUND");
  });

  it("creates an open report for a valid Seeker submission and blocks duplicates", async () => {
    const sb = createMockSupabase();
    const seeker = { id: SEEKER_ID, role: "seeker", isActive: true };

    const first = await executeSubmitListingReport({
      input: {
        propertyId: VALID_PROPERTY_ID,
        reason: "wrong_pricing",
        details: "Deposit requested on visit exceeded listed ₹7,500 deposit.",
      },
      user: seeker,
      supabase: sb,
    });
    assert.equal(first.ok, true);
    if (first.ok) {
      assert.equal(first.data.status, "open");
      assert.equal(first.data.reason, "wrong_pricing");
      assert.equal(first.data.propertyId, VALID_PROPERTY_ID);
    }

    const duplicate = await executeSubmitListingReport({
      input: {
        propertyId: VALID_PROPERTY_ID,
        reason: "already_occupied",
        details: "Attempting a second active report on the same listing.",
      },
      user: seeker,
      supabase: sb,
    });
    assert.equal(duplicate.ok, false);
    if (!duplicate.ok) assert.equal(duplicate.error.code, "CONFLICT");
  });

  it("handles concurrent unique-index race violation gracefully", async () => {
    const sb = createMockSupabase({ simulateDuplicateRaceOnInsert: true });
    const res = await executeSubmitListingReport({
      input: {
        propertyId: VALID_PROPERTY_ID,
        reason: "safety_concern",
        details: "Fire exit door in corridor was locked during inspection.",
      },
      user: { id: SEEKER_ID, role: "seeker", isActive: true },
      supabase: sb,
    });
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.error.code, "CONFLICT");
  });

  it("maps database P0429 rate-limit denial on the 6th report to a clear retry message", async () => {
    const sb = createMockSupabase({ simulateRateLimitOnInsert: true });
    const res = await executeSubmitListingReport({
      input: {
        propertyId: VALID_PROPERTY_ID,
        reason: "fake_listing",
        details: "Sixth listing report attempt inside the rolling 1-hour window.",
      },
      user: { id: SEEKER_ID, role: "seeker", isActive: true },
      supabase: sb,
    });
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.error.code, "RATE_LIMITED");
      assert.match(
        res.error.message,
        /5 new listing reports per hour.*about 38 minutes/i
      );
    }
  });
});

describe("Admin Report Moderation Rules & Authorization", () => {
  const OPEN_REPORT_ID = "44444444-4444-4444-8444-444444444441";
  const REVIEW_REPORT_ID = "44444444-4444-4444-8444-444444444442";
  const RESOLVED_REPORT_ID = "44444444-4444-4444-8444-444444444443";
  const DISMISSED_REPORT_ID = "44444444-4444-4444-8444-444444444444";

  it("enforces required moderation notes on resolved and dismissed outcomes", () => {
    const underReviewNoNotes = validateReportUpdateInput({
      reportId: OPEN_REPORT_ID,
      status: "under_review",
      resolutionNotes: "",
    });
    assert.equal(underReviewNoNotes.valid, true);

    const resolvedEmptyNotes = validateReportUpdateInput({
      reportId: OPEN_REPORT_ID,
      status: "resolved",
      resolutionNotes: "   ",
    });
    assert.equal(resolvedEmptyNotes.valid, false);
    if (!resolvedEmptyNotes.valid) {
      assert.ok(resolvedEmptyNotes.fieldErrors.resolutionNotes);
    }

    const dismissedShortNotes = validateReportUpdateInput({
      reportId: OPEN_REPORT_ID,
      status: "dismissed",
      resolutionNotes: "no",
    });
    assert.equal(dismissedShortNotes.valid, false);
    if (!dismissedShortNotes.valid) {
      assert.ok(dismissedShortNotes.fieldErrors.resolutionNotes);
    }

    const revertToOpen = validateReportUpdateInput({
      reportId: REVIEW_REPORT_ID,
      status: "open",
      resolutionNotes: "Trying to reopen",
    });
    assert.equal(revertToOpen.valid, false);
    if (!revertToOpen.valid) {
      assert.ok(revertToOpen.fieldErrors.status);
    }
  });

  it("enforces Admin-only authorization for report moderation", async () => {
    const sb = createMockSupabase({
      reports: [
        {
          id: OPEN_REPORT_ID,
          property_id: VALID_PROPERTY_ID,
          reporter_id: SEEKER_ID,
          reason: "wrong_pricing",
          details: "Rent differs",
          status: "open",
          reviewed_by: null,
          resolution_notes: null,
          created_at: "2026-12-08T05:00:00.000Z",
          updated_at: "2026-12-08T05:00:00.000Z",
        },
      ],
    });

    for (const caller of [
      null,
      { id: SEEKER_ID, role: "seeker", isActive: true },
      { id: OWNER_ID, role: "owner", isActive: true },
      { id: ADMIN_ID, role: "admin", isActive: false },
    ]) {
      const res = await executeAdminReportModeration({
        input: {
          reportId: OPEN_REPORT_ID,
          status: "under_review",
          resolutionNotes: "Investigating listing",
        },
        admin: caller,
        supabase: sb,
      });
      assert.equal(res.ok, false);
      if (!res.ok) {
        assert.ok(
          res.error.code === "AUTH_REQUIRED" || res.error.code === "FORBIDDEN"
        );
      }
    }
  });

  it("supports valid transitions and blocks duplicate and terminal status changes", async () => {
    const sb = createMockSupabase({
      reports: [
        {
          id: OPEN_REPORT_ID,
          property_id: VALID_PROPERTY_ID,
          reporter_id: SEEKER_ID,
          reason: "wrong_pricing",
          details: "Rent differs",
          status: "open",
          reviewed_by: null,
          resolution_notes: null,
          created_at: "2026-12-08T05:00:00.000Z",
          updated_at: "2026-12-08T05:00:00.000Z",
        },
        {
          id: REVIEW_REPORT_ID,
          property_id: VALID_PROPERTY_ID,
          reporter_id: SEEKER_ID,
          reason: "safety_concern",
          details: "Stairwell light out",
          status: "under_review",
          reviewed_by: ADMIN_ID,
          resolution_notes: "Checking",
          created_at: "2026-12-08T05:00:00.000Z",
          updated_at: "2026-12-08T05:05:00.000Z",
        },
        {
          id: RESOLVED_REPORT_ID,
          property_id: VALID_PROPERTY_ID,
          reporter_id: SEEKER_ID,
          reason: "other",
          details: "Resolved issue",
          status: "resolved",
          reviewed_by: ADMIN_ID,
          resolution_notes: "Owner updated deposit info",
          created_at: "2026-12-08T05:00:00.000Z",
          updated_at: "2026-12-08T05:10:00.000Z",
        },
        {
          id: DISMISSED_REPORT_ID,
          property_id: VALID_PROPERTY_ID,
          reporter_id: SEEKER_ID,
          reason: "fake_listing",
          details: "Verified authentic",
          status: "dismissed",
          reviewed_by: ADMIN_ID,
          resolution_notes: "Verified against documents",
          created_at: "2026-12-08T05:00:00.000Z",
          updated_at: "2026-12-08T05:10:00.000Z",
        },
      ],
    });
    const admin = { id: ADMIN_ID, role: "admin", isActive: true };

    // Valid: open -> under_review -> resolved
    const toReview = await executeAdminReportModeration({
      input: { reportId: OPEN_REPORT_ID, status: "under_review" },
      admin,
      supabase: sb,
    });
    assert.equal(toReview.ok, true);
    if (toReview.ok) assert.equal(toReview.data.status, "under_review");

    // Duplicate same-status: under_review -> under_review blocked
    const sameStatus = await executeAdminReportModeration({
      input: { reportId: OPEN_REPORT_ID, status: "under_review" },
      admin,
      supabase: sb,
    });
    assert.equal(sameStatus.ok, false);
    if (!sameStatus.ok) assert.equal(sameStatus.error.code, "INVALID_TRANSITION");

    // Valid: under_review -> resolved with notes
    const toResolved = await executeAdminReportModeration({
      input: {
        reportId: OPEN_REPORT_ID,
        status: "resolved",
        resolutionNotes: "Verified corrected pricing with host.",
      },
      admin,
      supabase: sb,
    });
    assert.equal(toResolved.ok, true);
    if (toResolved.ok) assert.equal(toResolved.data.status, "resolved");

    // Valid: under_review -> dismissed with notes
    const toDismissed = await executeAdminReportModeration({
      input: {
        reportId: REVIEW_REPORT_ID,
        status: "dismissed",
        resolutionNotes: "Inspection confirmed stairwell lights are working.",
      },
      admin,
      supabase: sb,
    });
    assert.equal(toDismissed.ok, true);
    if (toDismissed.ok) assert.equal(toDismissed.data.status, "dismissed");

    // Terminal protection on resolved & dismissed
    const mutateResolved = await executeAdminReportModeration({
      input: {
        reportId: RESOLVED_REPORT_ID,
        status: "dismissed",
        resolutionNotes: "Attempting overwrite after resolution",
      },
      admin,
      supabase: sb,
    });
    assert.equal(mutateResolved.ok, false);
    if (!mutateResolved.ok) {
      assert.equal(mutateResolved.error.code, "INVALID_TRANSITION");
    }

    const mutateDismissed = await executeAdminReportModeration({
      input: {
        reportId: DISMISSED_REPORT_ID,
        status: "resolved",
        resolutionNotes: "Attempting overwrite after dismissal",
      },
      admin,
      supabase: sb,
    });
    assert.equal(mutateDismissed.ok, false);
    if (!mutateDismissed.ok) {
      assert.equal(mutateDismissed.error.code, "INVALID_TRANSITION");
    }
  });
});
