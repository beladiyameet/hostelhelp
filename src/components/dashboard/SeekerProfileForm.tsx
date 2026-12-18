"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { updateSeekerProfileAction } from "@/app/dashboard/actions";
import { Button } from "@/components/ui/button";
import type {
  CachedCityItem,
  CachedCollegeItem,
} from "@/lib/discovery/catalogs";
import type { SeekerEditableProfileData } from "@/lib/seeker/data";
import {
  validateSeekerProfileInput,
  type SeekerProfileActionState,
  type SeekerUserType,
} from "@/lib/seeker/profile";
import {
  createSeekerProfileDraftSnapshot,
  isSeekerProfileDraftDirty,
  restoreSeekerProfileDraft,
  type SeekerProfileDraftSnapshot,
} from "@/lib/seeker/profile-state";

interface SeekerProfileFormProps {
  initialProfile: SeekerEditableProfileData;
  cities: CachedCityItem[];
  colleges: CachedCollegeItem[];
  onCancel: () => void;
  onSaved: () => void;
}

const INITIAL_STATE: SeekerProfileActionState = { status: "idle" };

/**
 * Editable profile settings form for authenticated Stay Seekers.
 */
export function SeekerProfileForm({
  initialProfile,
  cities,
  colleges,
  onCancel,
  onSaved,
}: SeekerProfileFormProps) {
  const router = useRouter();
  const [, startSyncTransition] = useTransition();
  const activeCityIds = useMemo(
    () => new Set(cities.map((c) => c.id.toLowerCase())),
    [cities]
  );
  const activeCollegeIds = useMemo(
    () => new Set(colleges.map((c) => c.id.toLowerCase())),
    [colleges]
  );

  const initialCityId =
    initialProfile.cityId && activeCityIds.has(initialProfile.cityId.toLowerCase())
      ? initialProfile.cityId
      : "";
  const initialCollegeId =
    initialCityId &&
    initialProfile.collegeId &&
    activeCollegeIds.has(initialProfile.collegeId.toLowerCase())
      ? initialProfile.collegeId
      : "";

  const [fullName, setFullName] = useState(initialProfile.fullName);
  const [displayName, setDisplayName] = useState(initialProfile.displayName);
  const [phone, setPhone] = useState(initialProfile.phone ?? "");
  const [userType, setUserType] = useState<SeekerUserType>(
    initialProfile.userType
  );
  const [cityId, setCityId] = useState(initialCityId);
  const [collegeId, setCollegeId] = useState(initialCollegeId);
  const [organizationName, setOrganizationName] = useState(
    initialProfile.organizationName ?? ""
  );
  const [clientError, setClientError] = useState<string | null>(null);
  const [savedSnapshot, setSavedSnapshot] =
    useState<SeekerProfileDraftSnapshot>(() =>
      createSeekerProfileDraftSnapshot(
        initialProfile,
        initialCityId,
        initialCollegeId
      )
    );
  const profileFingerprint = JSON.stringify([
    initialProfile.fullName,
    initialProfile.displayName,
    initialProfile.email,
    initialProfile.phone,
    initialProfile.userType,
    initialProfile.cityId,
    initialProfile.collegeId,
    initialProfile.organizationName,
  ]);
  const lastProfileFingerprintRef = useRef(profileFingerprint);

  const [state, formAction, isPending] = useActionState(
    async (
      prevState: SeekerProfileActionState,
      formData: FormData
    ): Promise<SeekerProfileActionState> => {
      const result = await updateSeekerProfileAction(prevState, formData);
      if (result.status === "success") {
        const normalized = validateSeekerProfileInput(
          {
            fullName: formData.get("fullName"),
            displayName: formData.get("displayName"),
            phone: formData.get("phone"),
            userType: formData.get("userType"),
            cityId: formData.get("cityId"),
            collegeId: formData.get("collegeId"),
            organizationName: formData.get("organizationName"),
          },
          { cities, colleges }
        );
        if (normalized.valid) {
          setFullName(normalized.data.fullName);
          setDisplayName(normalized.data.displayName);
          setPhone(normalized.data.phone ?? "");
          setUserType(normalized.data.userType);
          setCityId(normalized.data.cityId ?? "");
          setCollegeId(normalized.data.collegeId ?? "");
          setOrganizationName(normalized.data.organizationName ?? "");
          setSavedSnapshot(
            createSeekerProfileDraftSnapshot(
              {
                ...initialProfile,
                fullName: normalized.data.fullName,
                displayName: normalized.data.displayName,
                phone: normalized.data.phone ?? null,
                userType: normalized.data.userType,
                cityId: normalized.data.cityId,
                collegeId: normalized.data.collegeId,
                organizationName: normalized.data.organizationName,
              },
              normalized.data.cityId ?? "",
              normalized.data.collegeId ?? ""
            )
          );
          router.refresh();
          onSaved();
        }
      }
      return result;
    },
    INITIAL_STATE
  );

  const filteredColleges = useMemo(() => {
    if (!cityId) return [];
    return colleges.filter(
      (c) => c.cityId.toLowerCase() === cityId.toLowerCase()
    );
  }, [cityId, colleges]);
  const selectedCollege = filteredColleges.find((college) => college.id === collegeId);

  const errorBanner =
    clientError ?? (state.status === "error" ? state.message : undefined);
  const successBanner =
    !clientError && state.status === "success" ? state.message : undefined;
  const isDirty = isSeekerProfileDraftDirty(
    {
      fullName,
      displayName,
      phone,
      userType,
      cityId,
      collegeId,
      organizationName,
    },
    savedSnapshot
  );

  useEffect(() => {
    if (profileFingerprint === lastProfileFingerprintRef.current) return;
    lastProfileFingerprintRef.current = profileFingerprint;
    if (isDirty) return;

    const nextCityId =
      initialProfile.cityId &&
      activeCityIds.has(initialProfile.cityId.toLowerCase())
        ? initialProfile.cityId
        : "";
    const nextCollegeId =
      nextCityId &&
      initialProfile.collegeId &&
      activeCollegeIds.has(initialProfile.collegeId.toLowerCase())
        ? initialProfile.collegeId
        : "";
    const nextSnapshot = createSeekerProfileDraftSnapshot(
      initialProfile,
      nextCityId,
      nextCollegeId
    );
    startSyncTransition(() => {
      setFullName(nextSnapshot.fullName);
      setDisplayName(nextSnapshot.displayName);
      setPhone(nextSnapshot.phone);
      setUserType(nextSnapshot.userType);
      setCityId(nextSnapshot.cityId);
      setCollegeId(nextSnapshot.collegeId);
      setOrganizationName(nextSnapshot.organizationName);
      setSavedSnapshot(nextSnapshot);
    });
  }, [
    activeCityIds,
    activeCollegeIds,
    initialProfile,
    isDirty,
    profileFingerprint,
    startSyncTransition,
  ]);

  const cancelChanges = () => {
    const restored = restoreSeekerProfileDraft(savedSnapshot);
    setFullName(restored.fullName);
    setDisplayName(restored.displayName);
    setPhone(restored.phone);
    setUserType(restored.userType);
    setCityId(restored.cityId);
    setCollegeId(restored.collegeId);
    setOrganizationName(restored.organizationName);
    setClientError(null);
    onCancel();
  };

  const handleCityChange = (nextCityId: string) => {
    setCityId(nextCityId);
    if (!nextCityId) {
      setCollegeId("");
    } else {
      const stillMatches = colleges.some(
        (c) =>
          c.id.toLowerCase() === collegeId.toLowerCase() &&
          c.cityId.toLowerCase() === nextCityId.toLowerCase()
      );
      if (!stillMatches) {
        setCollegeId("");
      }
    }
    if (clientError) setClientError(null);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const check = validateSeekerProfileInput(
      {
        fullName,
        displayName,
        phone,
        userType,
        cityId,
        collegeId,
        organizationName,
      },
      { cities, colleges }
    );

    if (!check.valid) {
      event.preventDefault();
      setClientError(check.message);
      return;
    }

    setClientError(null);
  };

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      className="min-w-0 space-y-6 [&_button]:scroll-mt-24 [&_input]:scroll-mt-24 [&_select]:scroll-mt-24"
      noValidate
    >
      {errorBanner ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-800"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span className="min-w-0 break-words">{errorBanner}</span>
        </div>
      ) : null}
      {successBanner ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-medium text-emerald-800"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span className="min-w-0 break-words">{successBanner}</span>
        </div>
      ) : null}

      <nav
        aria-label="Profile sections"
        className="flex flex-wrap gap-2 rounded-xl border border-border bg-muted/30 p-2"
      >
        <a href="#profile-personal" className="min-h-10 rounded-lg px-3 py-2 text-xs font-semibold text-foreground hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Personal information
        </a>
        <a href="#profile-study" className="min-h-10 rounded-lg px-3 py-2 text-xs font-semibold text-foreground hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Study &amp; work
        </a>
        <a href="#profile-preferences" className="min-h-10 rounded-lg px-3 py-2 text-xs font-semibold text-foreground hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Stay preferences
        </a>
      </nav>

      <section id="profile-personal" className="scroll-mt-24 min-w-0 space-y-3 rounded-2xl border border-border/70 bg-muted/20 p-4 sm:p-5">
        <h3 className="text-sm font-bold text-foreground">Personal information</h3>
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="min-w-0">
            <label
              htmlFor="seeker-full-name"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Full Name <span className="text-red-600">*</span>
            </label>
            <input
              id="seeker-full-name"
              name="fullName"
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (clientError) setClientError(null);
              }}
              className="h-11 w-full min-w-0 max-w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="min-w-0">
            <label
              htmlFor="seeker-display-name"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Display Name <span className="text-red-600">*</span>
            </label>
            <input
              id="seeker-display-name"
              name="displayName"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                if (clientError) setClientError(null);
              }}
              className="h-11 w-full min-w-0 max-w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <p className="mt-1 text-[11px] text-muted-foreground">
              Shown alongside your account in conversations.
            </p>
          </div>
          <div className="min-w-0">
            <label
              htmlFor="seeker-email-readonly"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Account Email (Read-only)
            </label>
            <input
              id="seeker-email-readonly"
              type="email"
              value={initialProfile.email}
              readOnly
              aria-readonly="true"
              className="h-11 w-full min-w-0 rounded-xl border border-border bg-muted/60 px-3.5 text-sm text-muted-foreground"
            />
          </div>

          <div className="min-w-0">
            <label
              htmlFor="seeker-phone"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Phone Number (Optional)
            </label>
            <input
              id="seeker-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (clientError) setClientError(null);
              }}
              placeholder="e.g. +919876543210"
              className="h-11 w-full min-w-0 max-w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <p className="mt-1 text-[11px] text-muted-foreground">
              10 to 15 digits with optional leading +. Leave blank to clear.
            </p>
          </div>
        </div>
      </section>

      <section id="profile-study" className="scroll-mt-24 min-w-0 space-y-3 rounded-2xl border border-border/70 bg-muted/20 p-4 sm:p-5">
        <h3 className="text-sm font-bold text-foreground">Study and work</h3>
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
          <fieldset className="min-w-0">
            <legend className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              I am a <span className="text-red-600">*</span>
            </legend>
            <div className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2">
              <label className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-sm font-medium text-foreground has-[:checked]:border-primary has-[:checked]:bg-secondary/60">
                <input
                  type="radio"
                  name="userType"
                  value="student"
                  checked={userType === "student"}
                  onChange={() => {
                    setUserType("student");
                    if (clientError) setClientError(null);
                  }}
                  className="shrink-0 accent-primary"
                />
                <span>Student</span>
              </label>

              <label className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-sm font-medium text-foreground has-[:checked]:border-primary has-[:checked]:bg-secondary/60">
                <input
                  type="radio"
                  name="userType"
                  value="working_professional"
                  checked={userType === "working_professional"}
                  onChange={() => {
                    setUserType("working_professional");
                    if (clientError) setClientError(null);
                  }}
                  className="shrink-0 accent-primary"
                />
                <span>Working Professional</span>
              </label>
            </div>
          </fieldset>

          <div className="min-w-0">
            <label
              htmlFor="seeker-organization"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              {userType === "student"
                ? "College / Coaching / Institute (Optional)"
                : "Company / Organization (Optional)"}
            </label>
            <input
              id="seeker-organization"
              name="organizationName"
              type="text"
              maxLength={120}
              value={organizationName}
              onChange={(e) => {
                setOrganizationName(e.target.value);
                if (clientError) setClientError(null);
              }}
              placeholder={
                userType === "student"
                  ? "e.g. Nirma University, Ahmedabad"
                  : "e.g. Tech Park / Office Name"
              }
              className="h-11 w-full min-w-0 max-w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>
      </section>

      <section id="profile-preferences" className="scroll-mt-24 min-w-0 space-y-3 rounded-2xl border border-border/70 bg-muted/20 p-4 sm:p-5">
        <h3 className="text-sm font-bold text-foreground">Accommodation preferences</h3>
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="min-w-0">
            <label
              htmlFor="seeker-city"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Preferred / Campus City
            </label>
            <select
              id="seeker-city"
              name="cityId"
              value={cityId}
              onChange={(e) => handleCityChange(e.target.value)}
              className="h-11 w-full min-w-0 max-w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">No city selected</option>
              {cities.map((city) => (
                <option key={city.id} value={city.id}>
                  {city.name}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label
              htmlFor="seeker-college"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Nearby College (Optional)
            </label>
            <select
              id="seeker-college"
              name="collegeId"
              value={collegeId}
              disabled={!cityId}
              onChange={(e) => {
                setCollegeId(e.target.value);
                if (clientError) setClientError(null);
              }}
              className="h-11 w-full min-w-0 max-w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground disabled:cursor-not-allowed disabled:bg-muted/60 disabled:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">
                {cityId
                  ? filteredColleges.length > 0
                    ? "No college selected"
                    : "No listed colleges for this city"
                  : "Select a city first"}
              </option>
              {filteredColleges.map((college) => (
                <option key={college.id} value={college.id}>
                  {college.shortName
                    ? `${college.shortName} — ${college.name}`
                    : college.name}
                </option>
              ))}
            </select>
            {selectedCollege && (
              <p className="mt-1 break-words text-xs text-muted-foreground">
                {selectedCollege.name}
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="flex min-w-0 flex-col gap-3 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p role="status" className="min-w-0 break-words text-xs text-muted-foreground">
          {isDirty ? "Unsaved changes" : "All changes saved"}
        </p>
        <div className="grid min-w-0 grid-cols-1 gap-2 min-[380px]:grid-cols-2 sm:flex sm:shrink-0">
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={cancelChanges}
            className="min-h-11 min-w-0 px-3"
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isPending} className="min-h-11 min-w-0 px-3">
            {isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {isPending ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </div>
    </form>
  );
}
