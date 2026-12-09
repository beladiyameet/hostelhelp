import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  emitListingSuspendedNotification,
  emitListingVerificationNotification,
  emitNewInquiryNotification,
  emitNewMessageNotification,
  emitOwnerVerificationGrantedNotification,
  emitReportModerationNotification,
  type NotificationEmitGateway,
  type NotificationInsertPayload,
} from "@/lib/notifications/events";
import {
  executeMarkAllNotificationsRead,
  executeMarkNotificationRead,
} from "@/lib/notifications/read-service";
import {
  normalizeNotificationPagination,
  resolveNotificationHref,
  validateNotificationIdInput,
} from "@/lib/notifications/validation";

const SEEKER_ID = "11111111-1111-4111-8111-111111111111";
const OWNER_ID = "22222222-2222-4222-8222-222222222222";
const ADMIN_ID = "33333333-3333-4333-8333-333333333333";
const PROPERTY_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CONVERSATION_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const REPORT_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const NOTIFICATION_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

function createGatewayStub(overrides?: Partial<NotificationEmitGateway>) {
  const inserted: NotificationInsertPayload[] = [];
  const gateway: NotificationEmitGateway = {
    findPropertyOwner: async () => ({
      ownerId: OWNER_ID,
      title: "Shreeji Scholars Hostel",
    }),
    findConversationParticipants: async () => ({
      seekerId: SEEKER_ID,
      ownerId: OWNER_ID,
      propertyTitle: "Shreeji Scholars Hostel",
    }),
    hasUnreadConversationNotification: async () => false,
    findReportReporter: async () => ({
      reporterId: SEEKER_ID,
    }),
    insertNotification: async (payload) => {
      inserted.push(payload);
      return { errorMessage: null };
    },
    ...overrides,
  };

  return { gateway, inserted };
}

describe("Phase 5C: Notification Validation & Safe Link Resolution", () => {
  it("validates UUID notification IDs and clamps pagination bounds", () => {
    assert.deepEqual(
      validateNotificationIdInput(`  ${NOTIFICATION_ID.toUpperCase()}  `),
      { valid: true, notificationId: NOTIFICATION_ID }
    );
    assert.equal(validateNotificationIdInput("not-a-uuid").valid, false);
    assert.equal(validateNotificationIdInput("").valid, false);

    assert.deepEqual(normalizeNotificationPagination({ page: 0, limit: 200 }), {
      page: 1,
      limit: 50,
      from: 0,
      to: 49,
    });
    assert.deepEqual(normalizeNotificationPagination({ page: 2, limit: 10 }), {
      page: 2,
      limit: 10,
      from: 10,
      to: 19,
    });
  });

  it("derives strictly role-safe destinations and never emits /admin routes for Seekers or Owners", () => {
    assert.equal(
      resolveNotificationHref({
        viewerRole: "owner",
        type: "inquiry_received",
        entityType: "conversation",
        entityId: CONVERSATION_ID,
      }),
      `/owner/inquiries/${CONVERSATION_ID}`
    );

    assert.equal(
      resolveNotificationHref({
        viewerRole: "seeker",
        type: "inquiry_received",
        entityType: "conversation",
        entityId: CONVERSATION_ID,
      }),
      null
    );

    assert.equal(
      resolveNotificationHref({
        viewerRole: "seeker",
        type: "message_received",
        entityType: "conversation",
        entityId: CONVERSATION_ID,
      }),
      `/dashboard/inquiries/${CONVERSATION_ID}`
    );

    assert.equal(
      resolveNotificationHref({
        viewerRole: "owner",
        type: "listing_approved",
        entityType: "property",
        entityId: PROPERTY_ID,
      }),
      `/owner/properties/${PROPERTY_ID}`
    );

    // Report notifications must never resolve to /admin/reports/... for Seekers
    const reportHref = resolveNotificationHref({
      viewerRole: "seeker",
      type: "report_update",
      entityType: "report",
      entityId: REPORT_ID,
    });
    assert.equal(reportHref, null);

    // Unavailable entities must omit clickable links
    assert.equal(
      resolveNotificationHref({
        viewerRole: "owner",
        type: "listing_suspended",
        entityType: "property",
        entityId: PROPERTY_ID,
        isEntityAccessible: false,
      }),
      null
    );

    // Admins do not use Seeker/Owner feed links in Phase 5C
    assert.equal(
      resolveNotificationHref({
        viewerRole: "admin",
        type: "report_update",
        entityType: "report",
        entityId: REPORT_ID,
      }),
      null
    );
  });
});

