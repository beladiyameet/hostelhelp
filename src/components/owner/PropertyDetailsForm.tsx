"use client";

import { LocationPicker } from "@/components/maps/LocationPicker";
import { useActionState, useEffect, useMemo, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Save } from "lucide-react";
import {
  createPropertyDraftAction,
  updatePropertyDetailsAction,
  type OwnerActionState,
} from "@/app/owner/actions";
import { Button } from "@/components/ui/button";
import type { CatalogCity, CatalogCollege } from "@/lib/owner/data";
import {
  GENDER_POLICY_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  type DbGenderPolicy,
  type DbPropertyStatus,
  type DbPropertyType,
} from "@/lib/owner/validation";

const INITIAL_STATE: OwnerActionState = { status: "idle" };

interface PropertyDetailsFormProps {
  mode: "create" | "edit";
  cities: CatalogCity[];
  colleges: CatalogCollege[];
  property?: {
    id: string;
    title: string;
    property_type: DbPropertyType;
    gender_policy: DbGenderPolicy;
    city_id: string;
    nearby_college_id: string | null;
    locality: string;
    address_line: string;
    postal_code: string | null;
    nearby_landmark: string | null;
    description: string;
    status: DbPropertyStatus;
    is_available: boolean;
  };
  canEditMaterialDetails: boolean;
  canToggleAvailability: boolean;
}

/**
 * Reusable property creation (draft) and editing form preserving user input
 * on validation failure and filtering nearby colleges by selected city.
 */
