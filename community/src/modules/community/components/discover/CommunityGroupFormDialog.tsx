"use client";

import { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import CommunityDialog from "@/modules/community/components/CommunityDialog";
import { communityService } from "@/modules/community/services/community";
import { CommunityGroupSummary, CommunityGroupVisibility } from "@/modules/community/types";
import SportsSelect from "@/modules/sports/components/SportsSelect";

/** The same bounds the server enforces (communityCreateGroupSchema). */
const NAME_MIN = 2;
const NAME_MAX = 60;
const DESCRIPTION_MAX = 240;
const CITY_MAX = 80;

const VISIBILITY_OPTIONS: { value: CommunityGroupVisibility; label: string; hint: string }[] = [
  { value: "PUBLIC", label: "Public", hint: "Listed in Discover. Anyone eligible can join." },
  {
    value: "INVITE_ONLY",
    label: "Invite only",
    hint: "Listed in Discover, but joining needs an invite link or an admin.",
  },
  {
    value: "PRIVATE",
    label: "Private",
    hint: "Not listed anywhere. Invite link or an admin only.",
  },
];

const ACCEPTED_IMAGES = ["image/jpeg", "image/png", "image/webp"];

type UploadType = Parameters<typeof communityService.getGroupImageUploadUrl>[0];

const errorMessage = (error: unknown, fallback: string): string => {
  const fromResponse = (error as { response?: { data?: { message?: string } } })?.response?.data
    ?.message;
  if (fromResponse) return fromResponse;
  return error instanceof Error && error.message ? error.message : fallback;
};

interface Props {
  mode: "create" | "edit";
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialData?: CommunityGroupSummary;
}

/**
 * Create and edit a community group in one dialog. These were two 357-line files
 * that differed in about ten lines and had drifted: no length limits, no focus
 * handling, a form that kept the previous values after a successful create, and
 * the old slate styling. Built on the shared dialog shell.
 */
export default function CommunityGroupFormDialog({
  mode,
  isOpen,
  onClose,
  onSuccess,
  initialData,
}: Props) {
  const isEdit = mode === "edit";
  const [name, setName] = useState(initialData?.name || "");
  const [description, setDescription] = useState(initialData?.description || "");
  const [sport, setSport] = useState(initialData?.sport || "");
  const [city, setCity] = useState(initialData?.city || "");
  const [visibility, setVisibility] = useState<CommunityGroupVisibility>(
    initialData?.visibility || "PUBLIC"
  );
  const [pictureUrl, setPictureUrl] = useState<string | null>(initialData?.profilePicture || null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [touched, setTouched] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);

  // A preview made with createObjectURL holds the file in memory until revoked.
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  // Reopening should not show an old error.
  useEffect(() => {
    if (isOpen) {
      setError("");
      setTouched(false);
    }
  }, [isOpen]);

  const resetForCreate = () => {
    setName("");
    setDescription("");
    setSport("");
    setCity("");
    setVisibility("PUBLIC");
    setPictureUrl(null);
    setSelectedFile(null);
    setTouched(false);
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!ACCEPTED_IMAGES.includes(file.type)) {
      setError("Only JPEG, PNG and WEBP images are supported.");
      return;
    }
    setError("");
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = URL.createObjectURL(file);
    setSelectedFile(file);
    setPictureUrl(objectUrlRef.current);
  };

  const nameTooShort = touched && name.trim().length < NAME_MIN;
  const sportMissing = touched && !sport;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (name.trim().length < NAME_MIN || !sport) {
      setError("");
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      let picture = "";
      let pictureKey = "";
      if (selectedFile) {
        const { uploadUrl, downloadUrl, key } = await communityService.getGroupImageUploadUrl(
          selectedFile.type as UploadType
        );
        const upload = await fetch(uploadUrl, {
          method: "PUT",
          body: selectedFile,
          headers: { "Content-Type": selectedFile.type },
        });
        if (!upload.ok) throw new Error("The image could not be uploaded.");
        picture = downloadUrl;
        pictureKey = key;
      }

      const payload = {
        name: name.trim(),
        description: description.trim(),
        sport,
        city: city.trim() || undefined,
        visibility,
        profilePicture: picture || undefined,
        profilePictureKey: pictureKey || undefined,
      };
      if (isEdit && initialData) await communityService.updateGroup(initialData.id, payload);
      else await communityService.createGroup(payload);

      if (!isEdit) resetForCreate();
      onSuccess();
      onClose();
    } catch (submitError) {
      setError(
        errorMessage(
          submitError,
          isEdit
            ? "We could not update the community. Please try again."
            : "We could not create the community. Please try again."
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const label = "text-ink mb-2 block text-base font-semibold";
  const field =
    "text-ink placeholder:text-ink-muted w-full rounded-md border bg-white px-4 text-base transition-colors duration-200 focus:outline-none";
  const fieldOk = "border-[#d9d3c8] hover:border-ink/45 focus:border-ink";
  const fieldBad = "border-red-700 focus:border-red-700";
  const hint = "text-ink-muted mt-2 text-sm tabular-nums";
  const formId = `community-group-form-${mode}`;
  const initial = (Array.from(name.trim())[0] ?? "").toLocaleUpperCase();

  return (
    <CommunityDialog
      isOpen={isOpen}
      onClose={isSubmitting ? () => {} : onClose}
      title={isEdit ? "Edit community" : "Create community"}
      kicker={isEdit ? "Update the details of your group" : "Start a group for your sport or city"}
      maxWidthClassName="max-w-lg"
      footer={
        <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end sm:gap-6">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="text-ink decoration-ink/30 hover:decoration-ink min-h-11 text-base font-semibold underline underline-offset-4 transition-colors duration-200 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form={formId}
            disabled={isSubmitting}
            className="btn-motion bg-power-orange-solid inline-flex min-h-12 min-w-[11rem] items-center justify-center rounded-md px-7 text-base font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting
              ? isEdit
                ? "Saving"
                : "Creating"
              : isEdit
                ? "Save changes"
                : "Create community"}
          </button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <div className="bg-paper-deep text-ink-muted font-editorial flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl text-4xl font-light">
            {pictureUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={pictureUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              initial || null
            )}
          </div>
          <div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-ink decoration-ink/30 hover:decoration-ink inline-flex min-h-11 items-center gap-2 text-base font-semibold underline underline-offset-4 transition-colors duration-200"
            >
              <Upload size={16} aria-hidden="true" />
              {pictureUrl ? "Change logo" : "Upload logo"}
            </button>
            <p className="text-ink-muted text-sm">Optional. JPEG, PNG or WEBP.</p>
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_IMAGES.join(",")}
              onChange={handleImageChange}
              aria-label="Community logo"
              className="hidden"
            />
          </div>
        </div>

        <div>
          <label htmlFor={`${formId}-name`} className={label}>
            Community name
          </label>
          <input
            id={`${formId}-name`}
            type="text"
            value={name}
            maxLength={NAME_MAX}
            onChange={(event) => setName(event.target.value)}
            placeholder="For example: Chandigarh Tennis Parents"
            aria-invalid={nameTooShort}
            aria-describedby={`${formId}-name-hint`}
            className={`${field} h-12 ${nameTooShort ? fieldBad : fieldOk}`}
          />
          <p
            id={`${formId}-name-hint`}
            className={`${hint} ${nameTooShort ? "font-medium text-red-700" : ""}`}
          >
            {nameTooShort
              ? `A name needs at least ${NAME_MIN} characters.`
              : `${name.length} of ${NAME_MAX} characters`}
          </p>
        </div>

        <div>
          <span className={label} id={`${formId}-sport-label`}>
            Primary sport
          </span>
          <SportsSelect
            value={sport}
            onChange={setSport}
            required
            placeholder="Search or add a sport"
          />
          {sportMissing ? (
            <p className="mt-2 text-sm font-medium text-red-700">Pick a sport for this group.</p>
          ) : null}
        </div>

        <div>
          <label htmlFor={`${formId}-city`} className={label}>
            City <span className="text-ink-muted font-normal">(optional)</span>
          </label>
          <input
            id={`${formId}-city`}
            type="text"
            value={city}
            maxLength={CITY_MAX}
            onChange={(event) => setCity(event.target.value)}
            placeholder="For example: Chandigarh"
            className={`${field} ${fieldOk} h-12`}
          />
        </div>

        <div>
          <label htmlFor={`${formId}-description`} className={label}>
            Description <span className="text-ink-muted font-normal">(optional)</span>
          </label>
          <textarea
            id={`${formId}-description`}
            value={description}
            maxLength={DESCRIPTION_MAX}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What is this community about?"
            rows={3}
            aria-describedby={`${formId}-description-hint`}
            className={`${field} ${fieldOk} resize-none py-3 leading-relaxed`}
          />
          <p id={`${formId}-description-hint`} className={hint}>
            {description.length} of {DESCRIPTION_MAX} characters
          </p>
        </div>

        <fieldset>
          <legend className={label}>Who can find it?</legend>
          <div className="border-hairline border-t">
            {VISIBILITY_OPTIONS.map((option) => (
              <label
                key={option.value}
                className="border-hairline hover:bg-paper-deep/60 flex min-h-14 cursor-pointer items-start gap-3 border-b px-1 py-3 transition-colors duration-200"
              >
                <input
                  type="radio"
                  name={`${formId}-visibility`}
                  value={option.value}
                  checked={visibility === option.value}
                  onChange={() => setVisibility(option.value)}
                  className="accent-ink mt-1 h-4 w-4 shrink-0"
                />
                <span>
                  <span className="text-ink block text-base font-semibold">{option.label}</span>
                  <span className="text-ink-body block text-sm leading-relaxed">{option.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {error ? (
          <p
            role="alert"
            className="rounded-md border border-red-700/30 bg-red-50 px-4 py-3 text-base font-medium text-red-800"
          >
            {error}
          </p>
        ) : null}
      </form>
    </CommunityDialog>
  );
}
