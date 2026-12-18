import type { SeekerEditableProfileData } from "@/lib/seeker/data";
import type { SeekerUserType } from "@/lib/seeker/profile";

export interface SeekerProfileDraftSnapshot {
  fullName: string;
  displayName: string;
  phone: string;
  userType: SeekerUserType;
  cityId: string;
  collegeId: string;
  organizationName: string;
}

export function createSeekerProfileDraftSnapshot(
  profile: SeekerEditableProfileData,
  cityId: string,
  collegeId: string
): SeekerProfileDraftSnapshot {
  return {
    fullName: profile.fullName,
    displayName: profile.displayName,
    phone: profile.phone ?? "",
    userType: profile.userType,
    cityId,
    collegeId,
    organizationName: profile.organizationName ?? "",
  };
}

export function isSeekerProfileDraftDirty(
  draft: SeekerProfileDraftSnapshot,
  saved: SeekerProfileDraftSnapshot
): boolean {
  return (
    draft.fullName !== saved.fullName ||
    draft.displayName !== saved.displayName ||
    draft.phone !== saved.phone ||
    draft.userType !== saved.userType ||
    draft.cityId !== saved.cityId ||
    draft.collegeId !== saved.collegeId ||
    draft.organizationName !== saved.organizationName
  );
}

export function restoreSeekerProfileDraft(
  saved: SeekerProfileDraftSnapshot
): SeekerProfileDraftSnapshot {
  return { ...saved };
}