export function PropertyDetailsForm({
  mode,
  cities,
  colleges,
  property,
  canEditMaterialDetails,
  canToggleAvailability,
}: PropertyDetailsFormProps) {
  const router = useRouter();
  const actionFn =
    mode === "create" ? createPropertyDraftAction : updatePropertyDetailsAction;
  const alert = useRef<HTMLDivElement>(null);
  const locked = useRef(false);

  const defaultCityId =
    property?.city_id ??
    cities.find((c) => c.is_launch_city)?.id ??
    cities[0]?.id ??
    "";

  const [title, setTitle] = useState(property?.title ?? "");
  const [propertyType, setPropertyType] = useState<DbPropertyType>(
    property?.property_type ?? "hostel"
  );
  const [genderPolicy, setGenderPolicy] = useState<DbGenderPolicy>(
    property?.gender_policy ?? "boys"
  );
  const [cityId, setCityId] = useState(defaultCityId);
  const [nearbyCollegeId, setNearbyCollegeId] = useState(
    property?.nearby_college_id ?? ""
  );
  const [locality, setLocality] = useState(property?.locality ?? "");
  const [addressLine, setAddressLine] = useState(property?.address_line ?? "");
  const [postalCode, setPostalCode] = useState(property?.postal_code ?? "");
  const [nearbyLandmark, setNearbyLandmark] = useState(
    property?.nearby_landmark ?? ""
  );
  const [description, setDescription] = useState(property?.description ?? "");
  const [isAvailable, setIsAvailable] = useState(
    property?.is_available ?? false
  );
  const [clientError, setClientError] = useState<string | null>(null);

  const original = useMemo(
    () => ({
      title: property?.title ?? "",
      propertyType: property?.property_type ?? ("hostel" as DbPropertyType),
      genderPolicy: property?.gender_policy ?? ("boys" as DbGenderPolicy),
      cityId: defaultCityId,
      nearbyCollegeId: property?.nearby_college_id ?? "",
      locality: property?.locality ?? "",
      addressLine: property?.address_line ?? "",
      postalCode: property?.postal_code ?? "",
      nearbyLandmark: property?.nearby_landmark ?? "",
      description: property?.description ?? "",
      isAvailable: property?.is_available ?? false,
    }),
    [property, defaultCityId]
  );
  const [saved,setSaved] = useState<{before:typeof original; values:typeof original} | null>(null);
  const initialValues = saved && JSON.stringify(saved.before)===JSON.stringify(original) ? saved.values : original;
  const snapshot = {title,propertyType,genderPolicy,cityId,nearbyCollegeId,locality,addressLine,postalCode,nearbyLandmark,description,isAvailable};
  const [state,formAction,isPending] = useActionState(async (previous:OwnerActionState, form:FormData) => {
    try {
      const result = await actionFn(previous, form);
      if (result.status === "success") {
        setSaved({before:original,values:snapshot});
        notify(result.message || "Changes saved");
      }
      return result;
    } finally { locked.current=false; }
  },INITIAL_STATE);
  const isDirty =
    (title !== initialValues.title ||
      propertyType !== initialValues.propertyType ||
      genderPolicy !== initialValues.genderPolicy ||
      cityId !== initialValues.cityId ||
      nearbyCollegeId !== initialValues.nearbyCollegeId ||
      locality !== initialValues.locality ||
      addressLine !== initialValues.addressLine ||
      postalCode !== initialValues.postalCode ||
      nearbyLandmark !== initialValues.nearbyLandmark ||
      description !== initialValues.description ||
      isAvailable !== initialValues.isAvailable);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);
  useDirtyLinks(isDirty);

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
    }
  }, [state, router]);

  const resetForm = () => {
    setTitle(initialValues.title);
    setPropertyType(initialValues.propertyType);
    setGenderPolicy(initialValues.genderPolicy);
    setCityId(initialValues.cityId);
    setNearbyCollegeId(initialValues.nearbyCollegeId);
    setLocality(initialValues.locality);
    setAddressLine(initialValues.addressLine);
    setPostalCode(initialValues.postalCode);
    setNearbyLandmark(initialValues.nearbyLandmark);
    setDescription(initialValues.description);
    setIsAvailable(initialValues.isAvailable);
    setClientError(null);
  };

  const filteredColleges = useMemo(
    () => colleges.filter((col) => col.city_id === cityId),
    [colleges, cityId]
  );

  const errorBanner =
    clientError ?? (state.status === "error" ? state.message : undefined);
  const successBanner =
    state.status === "success" && !isDirty ? state.message : undefined;
  useEffect(()=>{ if (errorBanner) alert.current?.focus(); },[errorBanner,state]);

  const handleCityChange = (nextCityId: string) => {
    setCityId(nextCityId);
    const stillValid = colleges.some(
      (col) => col.id === nearbyCollegeId && col.city_id === nextCityId
    );
    if (!stillValid) {
      setNearbyCollegeId("");
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (locked.current || isPending) {event.preventDefault(); return;}
    if (mode === "edit" && !canEditMaterialDetails) {
      locked.current=true;
      setClientError(null);
      return;
    }

    if (title.trim().length < 5) {
      event.preventDefault();
      setClientError("Property title must be at least 5 characters.");
      return;
    }
    if (!cityId) {
      event.preventDefault();
      setClientError("Please select a supported city.");
      return;
    }
    if (locality.trim().length < 2) {
      event.preventDefault();
      setClientError("Locality / area must be at least 2 characters.");
      return;
    }
    if (addressLine.trim().length < 5) {
      event.preventDefault();
      setClientError("Street address must be at least 5 characters.");
      return;
    }
    if (postalCode.trim() && !/^[0-9]{6}$/.test(postalCode.trim())) {
      event.preventDefault();
      setClientError("Postal code must be a 6-digit Indian PIN code.");
      return;
    }
    if (description.trim().length < 20) {
      event.preventDefault();
      setClientError("Description must be at least 20 characters.");
      return;
    }
    locked.current=true;
    setClientError(null);
  };

  if (mode === "edit" && !canEditMaterialDetails && canToggleAvailability) {
    return (
      <form
        action={formAction}
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-xs"
      >
        <input type="hidden" name="propertyId" value={property?.id} />
        <input
          type="hidden"
          name="isAvailable"
          value={isAvailable ? "true" : "false"}
        />

        <div>
          <h3 className="text-base font-semibold text-foreground">
            Live Availability Control
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Approved listings lock core property specs (title, address, city,
            type). You can toggle inquiry availability below or move this
            listing back to Draft to make material changes.
          </p>
        </div>

        {errorBanner ? (
          <div
            role="alert" ref={alert} tabIndex={-1}
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorBanner}</span>
          </div>
        ) : null}

        {successBanner ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successBanner}</span>
          </div>
        ) : null}

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-muted/30 p-4">
          <div>
            <span className="block text-sm font-semibold text-foreground">
              Accepting Seeker Inquiries & Visible in Search
            </span>
            <span className="text-xs text-muted-foreground">
              Turn off temporarily if beds are completely full.
            </span>
          </div>
          <input
            type="checkbox"
            checked={isAvailable}
            onChange={(e) => setIsAvailable(e.target.checked)}
            className="h-5 w-5 rounded border-input accent-primary"
          />
        </label>

        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Updating...</span>
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              <span>Update Availability</span>
            </>
          )}
        </Button>
      </form>
    );
  }

  const readOnly = mode === "edit" && !canEditMaterialDetails;

  if (cities.length === 0) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
        No active cities are configured in Supabase yet. Seed reference cities
        before creating a property.
      </div>
    );
  }

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-xs"
    >
      {property?.id ? (
        <input type="hidden" name="propertyId" value={property.id} />
      ) : null}

      {errorBanner ? (
        <div
          role="alert" ref={alert} tabIndex={-1}
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{errorBanner}</span>
        </div>
      ) : null}

      {!errorBanner && successBanner ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <span>{successBanner}</span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label
            htmlFor="prop-title"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Property Name *
          </label>
          <input
            id="prop-title"
            name="title"
            type="text"
            required
            minLength={5}
            disabled={readOnly}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Vesu Scholars Boys Hostel"
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <div>
          <label
            htmlFor="prop-type"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Property Type *
          </label>
          <select
            id="prop-type"
            name="propertyType"
            disabled={readOnly}
            value={propertyType}
            onChange={(e) => setPropertyType(e.target.value as DbPropertyType)}
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {PROPERTY_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="prop-gender"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Gender Policy *
          </label>
          <select
            id="prop-gender"
            name="genderPolicy"
            disabled={readOnly}
            value={genderPolicy}
            onChange={(e) => setGenderPolicy(e.target.value as DbGenderPolicy)}
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {GENDER_POLICY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="prop-city"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            City *
          </label>
          <select
            id="prop-city"
            name="cityId"
            disabled={readOnly}
            value={cityId}
            onChange={(e) => handleCityChange(e.target.value)}
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {cities.map((city) => (
              <option key={city.id} value={city.id}>
                {city.name} ({city.state})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="prop-college"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Nearby College / University (Optional)
          </label>
          <select
            id="prop-college"
            name="nearbyCollegeId"
            disabled={readOnly}
            value={nearbyCollegeId}
            onChange={(e) => setNearbyCollegeId(e.target.value)}
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">None / General City Area</option>
            {filteredColleges.map((col) => (
              <option key={col.id} value={col.id}>
                {col.short_name ? `${col.short_name} — ${col.name}` : col.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="prop-locality"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Locality / Neighbourhood *
          </label>
          <input
            id="prop-locality"
            name="locality"
            type="text"
            required
            minLength={2}
            disabled={readOnly}
            value={locality}
            onChange={(e) => setLocality(e.target.value)}
            placeholder="e.g. Vesu, Piplod, Navrangpura"
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <div>
          <label
            htmlFor="prop-postal"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            PIN Code (Optional)
          </label>
          <input
            id="prop-postal"
            name="postalCode"
            type="text"
            inputMode="numeric"
            maxLength={6}
            disabled={readOnly}
            value={postalCode}
            onChange={(e) => setPostalCode(e.target.value)}
            placeholder="6-digit PIN (e.g. 395007)"
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="prop-address"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Full Street Address *
          </label>
          <input
            id="prop-address"
            name="addressLine"
            type="text"
            required
            minLength={5}
            disabled={readOnly}
            value={addressLine}
            onChange={(e) => setAddressLine(e.target.value)}
            placeholder="Building number, street, society / complex name"
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="prop-landmark"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Nearby Landmark (Optional)
          </label>
          <input
            id="prop-landmark"
            name="nearbyLandmark"
            type="text"
            disabled={readOnly}
            value={nearbyLandmark}
            onChange={(e) => setNearbyLandmark(e.target.value)}
            placeholder="e.g. 400 m from SVNIT Main Gate / BRTS Stop"
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="prop-description"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Property Description * (min 20 characters)
          </label>
          <textarea
            id="prop-description"
            name="description"
            required
            minLength={20}
            rows={4}
            disabled={readOnly}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe house rules, curfew/timings, food options, distance to campus, and stay environment..."
            className="w-full rounded-xl border border-input bg-background p-3.5 text-sm text-foreground disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </div>

      {mode === "create" && <LocationPicker /> }
      {!readOnly ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs text-muted-foreground">
            {mode === "create"
              ? "Starts as a private Draft so you can add room options, amenities, and photos next."
              : "Changes save directly to your listing."}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {mode === "edit" ? (
              <Button
                type="button"
                variant="ghost"
                disabled={!isDirty || isPending}
                onClick={resetForm}
              >
                Cancel
              </Button>
            ) : null}
            <Button type="submit" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>
                  {mode === "create" ? "Creating Draft..." : "Saving..."}
                </span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>
                  {mode === "create"
                    ? "Create Draft & Continue"
                    : "Save Property Details"}
                </span>
              </>
            )}
            </Button>
          </div>
        </div>
      ) : null}
    </form>
  );
}

import { notify, useDirtyLinks } from "@/components/ui/Feedback";