describe("Phase 5C: Notification Read Actions & Authorization", () => {
  it("blocks unauthenticated callers and admin role from Seeker/Owner mark-read mutations", async () => {
    let touched = false;

    const guestRes = await executeMarkNotificationRead({
      actor: null,
      notificationId: NOTIFICATION_ID,
      findNotification: async () => {
        touched = true;
        return { row: null, error: null };
      },
      markRead: async () => {
        touched = true;
        return { error: null };
      },
    });
    assert.equal(guestRes.ok, false);
    assert.equal(touched, false);

    const adminRes = await executeMarkAllNotificationsRead({
      actor: { id: ADMIN_ID, role: "admin" },
      markAllUnreadRead: async () => {
        touched = true;
        return { updatedCount: 0, error: null };
      },
    });
    assert.equal(adminRes.ok, false);
    assert.equal(touched, false);
  });

  it("scopes single mark-read to authenticated user, sets consistent read_at, and handles already-read rows", async () => {
    let scopedUserId = "";
    let updatedReadAt = "";
    const fixedIso = "2026-12-08T11:00:00.000Z";

    const okRes = await executeMarkNotificationRead({
      actor: { id: SEEKER_ID, role: "seeker" },
      notificationId: NOTIFICATION_ID,
      nowIso: fixedIso,
      findNotification: async (userId) => {
        scopedUserId = userId;
        return {
          row: { id: NOTIFICATION_ID, is_read: false, read_at: null },
          error: null,
        };
      },
      markRead: async (userId, _id, readAt) => {
        assert.equal(userId, SEEKER_ID);
        updatedReadAt = readAt;
        return { error: null };
      },
    });

    assert.equal(scopedUserId, SEEKER_ID);
    assert.equal(updatedReadAt, fixedIso);
    assert.equal(okRes.ok, true);
    assert.equal(okRes.data?.readAt, fixedIso);

    // Foreign or missing row returns not found without updating
    let wroteForeign = false;
    const missingRes = await executeMarkNotificationRead({
      actor: { id: OWNER_ID, role: "owner" },
      notificationId: NOTIFICATION_ID,
      findNotification: async () => ({ row: null, error: null }),
      markRead: async () => {
        wroteForeign = true;
        return { error: null };
      },
    });
    assert.equal(missingRes.ok, false);
    assert.equal(wroteForeign, false);

    // Already-read row succeeds idempotently without redundant update
    let rewroteRead = false;
    const alreadyRead = await executeMarkNotificationRead({
      actor: { id: SEEKER_ID, role: "seeker" },
      notificationId: NOTIFICATION_ID,
      findNotification: async () => ({
        row: {
          id: NOTIFICATION_ID,
          is_read: true,
          read_at: "2026-12-08T10:00:00.000Z",
        },
        error: null,
      }),
      markRead: async () => {
        rewroteRead = true;
        return { error: null };
      },
    });
    assert.equal(alreadyRead.ok, true);
    assert.equal(rewroteRead, false);
  });

  it("scopes mark-all-read to authenticated user unread notifications", async () => {
    let targetUserId = "";
    const res = await executeMarkAllNotificationsRead({
      actor: { id: OWNER_ID, role: "owner" },
      nowIso: "2026-12-08T11:30:00.000Z",
      markAllUnreadRead: async (userId) => {
        targetUserId = userId;
        return { updatedCount: 4, error: null };
      },
    });

    assert.equal(targetUserId, OWNER_ID);
    assert.equal(res.ok, true);
    assert.equal(res.data?.markedCount, 4);
  });
});

