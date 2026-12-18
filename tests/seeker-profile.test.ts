import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  executeUpdateSeekerProfile,
  normalizeSeekerPhone,
  validateSeekerProfileInput,
} from "@/lib/seeker/profile";
import { calculateProfileCompletion } from "@/lib/seeker/profile-completion";
import {
  createSeekerProfileDraftSnapshot,
  isSeekerProfileDraftDirty,
  restoreSeekerProfileDraft,
} from "@/lib/seeker/profile-state";

const SEEKER_ID = "11111111-1111-4111-8111-111111111111";
const OWNER_ID = "22222222-2222-4222-8222-222222222222";
const AHMEDABAD_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SURAT_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const NIRMA_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const SVNIT_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

const CATALOGS = {
  cities: [
    { id: AHMEDABAD_ID, name: "Ahmedabad" },
    { id: SURAT_ID, name: "Surat" },
  ],
  colleges: [
    { id: NIRMA_ID, cityId: AHMEDABAD_ID, name: "Nirma University" },
    { id: SVNIT_ID, cityId: SURAT_ID, name: "SVNIT Surat" },
  ],
};

describe("Module C: Seeker Profile Editing", () => {
  it("normalizes and validates seeker fields, clearing optional blanks to null", () => {
    assert.equal(normalizeSeekerPhone(" +91 98765-43210 "), "+919876543210");
    assert.equal(normalizeSeekerPhone("   "), null);

    const validStudent = validateSeekerProfileInput(
      {
        fullName: "  Meet Patel  ",
        displayName: "  Meet P. ",
        phone: "+91 98765 43210",
        userType: "student",
        cityId: AHMEDABAD_ID,
        collegeId: NIRMA_ID,
        organizationName: " Nirma Institute of Technology ",
      },
      CATALOGS
    );
    assert.equal(validStudent.valid, true);
    if (validStudent.valid) {
      assert.deepEqual(validStudent.data, {
        fullName: "Meet Patel",
        displayName: "Meet P.",
        phone: "+919876543210",
        userType: "student",
        cityId: AHMEDABAD_ID,
        collegeId: NIRMA_ID,
        organizationName: "Nirma Institute of Technology",
      });

      describe("Seeker Profile Completion", () => {
        it("normalizes complete and partially complete profiles", () => {
          const complete = calculateProfileCompletion({
            fullName: "Jatin Patel",
            displayName: "Jatin",
            email: "jatin@example.com",
            phone: "+919876543210",
            userType: "student",
            cityId: SURAT_ID,
            collegeId: SVNIT_ID,
            organizationName: "SVNIT",
          });

          describe("Seeker Profile Draft Baseline", () => {
            it("restores the latest saved snapshot and detects draft changes", () => {
              const profile = {
                fullName: "Jatin",
                displayName: "Jatin",
                email: "jatin@example.com",
                phone: null,
                userType: "student" as const,
                cityId: SURAT_ID,
                collegeId: SVNIT_ID,
                organizationName: null,
              };
              const saved = createSeekerProfileDraftSnapshot(profile, SURAT_ID, SVNIT_ID);
              const draft = { ...saved, displayName: "Jatin Patel" };
              assert.equal(isSeekerProfileDraftDirty(draft, saved), true);
              assert.deepEqual(restoreSeekerProfileDraft(saved), saved);

              const latestSaved = {
                ...saved,
                displayName: "Jatin Patel",
                phone: "+919876543210",
              };
              const nextDraft = { ...latestSaved, displayName: "Jatin Kumar" };
              assert.equal(
                isSeekerProfileDraftDirty(nextDraft, latestSaved),
                true
              );
              assert.equal(
                restoreSeekerProfileDraft(latestSaved).displayName,
                "Jatin Patel"
              );
            });
          });
          assert.equal(complete.score, 100);
          assert.equal(complete.missingField, null);

          const partial = calculateProfileCompletion({
            fullName: "Jatin Patel",
            displayName: "Jatin",
            email: "jatin@example.com",
            phone: null,
            userType: "student",
            cityId: null,
            collegeId: null,
            organizationName: null,
          });
          assert.ok(partial.score > 0 && partial.score < 100);
          assert.equal(partial.missingField, "phone");
        });

        it("excludes student-only college requirements for working professionals", () => {
          const result = calculateProfileCompletion({
            fullName: "Jatin Patel",
            displayName: "Jatin",
            email: "jatin@example.com",
            phone: "+919876543210",
            userType: "working_professional",
            cityId: SURAT_ID,
            collegeId: null,
            organizationName: "Tech Park",
          });
          assert.equal(result.score, 100);
          assert.equal(result.missingField, null);
        });
      });
    }

    const clearedOptionals = validateSeekerProfileInput(
      {
        fullName: "Riya Shah",
        displayName: "Riya",
        phone: "",
        userType: "working_professional",
        cityId: "",
        collegeId: "",
        organizationName: "   ",
      },
      CATALOGS
    );
    assert.equal(clearedOptionals.valid, true);
    if (clearedOptionals.valid) {
      assert.equal(clearedOptionals.data.phone, null);
      assert.equal(clearedOptionals.data.cityId, null);
      assert.equal(clearedOptionals.data.collegeId, null);
      assert.equal(clearedOptionals.data.organizationName, null);
    }
  });

  it("rejects invalid names, phones, user types, and mismatched or inactive city/college pairs", () => {
    const shortName = validateSeekerProfileInput(
      {
        fullName: "A",
        displayName: "AB",
        phone: "",
        userType: "student",
        cityId: "",
        collegeId: "",
        organizationName: "",
      },
      CATALOGS
    );
    assert.equal(shortName.valid, false);

    const badPhone = validateSeekerProfileInput(
      {
        fullName: "Aarav Desai",
        displayName: "Aarav",
        phone: "12345abc",
        userType: "student",
        cityId: "",
        collegeId: "",
        organizationName: "",
      },
      CATALOGS
    );
    assert.equal(badPhone.valid, false);
    if (!badPhone.valid) {
      assert.match(badPhone.message, /10 to 15 digits/i);
    }

    const collegeWithoutCity = validateSeekerProfileInput(
      {
        fullName: "Aarav Desai",
        displayName: "Aarav",
        phone: "",
        userType: "student",
        cityId: "",
        collegeId: NIRMA_ID,
        organizationName: "",
      },
      CATALOGS
    );
    assert.equal(collegeWithoutCity.valid, false);
    if (!collegeWithoutCity.valid) {
      assert.match(collegeWithoutCity.message, /select a city/i);
    }

    const mismatchedCollege = validateSeekerProfileInput(
      {
        fullName: "Aarav Desai",
        displayName: "Aarav",
        phone: "",
        userType: "student",
        cityId: AHMEDABAD_ID,
        collegeId: SVNIT_ID,
        organizationName: "",
      },
      CATALOGS
    );
    assert.equal(mismatchedCollege.valid, false);
    if (!mismatchedCollege.valid) {
      assert.match(mismatchedCollege.message, /does not belong/i);
    }

    const inactiveCity = validateSeekerProfileInput(
      {
        fullName: "Aarav Desai",
        displayName: "Aarav",
        phone: "",
        userType: "student",
        cityId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
        collegeId: "",
        organizationName: "",
      },
      CATALOGS
    );
    assert.equal(inactiveCity.valid, false);
  });

  it("blocks non-seekers and writes only allowed columns to profiles and public_profiles", async () => {
    let profilePayload: Record<string, unknown> | null = null;
    let publicPayload: Record<string, unknown> | null = null;

    const nonSeeker = await executeUpdateSeekerProfile({
      actor: { id: OWNER_ID, role: "owner" },
      input: {
        fullName: "Owner Name",
        displayName: "Owner Display",
        phone: "+919999999999",
        userType: "student",
        cityId: SURAT_ID,
        collegeId: SVNIT_ID,
        organizationName: "",
      },
      loadCatalogs: async () => CATALOGS,
      updateProfile: async () => ({ error: null }),
      updatePublicProfile: async () => ({ error: null }),
    });
    assert.equal(nonSeeker.status, "error");
    assert.match(nonSeeker.message ?? "", /stay seeker accounts/i);

    const ok = await executeUpdateSeekerProfile({
      actor: { id: SEEKER_ID, role: "seeker" },
      input: {
        fullName: "Kavya Joshi",
        displayName: "Kavya J.",
        phone: "+919825012345",
        userType: "working_professional",
        cityId: SURAT_ID,
        collegeId: "",
        organizationName: "GIFT Tech Studio",
      },
      loadCatalogs: async () => CATALOGS,
      updateProfile: async (_id, payload) => {
        profilePayload = { ...payload };
        return { error: null };
      },
      updatePublicProfile: async (_id, payload) => {
        publicPayload = { ...payload };
        return { error: null };
      },
    });

    assert.equal(ok.status, "success");
    assert.deepEqual(profilePayload, {
      full_name: "Kavya Joshi",
      phone: "+919825012345",
      user_type: "working_professional",
      city_id: SURAT_ID,
      college_id: null,
      organization_name: "GIFT Tech Studio",
    });
    assert.deepEqual(publicPayload, {
      display_name: "Kavya J.",
    });

    // Verify protected columns are never sent in update payloads
    assert.equal("email" in (profilePayload ?? {}), false);
    assert.equal("role" in (profilePayload ?? {}), false);
    assert.equal("is_active" in (profilePayload ?? {}), false);
    assert.equal("is_verified_owner" in (profilePayload ?? {}), false);
    assert.equal("host_display_name" in (publicPayload ?? {}), false);
    assert.equal("user_type" in (publicPayload ?? {}), false);
  });
});
