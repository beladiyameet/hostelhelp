import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { executeToggleFavourite } from "@/lib/favourites/service";
import {
  mapFavouriteMutationError,
  sanitizeFavouriteRedirectPath,
  validateFavouritePropertyId,
} from "@/lib/favourites/validation";

const SEEKER_ID = "11111111-1111-4111-8111-111111111111";
const OWNER_ID = "22222222-2222-4222-8222-222222222222";
const PROPERTY_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("Module B: Seeker Favourites", () => {
  it("validates UUID property IDs and sanitizes guest redirect paths", () => {
    assert.deepEqual(
      validateFavouritePropertyId("  AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA "),
      { valid: true, propertyId: PROPERTY_ID }
    );
    assert.equal(validateFavouritePropertyId("bad-id").valid, false);

    assert.equal(sanitizeFavouriteRedirectPath("/search?city=surat"), "/search?city=surat");
    assert.equal(sanitizeFavouriteRedirectPath("//evil.com"), null);
    assert.equal(sanitizeFavouriteRedirectPath("https://evil.com"), null);
    assert.equal(sanitizeFavouriteRedirectPath("/\\bad"), null);
  });

  it("blocks guests and non-seeker roles (owner/admin) from saving favourites", async () => {
    let dbTouched = false;

    const guestRes = await executeToggleFavourite({
      actor: null,
      propertyId: PROPERTY_ID,
      findExistingFavourite: async () => {
        dbTouched = true;
        return { exists: false, error: null };
      },
      insertFavourite: async () => {
        dbTouched = true;
        return { error: null };
      },
      deleteFavourite: async () => {
        dbTouched = true;
        return { error: null };
      },
    });
    assert.equal(guestRes.status, "error");
    assert.equal(dbTouched, false);

    for (const role of ["owner", "admin"] as const) {
      const nonSeekerRes = await executeToggleFavourite({
        actor: { id: OWNER_ID, role },
        propertyId: PROPERTY_ID,
        findExistingFavourite: async () => {
          dbTouched = true;
          return { exists: false, error: null };
        },
        insertFavourite: async () => {
          dbTouched = true;
          return { error: null };
        },
        deleteFavourite: async () => {
          dbTouched = true;
          return { error: null };
        },
      });
      assert.equal(nonSeekerRes.status, "error");
      assert.match(nonSeekerRes.message ?? "", /stay seeker accounts/i);
      assert.equal(dbTouched, false);
    }
  });

  it("adds, idempotently handles 23505 duplicates, toggles off, and removes unavailable stays", async () => {
    let inserted = false;
    let deleted = false;

    const addRes = await executeToggleFavourite({
      actor: { id: SEEKER_ID, role: "seeker" },
      propertyId: PROPERTY_ID,
      findExistingFavourite: async () => ({ exists: false, error: null }),
      insertFavourite: async () => {
        inserted = true;
        return { error: null };
      },
      deleteFavourite: async () => ({ error: null }),
    });
    assert.equal(inserted, true);
    assert.deepEqual(addRes, {
      status: "added",
      isFavourited: true,
      message: "Saved to your favourites.",
    });

    const dupRes = await executeToggleFavourite({
      actor: { id: SEEKER_ID, role: "seeker" },
      propertyId: PROPERTY_ID,
      intent: "add",
      findExistingFavourite: async () => ({ exists: false, error: null }),
      insertFavourite: async () => ({
        error: { code: "23505", message: "duplicate key value" },
      }),
      deleteFavourite: async () => ({ error: null }),
    });
    assert.deepEqual(dupRes, {
      status: "added",
      isFavourited: true,
      message: "Saved to your favourites.",
    });

    const toggleOffRes = await executeToggleFavourite({
      actor: { id: SEEKER_ID, role: "seeker" },
      propertyId: PROPERTY_ID,
      findExistingFavourite: async () => ({ exists: true, error: null }),
      insertFavourite: async () => ({ error: null }),
      deleteFavourite: async () => {
        deleted = true;
        return { error: null };
      },
    });
    assert.equal(deleted, true);
    assert.deepEqual(toggleOffRes, {
      status: "removed",
      isFavourited: false,
      message: "Removed from your favourites.",
    });

    // Direct removal of an unavailable saved stay bypasses lookup and deletes cleanly
    let checkedExisting = false;
    const directRemove = await executeToggleFavourite({
      actor: { id: SEEKER_ID, role: "seeker" },
      propertyId: PROPERTY_ID,
      intent: "remove",
      findExistingFavourite: async () => {
        checkedExisting = true;
        return { exists: true, error: null };
      },
      insertFavourite: async () => ({ error: null }),
      deleteFavourite: async () => ({ error: null }),
    });
    assert.equal(checkedExisting, false);
    assert.equal(directRemove.status, "removed");
    assert.equal(directRemove.isFavourited, false);
  });

  it("maps RLS refusal (42501) on unavailable or unapproved properties cleanly", async () => {
    const rlsBlocked = await executeToggleFavourite({
      actor: { id: SEEKER_ID, role: "seeker" },
      propertyId: PROPERTY_ID,
      findExistingFavourite: async () => ({ exists: false, error: null }),
      insertFavourite: async () => ({
        error: {
          code: "42501",
          message: "new row violates row-level security policy for table \"favourites\"",
        },
      }),
      deleteFavourite: async () => ({ error: null }),
    });

    assert.equal(rlsBlocked.status, "error");
    assert.match(rlsBlocked.message ?? "", /currently unavailable or cannot be saved/i);
    assert.match(
      mapFavouriteMutationError({ code: "23503", message: "fk" }),
      /could not be found/i
    );
  });
});