describe("Phase 5C: Event Emitters & Safety Guarantees", () => {
  it("emits inquiry_received only when a genuinely new inquiry is created", async () => {
    const reusedStub = createGatewayStub();
    const reusedOutcome = await emitNewInquiryNotification(
      {
        propertyId: PROPERTY_ID,
        seekerId: SEEKER_ID,
        conversationId: CONVERSATION_ID,
        created: false,
        reusedExisting: true,
      },
      reusedStub.gateway
    );
    assert.equal(reusedOutcome.emitted, false);
    assert.equal(reusedStub.inserted.length, 0);

    const newStub = createGatewayStub();
    const newOutcome = await emitNewInquiryNotification(
      {
        propertyId: PROPERTY_ID,
        seekerId: SEEKER_ID,
        conversationId: CONVERSATION_ID,
        created: true,
        reusedExisting: false,
      },
      newStub.gateway
    );
    assert.equal(newOutcome.emitted, true);
    assert.equal(newStub.inserted.length, 1);
    assert.equal(newStub.inserted[0].user_id, OWNER_ID);
    assert.equal(newStub.inserted[0].type, "inquiry_received");
    assert.equal(newStub.inserted[0].entity_type, "conversation");
    assert.equal(newStub.inserted[0].entity_id, CONVERSATION_ID);
  });

  it("targets only the counterparty for message_received and applies best-effort unread coalescing", async () => {
    const ownerSenderStub = createGatewayStub();
    const toSeeker = await emitNewMessageNotification(
      { conversationId: CONVERSATION_ID, senderId: OWNER_ID },
      ownerSenderStub.gateway
    );
    assert.equal(toSeeker.emitted, true);
    assert.equal(ownerSenderStub.inserted[0].user_id, SEEKER_ID);
    assert.notEqual(ownerSenderStub.inserted[0].user_id, OWNER_ID);
    assert.equal(ownerSenderStub.inserted[0].type, "message_received");

    // Non-participant sender is rejected cleanly
    const outsiderStub = createGatewayStub();
    const outsiderRes = await emitNewMessageNotification(
      { conversationId: CONVERSATION_ID, senderId: ADMIN_ID },
      outsiderStub.gateway
    );
    assert.equal(outsiderRes.emitted, false);
    assert.equal(outsiderStub.inserted.length, 0);

    // Existing unread message notification for the same conversation is coalesced
    const coalescedStub = createGatewayStub({
      hasUnreadConversationNotification: async () => true,
    });
    const coalescedRes = await emitNewMessageNotification(
      { conversationId: CONVERSATION_ID, senderId: SEEKER_ID },
      coalescedStub.gateway
    );
    assert.equal(coalescedRes.emitted, false);
    assert.equal(coalescedRes.reason, "coalesced_existing_unread");
    assert.equal(coalescedStub.inserted.length, 0);
  });

  it("maps verification approval/rejection and suspension to owner notifications without internal notes", async () => {
    const stub = createGatewayStub();

    await emitListingVerificationNotification(
      { propertyId: PROPERTY_ID, decision: "approved" },
      stub.gateway
    );
    await emitListingVerificationNotification(
      { propertyId: PROPERTY_ID, decision: "changes_requested" },
      stub.gateway
    );
    await emitListingSuspendedNotification(
      { propertyId: PROPERTY_ID, operation: "pause_availability" },
      stub.gateway
    );
    await emitListingSuspendedNotification(
      { propertyId: PROPERTY_ID, operation: "suspend" },
      stub.gateway
    );

    assert.equal(stub.inserted.length, 3);
    assert.deepEqual(
      stub.inserted.map((n) => n.type),
      ["listing_approved", "listing_rejected", "listing_suspended"]
    );
    for (const item of stub.inserted) {
      assert.equal(item.user_id, OWNER_ID);
      assert.equal(item.entity_type, "property");
      assert.equal(item.entity_id, PROPERTY_ID);
    }
  });

  it("skips report notifications when reporter_id is missing and notifies safely on valid transitions", async () => {
    const missingReporterStub = createGatewayStub({
      findReportReporter: async () => ({ reporterId: null }),
    });
    const skipped = await emitReportModerationNotification(
      { reportId: REPORT_ID, status: "resolved" },
      missingReporterStub.gateway
    );
    assert.equal(skipped.emitted, false);
    assert.equal(skipped.reason, "missing_reporter");
    assert.equal(missingReporterStub.inserted.length, 0);

    const validStub = createGatewayStub();
    const sent = await emitReportModerationNotification(
      { reportId: REPORT_ID, status: "under_review" },
      validStub.gateway
    );
    assert.equal(sent.emitted, true);
    assert.equal(validStub.inserted[0].user_id, SEEKER_ID);
    assert.equal(validStub.inserted[0].type, "report_update");
    assert.equal(validStub.inserted[0].entity_type, "report");
    assert.equal(validStub.inserted[0].entity_id, REPORT_ID);
  });

  it("emits system notification only when owner verification is granted and handles secondary failures gracefully", async () => {
    const revokedStub = createGatewayStub();
    const revoked = await emitOwnerVerificationGrantedNotification(
      { ownerId: OWNER_ID, isVerifiedOwner: false },
      revokedStub.gateway
    );
    assert.equal(revoked.emitted, false);
    assert.equal(revokedStub.inserted.length, 0);

    const grantedStub = createGatewayStub();
    const granted = await emitOwnerVerificationGrantedNotification(
      { ownerId: OWNER_ID, isVerifiedOwner: true },
      grantedStub.gateway
    );
    assert.equal(granted.emitted, true);
    assert.equal(grantedStub.inserted[0].type, "system");
    assert.equal(grantedStub.inserted[0].user_id, OWNER_ID);

    // Secondary DB failure returns emit_error cleanly without throwing
    const failingStub = createGatewayStub({
      insertNotification: async () => ({
        errorMessage: "transient database failure",
      }),
    });
    const failedOutcome = await emitOwnerVerificationGrantedNotification(
      { ownerId: OWNER_ID, isVerifiedOwner: true },
      failingStub.gateway
    );
    assert.equal(failedOutcome.emitted, false);
    assert.equal(failedOutcome.reason, "emit_error");
  });
});
