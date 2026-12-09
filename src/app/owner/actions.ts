"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  GENDER_POLICY_OPTIONS,
  isValidUuid,
  PROPERTY_TYPE_OPTIONS,
  ROOM_TYPE_OPTIONS,
  slugifyTitle,
  type DbGenderPolicy,
  type DbPropertyType,
  type DbRoomType,
} from "@/lib/owner/validation";
import { sendPropertySubmittedEmails } from "@/lib/email/events";

export interface OwnerActionState {
  status: "idle" | "error" | "success";
  message?: string;
}

const VALID_PROPERTY_TYPES = new Set<string>(
  PROPERTY_TYPE_OPTIONS.map((o) => o.value)
);
const VALID_GENDER_POLICIES = new Set<string>(
  GENDER_POLICY_OPTIONS.map((o) => o.value)
);
const VALID_ROOM_TYPES = new Set<string>(ROOM_TYPE_OPTIONS.map((o) => o.value));

function mapDbError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("frozen while a pending verification")) {
    return "This property is frozen while pending admin verification.";
  }
  if (lower.includes("host_display_name is required")) {
    return "Please set your Host Brand Name in your owner profile before submitting.";
  }
  if (lower.includes("at least one property image is required")) {
    return "Upload at least 1 property image before submitting for verification.";
  }
  if (lower.includes("at least one available room option is required")) {
    return "Add at least 1 available room option with beds > 0 before submitting.";
  }
  if (lower.includes("uq_properties_slug")) {
    return "That listing slug is already in use. Please adjust your title and try again.";
  }
  if (lower.includes("referenced by inquiries")) {
    return "Cannot delete a room option referenced by inquiries; archive it instead.";
  }
  if (lower.includes("retain at least one active room option")) {
    return "Pending and approved listings must keep at least one active room option.";
  }
  if (lower.includes("retain at least one image")) {
    return "Pending and approved listings must keep at least one image.";
  }
  return message;
}

function revalidateOwnerPaths(propertyId?: string) {
  revalidatePath("/owner");
  revalidatePath("/owner/properties");
  if (propertyId) {
    revalidatePath(`/owner/properties/${propertyId}`);
  }
}

async function getOwnedPropertyRecord(
  propertyId: string,
  ownerId: string
): Promise<{
  id: string;
  status: string;
  archived_at: string | null;
  hasPendingVerification: boolean;
} | null> {
  if (!isValidUuid(propertyId)) return null;
  const supabase = await createClient();

  const { data: prop } = await supabase
    .from("properties")
    .select("id, status, archived_at")
    .eq("id", propertyId)
    .eq("owner_id", ownerId)
    .maybeSingle();

  if (!prop) return null;

  const { count } = await supabase
    .from("verification_records")
    .select("id", { count: "exact", head: true })
    .eq("property_id", propertyId)
    .eq("decision", "pending");

  return {
    id: prop.id,
    status: prop.status,
    archived_at: prop.archived_at,
    hasPendingVerification: (count ?? 0) > 0,
  };
}

/**
 * Updates the authenticated owner's public host_display_name in public_profiles.
 */
