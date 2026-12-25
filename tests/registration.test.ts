import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateRegistrationInput } from "@/lib/auth/registration";
import { validateRequiredPhoneNumber } from "@/lib/seeker/profile";
import { meetsLoginPasswordMinimum } from "@/lib/auth/password-policy";

describe("Registration Validation & Mandatory Phone Number", () => {
  it("requires valid phone numbers for both Stay Seeker and Property Owner roles", () => {
    const missingSeeker = validateRegistrationInput({
      fullName: "Aarav Patel",
      email: "aarav@example.com",
      phone: "",
      password: "registration test phrase",
      confirmPassword: "registration test phrase",
      role: "seeker",
      userType: "student",
    });
    assert.equal(missingSeeker.valid, false);
    if (!missingSeeker.valid) {
      assert.match(missingSeeker.message, /valid phone number/i);
    }

    const missingOwner = validateRegistrationInput({
      fullName: "Ramesh Desai",
      email: "owner@example.com",
      phone: "   ",
      password: "registration test phrase",
      confirmPassword: "registration test phrase",
      role: "owner",
      hostDisplayName: "Desai Residency",
    });
    assert.equal(missingOwner.valid, false);
    if (!missingOwner.valid) {
      assert.match(missingOwner.message, /valid phone number/i);
    }
  });

  it("rejects malformed phone numbers matching chk_profiles_phone rules", () => {
    for (const invalid of ["12345", "abc9876543", "+1234567890123456", "++919876543210"]) {
      const phoneCheck = validateRequiredPhoneNumber(invalid);
      assert.equal(phoneCheck.valid, false);

      const seekerRes = validateRegistrationInput({
        fullName: "Neha Shah",
        email: "neha@example.com",
        phone: invalid,
        password: "registration test phrase",
        confirmPassword: "registration test phrase",
        role: "seeker",
        userType: "working_professional",
      });
      assert.equal(seekerRes.valid, false);
    }
  });

  it("normalizes and accepts valid formatted phone numbers for both Seeker and Owner registration", () => {
    const seekerOk = validateRegistrationInput({
      fullName: "  Neha Shah ",
      email: "  Neha@Example.COM ",
      phone: " +91 98765-43210 ",
      password: "registration test phrase",
      confirmPassword: "registration test phrase",
      role: "seeker",
      userType: "working_professional",
    });
    assert.equal(seekerOk.valid, true);
    if (seekerOk.valid) {
      assert.equal(seekerOk.data.role, "seeker");
      assert.equal(seekerOk.data.userType, "working_professional");
      assert.equal(seekerOk.data.phone, "+919876543210");
      assert.equal(seekerOk.data.email, "neha@example.com");
      assert.equal(seekerOk.data.hostDisplayName, null);
    }

    const ownerOk = validateRegistrationInput({
      fullName: "Ramesh Desai",
      email: "owner@example.com",
      phone: "(98250) 12345",
      password: "registration test phrase",
      confirmPassword: "registration test phrase",
      role: "owner",
      hostDisplayName: "",
    });
    assert.equal(ownerOk.valid, true);
    if (ownerOk.valid) {
      assert.equal(ownerOk.data.role, "owner");
      assert.equal(ownerOk.data.userType, null);
      assert.equal(ownerOk.data.phone, "9825012345");
      assert.equal(ownerOk.data.hostDisplayName, null);
    }
  });

  it("enforces the new password boundaries for both public roles", () => {
    const cases = [
      { password: "a".repeat(14), valid: false, message: /at least 15 characters/ },
      { password: "a".repeat(15), valid: true },
      { password: "😀".repeat(14), valid: false, message: /at least 15 characters/ },
      { password: "a".repeat(72), valid: true },
      { password: "a".repeat(73), valid: false, message: /72 UTF-8 bytes/ },
      { password: "😀".repeat(18), valid: true },
      { password: "😀".repeat(18) + "a", valid: false, message: /72 UTF-8 bytes/ },
      { password: "  valid test phrase  ", valid: true },
    ];

    for (const role of ["seeker", "owner"]) {
      for (const { password, valid, message } of cases) {
        const result = validateRegistrationInput({
          fullName: "Test User",
          email: "user@example.com",
          phone: "919876543210",
          password,
          confirmPassword: password,
          role,
        });
        assert.equal(result.valid, valid);
        if (result.valid) assert.equal(result.data.password, password);
        else if (message) assert.match(result.message, message);
      }
    }
  });

  it("preserves the existing login password gate", () => {
    assert.equal(meetsLoginPasswordMinimum(""), false);
    assert.equal(meetsLoginPasswordMinimum("a".repeat(5)), false);
    assert.equal(meetsLoginPasswordMinimum("a".repeat(6)), true);
    assert.equal(meetsLoginPasswordMinimum("a".repeat(14)), true);
    assert.equal(meetsLoginPasswordMinimum("a".repeat(73)), true);
  });

  it("still blocks invalid roles such as admin even when phone is valid", () => {
    const res = validateRegistrationInput({
      fullName: "Test Admin",
      email: "admin@example.com",
      phone: "+919876543210",
      password: "registration test phrase",
      confirmPassword: "registration test phrase",
      role: "admin",
    });
    assert.equal(res.valid, false);
  });
});
