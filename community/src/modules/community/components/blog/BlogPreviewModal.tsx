"use client";

import CommunityDialog from "@/modules/community/components/CommunityDialog";
import { getTopicMeta } from "@/modules/community/constants/experienceTaxonomy";
import BlogContentRenderer from "./BlogContentRenderer";
import BlogCoverFallback from "./BlogCoverFallback";
import AuthorAvatar from "./AuthorAvatar";

interface BlogPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  topic: string;
  coverImageUrl?: string | null;
  coverImageWidth?: number | null;
  coverImageHeight?: number | null;
  content: string;
  authorName: string;
  authorUsername: string;
  authorPhotoUrl?: string | null;
}

/**
 * How the experience will read, on the shared dialog shell. It used to be a
 * hand-rolled slate overlay with no dialog role and no Escape key, and it
 * claimed "Published on <today>" for something that was not published yet.
 */
export default function BlogPreviewModal({
  isOpen,
  onClose,
  title,
  topic,
  coverImageUrl,
  coverImageWidth,
  coverImageHeight,
  content,
  authorName,
  authorUsername,
  authorPhotoUrl,
}: BlogPreviewModalProps) {
  const topicMeta = getTopicMeta(topic);
  const coverUrl = coverImageUrl || "";

  return (
    <CommunityDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Preview"
      kicker="How your experience will look"
      maxWidthClassName="max-w-3xl"
    >
      <p className="text-ink-muted inline-flex items-center gap-1.5 text-sm font-medium">
        <topicMeta.Icon size={14} strokeWidth={1.5} aria-hidden="true" />
        {topicMeta.label}
      </p>

      <h3 className="font-editorial text-ink mt-3 text-balance text-4xl font-light leading-[1.08] [overflow-wrap:anywhere] sm:text-5xl">
        {title || "Untitled experience"}
      </h3>

      <div className="mt-5 flex items-center gap-3">
        <AuthorAvatar name={authorName} photoUrl={authorPhotoUrl} size={40} />
        <span className="min-w-0">
          <span className="text-ink block text-base font-semibold [overflow-wrap:anywhere]">
            {authorName}
          </span>
          {authorUsername ? (
            <span className="text-ink-muted block truncate text-sm">@{authorUsername}</span>
          ) : null}
        </span>
      </div>

      {/* Same natural-ratio treatment as the published page, so the preview
          cannot promise a crop the reader will not get. */}
      <div
        className={`bg-paper-deep mt-6 w-full overflow-hidden rounded-2xl ${coverUrl ? "" : "aspect-[16/9]"}`}
      >
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverUrl}
            alt=""
            width={coverImageWidth ?? undefined}
            height={coverImageHeight ?? undefined}
            className="mx-auto block h-auto max-h-[70vh] w-auto max-w-full"
          />
        ) : (
          <BlogCoverFallback topic={topic} />
        )}
      </div>

      <div className="mt-8">
        <BlogContentRenderer content={content} />
      </div>
    </CommunityDialog>
  );
}