export async function updateHostDisplayNameAction(
  _prevState: OwnerActionState,
  formData: FormData
): Promise<OwnerActionState> {
  const user = await requireRole(["owner"], "/owner");
  const hostDisplayName = String(
    formData.get("hostDisplayName") ?? ""
  ).trim();

  if (hostDisplayName.length < 2 || hostDisplayName.length > 80) {
    return {
      status: "error",
      message: "Host Brand Name must be between 2 and 80 characters.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("public_profiles")
    .update({ host_display_name: hostDisplayName })
    .eq("id", user.id);

  if (error) {
    return { status: "error", message: mapDbError(error.message) };
  }

  revalidateOwnerPaths();
  return {
    status: "success",
    message: "Host Brand Name updated.",
  };
}

/**
 * Creates a new property strictly as a draft owned by the authenticated owner.
 */
export async function createPropertyDraftAction(
  _prevState: OwnerActionState,
  formData: FormData
): Promise<OwnerActionState> {
  const user = await requireRole(["owner"], "/owner/properties/new");

  const title = String(formData.get("title") ?? "").trim();
  const propertyType = String(formData.get("propertyType") ?? "").trim();
  const genderPolicy = String(formData.get("genderPolicy") ?? "").trim();
  const cityId = String(formData.get("cityId") ?? "").trim();
  const nearbyCollegeIdRaw = String(
    formData.get("nearbyCollegeId") ?? ""
  ).trim();
  const locality = String(formData.get("locality") ?? "").trim();
  const addressLine = String(formData.get("addressLine") ?? "").trim();
  const postalCodeRaw = String(formData.get("postalCode") ?? "").trim();
  const nearbyLandmarkRaw = String(
    formData.get("nearbyLandmark") ?? ""
  ).trim();
  const description = String(formData.get("description") ?? "").trim();

  if (title.length < 5) {
    return {
      status: "error",
      message: "Property title must be at least 5 characters.",
    };
  }
  if (!VALID_PROPERTY_TYPES.has(propertyType)) {
    return { status: "error", message: "Please select a valid property type." };
  }
  if (!VALID_GENDER_POLICIES.has(genderPolicy)) {
    return { status: "error", message: "Please select a valid gender policy." };
  }
  if (!isValidUuid(cityId)) {
    return { status: "error", message: "Please select a supported city." };
  }
  if (nearbyCollegeIdRaw && !isValidUuid(nearbyCollegeIdRaw)) {
    return { status: "error", message: "Invalid college selection." };
  }
  if (locality.length < 2) {
    return {
      status: "error",
      message: "Locality / area must be at least 2 characters.",
    };
  }
  if (addressLine.length < 5) {
    return {
      status: "error",
      message: "Street address must be at least 5 characters.",
    };
  }
  if (postalCodeRaw && !/^[0-9]{6}$/.test(postalCodeRaw)) {
    return {
      status: "error",
      message: "Postal code must be a valid 6-digit PIN code.",
    };
  }
  if (description.length < 20) {
    return {
      status: "error",
      message: "Description must be at least 20 characters.",
    };
  }

  const supabase = await createClient();

  if (nearbyCollegeIdRaw) {
    const { data: college } = await supabase
      .from("colleges")
      .select("id")
      .eq("id", nearbyCollegeIdRaw)
      .eq("city_id", cityId)
      .eq("is_active", true)
      .maybeSingle();

    if (!college) {
      return {
        status: "error",
        message: "Selected college does not belong to the chosen city.",
      };
    }
  }

  const { data: inserted, error } = await supabase
    .from("properties")
    .insert({
      owner_id: user.id,
      city_id: cityId,
      nearby_college_id: nearbyCollegeIdRaw || null,
      title,
      slug: slugifyTitle(title),
      description,
      property_type: propertyType as DbPropertyType,
      gender_policy: genderPolicy as DbGenderPolicy,
      locality,
      address_line: addressLine,
      postal_code: postalCodeRaw || null,
      nearby_landmark: nearbyLandmarkRaw || null,
      is_available: false,
      status: "draft",
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return {
      status: "error",
      message: mapDbError(error?.message ?? "Could not create draft property."),
    };
  }

  revalidateOwnerPaths(inserted.id);
  redirect(`/owner/properties/${inserted.id}?created=1`);
}

/**
 * Updates allowed fields on an owned property respecting draft/rejected/approved rules.
 */
export async function updatePropertyDetailsAction(
  _prevState: OwnerActionState,
  formData: FormData
): Promise<OwnerActionState> {
  const user = await requireRole(["owner"]);
  const propertyId = String(formData.get("propertyId") ?? "").trim();
  const owned = await getOwnedPropertyRecord(propertyId, user.id);

  if (!owned) {
    return {
      status: "error",
      message: "Property not found or not owned by your account.",
    };
  }
  if (owned.archived_at !== null) {
    return {
      status: "error",
      message: "Restore this archived property before editing details.",
    };
  }
  if (owned.status === "suspended") {
    return {
      status: "error",
      message: "Suspended properties cannot be modified by owners.",
    };
  }
  if (owned.hasPendingVerification || owned.status === "pending") {
    return {
      status: "error",
      message: "Property details are frozen while pending admin verification.",
    };
  }

  const supabase = await createClient();

  if (owned.status === "approved") {
    const isAvailable = formData.get("isAvailable") === "true";
    const { error } = await supabase
      .from("properties")
      .update({ is_available: isAvailable })
      .eq("id", propertyId)
      .eq("owner_id", user.id);

    if (error) {
      return { status: "error", message: mapDbError(error.message) };
    }
    revalidateOwnerPaths(propertyId);
    return {
      status: "success",
      message: `Listing marked as ${isAvailable ? "Accepting Inquiries" : "Temporarily Unavailable"}.`,
    };
  }

  const title = String(formData.get("title") ?? "").trim();
  const propertyType = String(formData.get("propertyType") ?? "").trim();
  const genderPolicy = String(formData.get("genderPolicy") ?? "").trim();
  const cityId = String(formData.get("cityId") ?? "").trim();
  const nearbyCollegeIdRaw = String(
    formData.get("nearbyCollegeId") ?? ""
  ).trim();
  const locality = String(formData.get("locality") ?? "").trim();
  const addressLine = String(formData.get("addressLine") ?? "").trim();
  const postalCodeRaw = String(formData.get("postalCode") ?? "").trim();
  const nearbyLandmarkRaw = String(
    formData.get("nearbyLandmark") ?? ""
  ).trim();
  const description = String(formData.get("description") ?? "").trim();

  if (title.length < 5) {
    return {
      status: "error",
      message: "Property title must be at least 5 characters.",
    };
  }
  if (!VALID_PROPERTY_TYPES.has(propertyType)) {
    return { status: "error", message: "Please select a valid property type." };
  }
  if (!VALID_GENDER_POLICIES.has(genderPolicy)) {
    return { status: "error", message: "Please select a valid gender policy." };
  }
  if (!isValidUuid(cityId)) {
    return { status: "error", message: "Please select a valid city." };
  }
  if (nearbyCollegeIdRaw && !isValidUuid(nearbyCollegeIdRaw)) {
    return { status: "error", message: "Invalid college selection." };
  }
  if (locality.length < 2 || addressLine.length < 5) {
    return {
      status: "error",
      message: "Locality and street address are required.",
    };
  }
  if (postalCodeRaw && !/^[0-9]{6}$/.test(postalCodeRaw)) {
    return {
      status: "error",
      message: "Postal code must be a 6-digit PIN code.",
    };
  }
  if (description.length < 20) {
    return {
      status: "error",
      message: "Description must be at least 20 characters.",
    };
  }

  if (nearbyCollegeIdRaw) {
    const { data: college } = await supabase
      .from("colleges")
      .select("id")
      .eq("id", nearbyCollegeIdRaw)
      .eq("city_id", cityId)
      .eq("is_active", true)
      .maybeSingle();

    if (!college) {
      return {
        status: "error",
        message: "Selected college does not belong to the chosen city.",
      };
    }
  }

  const { error } = await supabase
    .from("properties")
    .update({
      city_id: cityId,
      nearby_college_id: nearbyCollegeIdRaw || null,
      title,
      description,
      property_type: propertyType as DbPropertyType,
      gender_policy: genderPolicy as DbGenderPolicy,
      locality,
      address_line: addressLine,
      postal_code: postalCodeRaw || null,
      nearby_landmark: nearbyLandmarkRaw || null,
    })
    .eq("id", propertyId)
    .eq("owner_id", user.id);

  if (error) {
    return { status: "error", message: mapDbError(error.message) };
  }

  revalidateOwnerPaths(propertyId);
  return { status: "success", message: "Property details saved." };
}

/**
 * Pulls an approved or rejected property back into draft status so material details,
 * rooms, and photos can be modified and resubmitted for verification.
 */
export async function reopenPropertyAsDraftAction(
  propertyId: string
): Promise<OwnerActionState> {
  const user = await requireRole(["owner"]);
  const owned = await getOwnedPropertyRecord(propertyId, user.id);

  if (!owned) {
    return { status: "error", message: "Property not found." };
  }
  if (owned.status === "suspended" || owned.hasPendingVerification) {
    return {
      status: "error",
      message: "This property cannot be moved to draft right now.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("properties")
    .update({ status: "draft", archived_at: null, is_available: false })
    .eq("id", propertyId)
    .eq("owner_id", user.id);

  if (error) {
    return { status: "error", message: mapDbError(error.message) };
  }

  revalidateOwnerPaths(propertyId);
  return {
    status: "success",
    message:
      "Listing moved to Draft mode. You can now edit details, rooms, and photos before resubmitting.",
  };
}

/**
 * Archives or restores an owned non-suspended property.
 */
export async function togglePropertyArchiveAction(
  propertyId: string,
  archive: boolean
): Promise<OwnerActionState> {
  const user = await requireRole(["owner"]);
  const owned = await getOwnedPropertyRecord(propertyId, user.id);

  if (!owned) {
    return { status: "error", message: "Property not found." };
  }
  if (owned.status === "suspended" || owned.hasPendingVerification) {
    return {
      status: "error",
      message: "Cannot archive or restore while suspended or pending review.",
    };
  }

  const supabase = await createClient();
  const payload = archive
    ? { archived_at: new Date().toISOString(), is_available: false }
    : {
        archived_at: null,
        is_available: false,
        ...(owned.status === "approved" ? { status: "draft" } : {}),
      };

  const { error } = await supabase
    .from("properties")
    .update(payload)
    .eq("id", propertyId)
    .eq("owner_id", user.id);

  if (error) {
    return { status: "error", message: mapDbError(error.message) };
  }

  revalidateOwnerPaths(propertyId);
  return {
    status: "success",
    message: archive
      ? "Property archived and hidden from seekers."
      : "Property restored as Draft.",
  };
}

/**
 * Deletes an unsubmitted draft property that has no verification/inquiry/report history,
 * then removes its Storage files under property-images.
 */
export async function deleteDraftPropertyAction(
  propertyId: string
): Promise<OwnerActionState> {
  const user = await requireRole(["owner"]);
  const owned = await getOwnedPropertyRecord(propertyId, user.id);

  if (!owned) {
    return { status: "error", message: "Property not found." };
  }
  if (owned.status !== "draft") {
    return {
      status: "error",
      message:
        "Only clean draft listings can be deleted; archive submitted properties instead.",
    };
  }

  const supabase = await createClient();
  const { data: imgs } = await supabase
    .from("property_images")
    .select("storage_path")
    .eq("property_id", propertyId);

  const paths = (imgs ?? []).map((i) => i.storage_path).filter(Boolean);

  const { error: delError } = await supabase
    .from("properties")
    .delete()
    .eq("id", propertyId)
    .eq("owner_id", user.id);

  if (delError) {
    return { status: "error", message: mapDbError(delError.message) };
  }

  if (paths.length > 0) {
    await supabase.storage.from("property-images").remove(paths);
  }

  revalidateOwnerPaths();
  redirect("/owner/properties?deleted=1");
}

/**
 * Adds or updates a room option on an owned property respecting pending/approved freezes.
 */
export async function saveRoomOptionAction(
  _prevState: OwnerActionState,
  formData: FormData
): Promise<OwnerActionState> {
  const user = await requireRole(["owner"]);
  const propertyId = String(formData.get("propertyId") ?? "").trim();
  const roomId = String(formData.get("roomId") ?? "").trim();

  const owned = await getOwnedPropertyRecord(propertyId, user.id);
  if (!owned) {
    return { status: "error", message: "Property not found." };
  }
  if (owned.archived_at !== null || owned.status === "suspended") {
    return {
      status: "error",
      message: "Cannot modify rooms on an archived or suspended property.",
    };
  }

  const isUpdate = roomId.length > 0;
  if (isUpdate && !isValidUuid(roomId)) {
    return { status: "error", message: "Invalid room option identifier." };
  }

  const availableBeds = Number.parseInt(
    String(formData.get("availableBeds") ?? ""),
    10
  );
  const isAvailable = formData.get("isAvailable") === "true";
  const sortOrder = Number.parseInt(
    String(formData.get("sortOrder") ?? "0"),
    10
  );

  if (!Number.isInteger(availableBeds) || availableBeds < 0) {
    return {
      status: "error",
      message: "Available beds must be 0 or greater.",
    };
  }
  if (isAvailable && availableBeds === 0) {
    return {
      status: "error",
      message: "Set Available Beds > 0 or turn off Available.",
    };
  }
  if (!Number.isInteger(sortOrder) || sortOrder < 0) {
    return { status: "error", message: "Sort order must be 0 or greater." };
  }

  const supabase = await createClient();

  if (owned.hasPendingVerification || owned.status === "approved") {
    if (!isUpdate) {
      return {
        status: "error",
        message:
          owned.status === "approved"
            ? "Move the listing to Draft before adding new room options."
            : "Cannot add room options while verification is pending.",
      };
    }

    const { data: existingRoom } = await supabase
      .from("room_options")
      .select("id, total_beds")
      .eq("id", roomId)
      .eq("property_id", propertyId)
      .maybeSingle();

    if (!existingRoom) {
      return { status: "error", message: "Room option not found." };
    }
    if (availableBeds > existingRoom.total_beds) {
      return {
        status: "error",
        message: `Available beds (${availableBeds}) cannot exceed total beds (${existingRoom.total_beds}).`,
      };
    }

    const { error } = await supabase
      .from("room_options")
      .update({
        available_beds: availableBeds,
        is_available: isAvailable,
        sort_order: sortOrder,
      })
      .eq("id", roomId)
      .eq("property_id", propertyId);

    if (error) {
      return { status: "error", message: mapDbError(error.message) };
    }

    revalidateOwnerPaths(propertyId);
    return { status: "success", message: "Room availability updated." };
  }

  const label = String(formData.get("label") ?? "").trim();
  const roomType = String(formData.get("roomType") ?? "").trim();
  const sharingCapacity = Number.parseInt(
    String(formData.get("sharingCapacity") ?? ""),
    10
  );
  const monthlyRentInr = Number.parseInt(
    String(formData.get("monthlyRentInr") ?? ""),
    10
  );
  const securityDepositInr = Number.parseInt(
    String(formData.get("securityDepositInr") ?? "0"),
    10
  );
  const totalBeds = Number.parseInt(
    String(formData.get("totalBeds") ?? ""),
    10
  );
  const isAc = formData.get("isAc") === "true";
  const hasAttachedBath = formData.get("hasAttachedBath") === "true";

  if (label.length < 2) {
    return {
      status: "error",
      message: "Room label must be at least 2 characters.",
    };
  }
  if (!VALID_ROOM_TYPES.has(roomType)) {
    return { status: "error", message: "Please select a valid room type." };
  }
  if (
    !Number.isInteger(sharingCapacity) ||
    sharingCapacity < 1 ||
    sharingCapacity > 12
  ) {
    return {
      status: "error",
      message: "Sharing capacity must be between 1 and 12.",
    };
  }
  if (!Number.isInteger(monthlyRentInr) || monthlyRentInr <= 0) {
    return {
      status: "error",
      message: "Monthly rent must be a positive INR amount.",
    };
  }
  if (!Number.isInteger(securityDepositInr) || securityDepositInr < 0) {
    return {
      status: "error",
      message: "Security deposit cannot be negative.",
    };
  }
  if (!Number.isInteger(totalBeds) || totalBeds < 1) {
    return { status: "error", message: "Total beds must be at least 1." };
  }
  if (availableBeds > totalBeds) {
    return {
      status: "error",
      message: "Available beds cannot exceed total beds.",
    };
  }

  if (isUpdate) {
    const { error } = await supabase
      .from("room_options")
      .update({
        label,
        room_type: roomType as DbRoomType,
        sharing_capacity: sharingCapacity,
        is_ac: isAc,
        has_attached_bath: hasAttachedBath,
        monthly_rent_inr: monthlyRentInr,
        security_deposit_inr: securityDepositInr,
        total_beds: totalBeds,
        available_beds: availableBeds,
        is_available: isAvailable,
        sort_order: sortOrder,
      })
      .eq("id", roomId)
      .eq("property_id", propertyId);

    if (error) {
      return { status: "error", message: mapDbError(error.message) };
    }
    revalidateOwnerPaths(propertyId);
    return { status: "success", message: "Room option updated." };
  }

  const { error } = await supabase.from("room_options").insert({
    property_id: propertyId,
    label,
    room_type: roomType as DbRoomType,
    sharing_capacity: sharingCapacity,
    is_ac: isAc,
    has_attached_bath: hasAttachedBath,
    monthly_rent_inr: monthlyRentInr,
    security_deposit_inr: securityDepositInr,
    total_beds: totalBeds,
    available_beds: availableBeds,
    is_available: isAvailable,
    sort_order: sortOrder,
  });

  if (error) {
    return { status: "error", message: mapDbError(error.message) };
  }

  revalidateOwnerPaths(propertyId);
  return { status: "success", message: "Room option added." };
}

/**
 * Deletes a room option when permitted by ownership, verification freeze, and inquiry history.
 */
export async function deleteRoomOptionAction(
  propertyId: string,
  roomId: string
): Promise<OwnerActionState> {
  const user = await requireRole(["owner"]);
  const owned = await getOwnedPropertyRecord(propertyId, user.id);

  if (!owned || !isValidUuid(roomId)) {
    return { status: "error", message: "Room option not found." };
  }
  if (owned.hasPendingVerification) {
    return {
      status: "error",
      message: "Rooms cannot be deleted while pending verification.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("room_options")
    .delete()
    .eq("id", roomId)
    .eq("property_id", propertyId);

  if (error) {
    return { status: "error", message: mapDbError(error.message) };
  }

  revalidateOwnerPaths(propertyId);
  return { status: "success", message: "Room option removed." };
}

/**
 * Syncs selected amenities and notes in property_amenities for an owned property without duplicates.
 */
export async function savePropertyAmenitiesAction(
  _prevState: OwnerActionState,
  formData: FormData
): Promise<OwnerActionState> {
  const user = await requireRole(["owner"]);
  const propertyId = String(formData.get("propertyId") ?? "").trim();
  const owned = await getOwnedPropertyRecord(propertyId, user.id);

  if (!owned) {
    return { status: "error", message: "Property not found." };
  }
  if (
    owned.archived_at !== null ||
    owned.status === "suspended" ||
    owned.hasPendingVerification
  ) {
    return {
      status: "error",
      message:
        "Amenities cannot be changed while archived, suspended, or pending review.",
    };
  }

  const selectedIds = Array.from(
    new Set(
      formData
        .getAll("amenityIds")
        .map((val) => String(val).trim())
        .filter((val) => isValidUuid(val))
    )
  );

  const supabase = await createClient();

  if (selectedIds.length > 0) {
    const { data: activeCatalog } = await supabase
      .from("amenities")
      .select("id")
      .eq("is_active", true)
      .in("id", selectedIds);

    const activeSet = new Set((activeCatalog ?? []).map((a) => a.id));
    if (activeSet.size !== selectedIds.length) {
      return {
        status: "error",
        message: "One or more selected amenities are no longer active.",
      };
    }
  }

  const { data: existingRows } = await supabase
    .from("property_amenities")
    .select("amenity_id, notes")
    .eq("property_id", propertyId);

  const existingMap = new Map(
    (existingRows ?? []).map((row) => [row.amenity_id, row.notes])
  );
  const selectedSet = new Set(selectedIds);

  const toDelete = Array.from(existingMap.keys()).filter(
    (id) => !selectedSet.has(id)
  );
  const toInsert = selectedIds
    .filter((id) => !existingMap.has(id))
    .map((id) => {
      const note = String(formData.get(`note_${id}`) ?? "").trim();
      return {
        property_id: propertyId,
        amenity_id: id,
        notes: note || null,
      };
    });
  const toUpdate = selectedIds.filter((id) => existingMap.has(id));

  if (toDelete.length > 0) {
    const { error } = await supabase
      .from("property_amenities")
      .delete()
      .eq("property_id", propertyId)
      .in("amenity_id", toDelete);
    if (error) {
      return { status: "error", message: mapDbError(error.message) };
    }
  }

  if (toInsert.length > 0) {
    const { error } = await supabase
      .from("property_amenities")
      .insert(toInsert);
    if (error) {
      return { status: "error", message: mapDbError(error.message) };
    }
  }

  for (const id of toUpdate) {
    const nextNote = String(formData.get(`note_${id}`) ?? "").trim() || null;
    if (nextNote !== existingMap.get(id)) {
      const { error } = await supabase
        .from("property_amenities")
        .update({ notes: nextNote })
        .eq("property_id", propertyId)
        .eq("amenity_id", id);
      if (error) {
        return { status: "error", message: mapDbError(error.message) };
      }
    }
  }

  revalidateOwnerPaths(propertyId);
  return {
    status: "success",
    message: `Saved ${selectedIds.length} amenities for this listing.`,
  };
}

/**
 * Registers an already-uploaded private property-images object in public.property_images.
 * Cleans up the storage object if database registration fails.
 */
export async function registerPropertyImageAction(input: {
  propertyId: string;
  storagePath: string;
  caption?: string;
  altText?: string;
  makeCover?: boolean;
  sortOrder?: number;
}): Promise<OwnerActionState> {
  const user = await requireRole(["owner"]);
  const { propertyId, storagePath } = input;
  const owned = await getOwnedPropertyRecord(propertyId, user.id);

  if (!owned) {
    return { status: "error", message: "Property not found." };
  }
  const expectedPrefix = `${user.id}/${propertyId}/`;
  if (!storagePath.startsWith(expectedPrefix) || storagePath.includes("..")) {
    return { status: "error", message: "Invalid image storage path." };
  }

  const supabase = await createClient();

  if (owned.hasPendingVerification || owned.status === "approved" || owned.status === "suspended") {
    await supabase.storage.from("property-images").remove([storagePath]);
    return {
      status: "error",
      message: "Images cannot be added in the property's current status.",
    };
  }

  const { count } = await supabase
    .from("property_images")
    .select("id", { count: "exact", head: true })
    .eq("property_id", propertyId);

  const shouldBeCover = Boolean(input.makeCover) || (count ?? 0) === 0;
  if (shouldBeCover) {
    await supabase
      .from("property_images")
      .update({ is_cover: false })
      .eq("property_id", propertyId)
      .eq("is_cover", true);
  }

  const { error } = await supabase.from("property_images").insert({
    property_id: propertyId,
    storage_path: storagePath,
    caption: input.caption?.trim() || null,
    alt_text: input.altText?.trim() || null,
    is_cover: shouldBeCover,
    sort_order: Math.max(0, input.sortOrder ?? count ?? 0),
  });

  if (error) {
    await supabase.storage.from("property-images").remove([storagePath]);
    return { status: "error", message: mapDbError(error.message) };
  }

  revalidateOwnerPaths(propertyId);
  return { status: "success", message: "Photo uploaded and registered." };
}

/**
 * Sets a specific property image as cover or updates caption/alt_text/sort_order.
 */
export async function updatePropertyImageAction(input: {
  propertyId: string;
  imageId: string;
  makeCover?: boolean;
  caption?: string;
  sortOrder?: number;
}): Promise<OwnerActionState> {
  const user = await requireRole(["owner"]);
  const owned = await getOwnedPropertyRecord(input.propertyId, user.id);

  if (!owned || !isValidUuid(input.imageId)) {
    return { status: "error", message: "Image not found." };
  }

  const supabase = await createClient();

  if (input.makeCover) {
    const { error: clearErr } = await supabase
      .from("property_images")
      .update({ is_cover: false })
      .eq("property_id", input.propertyId)
      .eq("is_cover", true);
    if (clearErr) {
      return { status: "error", message: mapDbError(clearErr.message) };
    }
  }

  const updateFields: {
    is_cover?: boolean;
    caption?: string | null;
    sort_order?: number;
  } = {};

  if (input.makeCover !== undefined) updateFields.is_cover = input.makeCover;
  if (input.caption !== undefined) {
    updateFields.caption = input.caption.trim() || null;
  }
  if (input.sortOrder !== undefined && input.sortOrder >= 0) {
    updateFields.sort_order = input.sortOrder;
  }

  const { error } = await supabase
    .from("property_images")
    .update(updateFields)
    .eq("id", input.imageId)
    .eq("property_id", input.propertyId);

  if (error) {
    return { status: "error", message: mapDbError(error.message) };
  }

  revalidateOwnerPaths(input.propertyId);
  return { status: "success", message: "Photo settings updated." };
}

/**
 * Deletes a property_images record first (respecting DB guards), then removes
 * the unreferenced Storage object via the Storage API.
 */
export async function deletePropertyImageAction(
  propertyId: string,
  imageId: string
): Promise<OwnerActionState> {
  const user = await requireRole(["owner"]);
  const owned = await getOwnedPropertyRecord(propertyId, user.id);

  if (!owned || !isValidUuid(imageId)) {
    return { status: "error", message: "Image not found." };
  }

  const supabase = await createClient();
  const { data: img } = await supabase
    .from("property_images")
    .select("id, storage_path")
    .eq("id", imageId)
    .eq("property_id", propertyId)
    .maybeSingle();

  if (!img) {
    return { status: "error", message: "Image not found." };
  }

  const { error: delError } = await supabase
    .from("property_images")
    .delete()
    .eq("id", imageId)
    .eq("property_id", propertyId);

  if (delError) {
    return { status: "error", message: mapDbError(delError.message) };
  }

  await supabase.storage.from("property-images").remove([img.storage_path]);

  revalidateOwnerPaths(propertyId);
  return { status: "success", message: "Photo deleted." };
}

/**
 * Executes the verified submission sequence:
 * 1) Update public_profiles.host_display_name if supplied / missing
 * 2) Validate >=1 image and >=1 available room option
 * 3) Transition properties.status -> 'pending'
 * 4) Insert verification_records ('pending') with evidence notes & storage paths
 */
export async function submitPropertyForVerificationAction(
  _prevState: OwnerActionState,
  formData: FormData
): Promise<OwnerActionState> {
  const user = await requireRole(["owner"]);
  const propertyId = String(formData.get("propertyId") ?? "").trim();
  const hostDisplayNameInput = String(
    formData.get("hostDisplayName") ?? ""
  ).trim();
  const evidenceNotes = String(formData.get("evidenceNotes") ?? "").trim();
  const evidencePaths = formData
    .getAll("evidencePaths")
    .map((v) => String(v).trim())
    .filter(Boolean);

  const owned = await getOwnedPropertyRecord(propertyId, user.id);
  if (!owned) {
    return { status: "error", message: "Property not found." };
  }
  if (owned.archived_at !== null) {
    return {
      status: "error",
      message: "Archived properties cannot be submitted for review.",
    };
  }
  if (owned.hasPendingVerification) {
    return {
      status: "error",
      message: "A pending verification submission already exists.",
    };
  }
  if (!["draft", "rejected"].includes(owned.status)) {
    return {
      status: "error",
      message: `Cannot submit a property whose status is ${owned.status}.`,
    };
  }

  const expectedPrefix = `${user.id}/${propertyId}/`;
  for (const path of evidencePaths) {
    if (!path.startsWith(expectedPrefix) || path.includes("..")) {
      return { status: "error", message: "Invalid evidence storage path." };
    }
  }

  const supabase = await createClient();

  let effectiveHostName = user.hostDisplayName;
  if (hostDisplayNameInput.length > 0) {
    if (hostDisplayNameInput.length < 2) {
      return {
        status: "error",
        message: "Host Brand Name must be at least 2 characters.",
      };
    }
    const { error: hostErr } = await supabase
      .from("public_profiles")
      .update({ host_display_name: hostDisplayNameInput })
      .eq("id", user.id);
    if (hostErr) {
      return { status: "error", message: mapDbError(hostErr.message) };
    }
    effectiveHostName = hostDisplayNameInput;
  }

  if (!effectiveHostName || effectiveHostName.trim().length < 2) {
    return {
      status: "error",
      message:
        "Please provide your Host Brand Name before submitting for verification.",
    };
  }

  const [{ count: imgCount }, { count: roomCount }] = await Promise.all([
    supabase
      .from("property_images")
      .select("id", { count: "exact", head: true })
      .eq("property_id", propertyId),
    supabase
      .from("room_options")
      .select("id", { count: "exact", head: true })
      .eq("property_id", propertyId)
      .eq("is_available", true)
      .gt("available_beds", 0)
      .is("archived_at", null),
  ]);

  if ((imgCount ?? 0) < 1) {
    return {
      status: "error",
      message: "Upload at least 1 property photo before submitting.",
    };
  }
  if ((roomCount ?? 0) < 1) {
    return {
      status: "error",
      message:
        "Add at least 1 active room option with available beds > 0 before submitting.",
    };
  }

  const previousStatus = owned.status;
  const { error: statusErr } = await supabase
    .from("properties")
    .update({ status: "pending" })
    .eq("id", propertyId)
    .eq("owner_id", user.id);

  if (statusErr) {
    return { status: "error", message: mapDbError(statusErr.message) };
  }

  const { data: vrRow, error: vrErr } = await supabase
    .from("verification_records")
    .insert({
      property_id: propertyId,
      submitted_by: user.id,
      evidence_notes: evidenceNotes || null,
      evidence_storage_paths: evidencePaths,
    })
    .select("id")
    .single();

  if (vrErr || !vrRow?.id) {
    // Roll back status change so property is not stranded pending without a verification record
    await supabase
      .from("properties")
      .update({ status: previousStatus })
      .eq("id", propertyId)
      .eq("owner_id", user.id);
    return {
      status: "error",
      message: mapDbError(
        vrErr?.message ?? "Verification submission could not be confirmed."
      ),
    };
  }

  await sendPropertySubmittedEmails({
    propertyId,
    verificationRecordId: vrRow.id,
    ownerEmail: user.email,
    ownerFullName: user.fullName,
    hostDisplayName: effectiveHostName,
  });

  revalidateOwnerPaths(propertyId);
  return {
    status: "success",
    message:
      "Property submitted for admin verification! Material details and images are locked during review.",
  };
}
