import { memo, useRef, useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertCircle,
  Check,
  CheckCheck,
  Copy,
  CornerUpLeft,
  FileText,
  Forward,
  ImageIcon,
  Pencil,
  Pin,
  RotateCcw,
  Smile,
  Trash2,
} from "lucide-react";
import type { ConversationMessage } from "@/modules/community/types";
import { VoiceMessagePlayer } from "./VoiceMessagePlayer";
import {
  getAvatarCharacter,
  getMessageTimestamp,
  isWithinMessageEditWindow,
} from "../../utils/chatUtils";
import EmojiPicker from "./EmojiPicker";

type MessageBubbleProps = {
  message: ConversationMessage;
  isOwnMessage: boolean;
  isGroupConversation: boolean;
  profileUserId?: string;
  onOpenMobileActions?: (message: ConversationMessage) => void;
  onRetry: (message: ConversationMessage) => void;
  onEdit: (message: ConversationMessage) => void;
  onDelete: (message: ConversationMessage) => void;
  onCopy: (message: ConversationMessage) => void;
  isCopied: boolean;
  isEditing: boolean;
  isMutating: boolean;
  onReact?: (message: ConversationMessage, emoji: string) => void;
  onReply?: (message: ConversationMessage) => void;
  /** Scrolls the quoted message into view when a quote is tapped. */
  onJumpToMessage?: (messageId: string) => void;
  onForward?: (message: ConversationMessage) => void;
  onPin?: (message: ConversationMessage) => void;
  onMarkUnread?: (message: ConversationMessage) => void;
  isPinned?: boolean;
  isSelectMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (messageId: string) => void;
  onClickName?: (message: ConversationMessage) => void;
};

/** Build the public S3/CDN URL for a chat image given its object key. */
function buildChatImageUrl(s3Key: string): string {
  const domain = process.env.NEXT_PUBLIC_CHAT_BUCKET_DOMAIN;
  if (!domain || !s3Key) return "";
  return `https://${domain}/${s3Key}`;
}

/** Human-readable size for a file card. */
function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Skeleton shown while an image is uploading (optimistic state). */
function ImageUploadingPlaceholder({ isOwn }: { isOwn: boolean }) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl ${isOwn ? "bg-orange-400/40" : "bg-paper-deep"}`}
      style={{ width: "100%", maxWidth: 240, aspectRatio: "4/3" }}
      aria-label="Uploading image…"
    >
      <div className="absolute inset-0 animate-pulse" />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
        <ImageIcon size={28} className={isOwn ? "text-orange-100/70" : "text-ink-muted"} />
        <span className={`text-xs font-medium ${isOwn ? "text-orange-100/80" : "text-ink-muted"}`}>
          Uploading…
        </span>
        <div className="h-1 w-20 overflow-hidden rounded-full bg-white/20">
          <div className="h-full w-3/4 origin-left animate-pulse rounded-full bg-white" />
        </div>
      </div>
    </div>
  );
}

/** The image content — renders once the upload is complete. */
function ImageMessageContent({
  src,
  width,
  height,
}: {
  src: string;
  width?: number | null;
  height?: number | null;
  isOwn: boolean;
}) {
  const aspectRatio = width && height && width > 0 && height > 0 ? width / height : 4 / 3;
  const maxDisplayWidth = 260;
  const displayWidth = Math.min(width ?? maxDisplayWidth, maxDisplayWidth);
  const displayHeight = Math.round(displayWidth / aspectRatio);

  if (!src) return null;

  return (
    <a
      href={src}
      target="_blank"
      rel="noopener noreferrer"
      className="focus:ring-power-orange/60 block overflow-hidden rounded-2xl focus:outline-none focus:ring-2"
      style={{ width: displayWidth, maxWidth: "100%", height: displayHeight }}
      aria-label="View full image"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt="Shared image"
        width={displayWidth}
        height={displayHeight}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover transition-opacity duration-300 hover:opacity-90"
        style={{ display: "block" }}
      />
    </a>
  );
}

export const MessageBubble = memo(function MessageBubble({
  message,
  isOwnMessage,
  isGroupConversation,
  profileUserId,
  onOpenMobileActions,
  onRetry,
  onEdit,
  onDelete,
  onCopy,
  isCopied,
  isEditing,
  isMutating,
  onReact,
  onReply,
  onJumpToMessage,
  onForward,
  onPin,
  isPinned,
  isSelectMode,
  isSelected,
  onToggleSelect,
  onClickName,
}: MessageBubbleProps) {
  const participantIds = Array.isArray(message.participantIds) ? message.participantIds : [];
  let otherParticipantId: string | undefined;
  for (const participantId of participantIds) {
    if (participantId !== profileUserId) {
      otherParticipantId = participantId;
      break;
    }
  }

  const isImageMessage = message.type === "IMAGE";
  const isFileMessage = message.type === "FILE";
  const isVoiceMessage = message.type === "VOICE";
  const isUploading = isImageMessage && message.messageStatus === "SENDING";
  const isFailed = message.messageStatus === "FAILED";

  const hasBeenSeenByOther = Boolean(
    isOwnMessage && otherParticipantId && message.readBy?.includes(otherParticipantId)
  );
  const hasBeenDeliveredToOther = Boolean(
    isOwnMessage && otherParticipantId && message.deliveredTo?.includes(otherParticipantId)
  );
  const canMutateMessage =
    !isImageMessage &&
    isOwnMessage &&
    !message.isDeleted &&
    message.messageStatus !== "FAILED" &&
    isWithinMessageEditWindow(message.createdAt);

  const bubbleShapeClass = isOwnMessage ? "rounded-2xl rounded-br-sm" : "rounded-2xl rounded-bl-sm";

  const canOpenMobileActions = (isOwnMessage && isFailed) || !message.isDeleted || canMutateMessage;

  const senderAvatarChar = getAvatarCharacter(message.senderDisplayName);
  const longPressTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showReactionPicker, setShowReactionPicker] = useState(false);

  const handleEmojiSelect = useCallback(
    (emoji: string) => {
      // No local echo: the server is the only thing that knows the real count
      // across participants, and it answers on the same socket round-trip.
      onReact?.(message, emoji);
      setShowReactionPicker(false);
    },
    [message, onReact]
  );

  const clearLongPressTimeout = useCallback(() => {
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current);
      longPressTimeoutRef.current = null;
    }
  }, []);

  const openMobileActions = useCallback(() => {
    if (!onOpenMobileActions || !canOpenMobileActions) return;
    onOpenMobileActions(message);
  }, [canOpenMobileActions, message, onOpenMobileActions]);

  const startLongPress = useCallback(() => {
    if (!onOpenMobileActions || !canOpenMobileActions) return;
    if (typeof window !== "undefined") {
      const isMobileViewport = window.matchMedia("(max-width: 639px)").matches;
      if (!isMobileViewport) return;
    }
    clearLongPressTimeout();
    longPressTimeoutRef.current = setTimeout(() => {
      openMobileActions();
      clearLongPressTimeout();
    }, 380);
  }, [canOpenMobileActions, clearLongPressTimeout, onOpenMobileActions, openMobileActions]);

  useEffect(() => {
    return () => clearLongPressTimeout();
  }, [clearLongPressTimeout]);

  const imageSrc = isImageMessage
    ? isUploading
      ? (message.localPreviewUrl ?? "")
      : buildChatImageUrl(message.content)
    : "";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className={`group/msg flex w-full gap-2 ${isFailed ? "opacity-80" : ""} ${isSelectMode ? "cursor-pointer" : ""}`}
      onClick={(e) => {
        if (isSelectMode) {
          e.stopPropagation();
          onToggleSelect?.(message.id);
        }
      }}
    >
      {/* Checkbox for Select Messages Mode */}
      {isSelectMode && (
        <div className={`mb-1 mt-auto flex shrink-0 items-center justify-center`}>
          <button
            onClick={() => onToggleSelect?.(message.id)}
            className={`flex h-5 w-5 items-center justify-center rounded-full border transition-colors ${
              isSelected
                ? "bg-power-orange-solid border-power-orange-solid text-white"
                : "border-[#d9d3c8] bg-white"
            }`}
          >
            {isSelected && <Check size={12} strokeWidth={3} />}
          </button>
        </div>
      )}

      {/* Bubble Wrapper */}
      {/* The id is the anchor a quoted-message tap scrolls to. */}
      <div
        id={`message-${message.id}`}
        className={`flex min-w-0 flex-1 gap-2 ${isOwnMessage ? "justify-end" : "justify-start"}`}
      >
        {/* Group avatar (other's messages) */}
        {!isOwnMessage && isGroupConversation && (
          <div
            onClick={onClickName ? () => onClickName(message) : undefined}
            className={`bg-paper-deep text-ink-body mb-1 mt-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-2 ring-white ${onClickName ? "cursor-pointer transition-opacity hover:opacity-80" : ""}`}
          >
            {senderAvatarChar}
          </div>
        )}

        {/* Avatar for DM other's messages */}
        {!isOwnMessage && !isGroupConversation && (
          <div className="bg-paper-deep text-ink-body mb-1 mt-auto inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-2 ring-white">
            {senderAvatarChar}
          </div>
        )}

        <div className="relative min-w-0 max-w-[82%] sm:max-w-[75%] md:max-w-[68%] lg:max-w-[62%]">
          <div
            className={`relative ${
              isImageMessage ? "p-1.5" : "px-3.5 py-2 sm:px-4 sm:py-2.5"
            } ${bubbleShapeClass} text-[15px] transition-colors ${
              isFailed ? "ring-2 ring-red-400/60" : ""
            } ${isOwnMessage ? "bg-wash text-ink" : "border-hairline text-ink border bg-white"}`}
            onTouchStart={startLongPress}
            onTouchEnd={clearLongPressTimeout}
            onTouchCancel={clearLongPressTimeout}
            onMouseDown={startLongPress}
            onMouseUp={clearLongPressTimeout}
            onMouseLeave={clearLongPressTimeout}
            onContextMenu={(event) => {
              if (typeof window !== "undefined") {
                const isMobileViewport = window.matchMedia("(max-width: 639px)").matches;
                if (isMobileViewport && canOpenMobileActions) {
                  event.preventDefault();
                  openMobileActions();
                }
              }
            }}
          >
            {/* Sender name */}
            {!isOwnMessage && (
              <div
                onClick={(e) => {
                  if (message.senderDisplayName !== "Anonymous" && onClickName) {
                    e.stopPropagation();
                    onClickName(message);
                  }
                }}
                className={`text-power-orange-solid mb-0.5 text-xs font-semibold ${isImageMessage ? "px-0.5" : ""} ${message.senderDisplayName !== "Anonymous" && onClickName ? "cursor-pointer hover:underline" : ""}`}
              >
                {message.senderDisplayName}
              </div>
            )}

            {/* ── Quoted message ── */}
            {message.replyTo ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onJumpToMessage?.(message.replyTo!.id);
                }}
                className={`mb-1.5 block w-full rounded-lg border-l-2 px-2 py-1 text-left text-xs leading-4 ${
                  isOwnMessage
                    ? "border-white/60 bg-white/15"
                    : "border-power-orange/60 bg-paper-deep"
                }`}
              >
                <span
                  className={`block font-semibold ${
                    isOwnMessage ? "text-white/90" : "text-power-orange-solid"
                  }`}
                >
                  {message.replyTo.senderDisplayName}
                </span>
                <span
                  className={`block truncate ${
                    isOwnMessage ? "text-white/75" : "text-ink-body"
                  } ${message.replyTo.isDeleted ? "italic opacity-70" : ""}`}
                >
                  {message.replyTo.content}
                </span>
              </button>
            ) : null}

            {/* ── Image message ── */}
            {isImageMessage ? (
              isUploading ? (
                <ImageUploadingPlaceholder isOwn={isOwnMessage} />
              ) : message.isDeleted ? (
                <div className="px-2 py-1 text-sm italic leading-5 opacity-60">Image deleted</div>
              ) : (
                <>
                  <ImageMessageContent
                    src={imageSrc}
                    width={message.metadata?.width}
                    height={message.metadata?.height}
                    isOwn={isOwnMessage}
                  />
                  {message.metadata?.caption && !message.isDeleted && (
                    <div className="mt-1.5 whitespace-pre-wrap px-0.5 pb-0.5 text-sm leading-5 [overflow-wrap:anywhere]">
                      {message.metadata.caption}
                    </div>
                  )}
                </>
              )
            ) : isFileMessage ? (
              /* ── File attachment ── */
              message.isDeleted ? (
                <div className="px-2 py-1 text-sm italic leading-5 opacity-60">File deleted</div>
              ) : (
                <a
                  href={buildChatImageUrl(message.content)}
                  target="_blank"
                  rel="noopener noreferrer"
                  // `download` names the saved file after the original rather
                  // than the generated S3 key.
                  download={message.metadata?.fileName || undefined}
                  onClick={(event) => event.stopPropagation()}
                  className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition ${
                    isOwnMessage ? "hover:bg-white/20" : "hover:bg-paper-deep"
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      isOwnMessage ? "bg-white/25" : "bg-paper-deep"
                    }`}
                  >
                    <FileText size={17} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      {message.metadata?.fileName || "Attachment"}
                    </span>
                    <span className="block text-xs opacity-70">
                      {formatFileSize(message.metadata?.fileSize) || "Download"}
                    </span>
                  </span>
                </a>
              )
            ) : isVoiceMessage ? (
              /* ── Voice note ── */
              message.isDeleted ? (
                <div className="px-2 py-1 text-sm italic leading-5 opacity-60">
                  Voice message deleted
                </div>
              ) : (
                <VoiceMessagePlayer
                  src={buildChatImageUrl(message.content)}
                  durationMs={message.metadata?.durationMs}
                  waveform={message.metadata?.waveform}
                  isOwnMessage={isOwnMessage}
                />
              )
            ) : (
              /* ── Text message ── */
              <div
                className={`whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere] ${
                  message.isDeleted ? "italic opacity-60" : ""
                }`}
              >
                {message.isDeleted ? "This message was deleted" : message.content}
              </div>
            )}

            {/* ── Meta row: timestamp + receipts ── */}
            <div
              className={`mt-0.5 flex flex-wrap items-center gap-1 text-xs ${
                isOwnMessage ? "justify-end text-orange-400/80" : "text-ink-muted justify-start"
              } ${isImageMessage ? "px-0.5" : ""}`}
            >
              {message.isEdited && !message.isDeleted && (
                <span className="opacity-70">(edited)</span>
              )}
            </div>

            {/* Reactions */}
            {message.reactions && message.reactions.length > 0 && (
              <div
                className={`absolute -bottom-3 ${isOwnMessage ? "left-1" : "right-1"} z-10 flex flex-wrap items-center gap-1`}
              >
                {message.reactions.map((reaction) => (
                  <button
                    key={reaction.emoji}
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onReact?.(message, reaction.emoji);
                    }}
                    title={reaction.reactedByMe ? "Remove your reaction" : "React with this"}
                    className={`flex h-6 items-center gap-0.5 rounded-full border px-1.5 text-xs transition ${
                      reaction.reactedByMe
                        ? "border-power-orange/50 text-power-orange-solid bg-wash"
                        : "border-hairline text-ink-body hover:bg-paper-deep bg-white"
                    }`}
                  >
                    <span>{reaction.emoji}</span>
                    {reaction.count > 1 ? (
                      <span className="font-semibold">{reaction.count}</span>
                    ) : null}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Timestamp below bubble */}
          <div
            className={`text-ink-muted mt-1.5 flex items-center gap-1.5 text-xs ${isOwnMessage ? "justify-end pr-1" : "justify-start pl-1"}`}
          >
            {isPinned && <Pin size={10} className="text-power-orange-solid fill-power-orange" />}
            <span className="tabular-nums">{getMessageTimestamp(message.createdAt)}</span>

            {/* Delivery status moved next to time */}
            {isOwnMessage &&
              (isFailed ? (
                <button
                  type="button"
                  onClick={() => onRetry(message)}
                  className="-my-3 inline-flex min-h-11 items-center gap-1 py-3 font-semibold text-red-700 underline decoration-red-700/40 underline-offset-2 hover:decoration-red-700"
                >
                  <AlertCircle size={14} strokeWidth={2.2} aria-hidden="true" />
                  Not sent. Retry
                </button>
              ) : message.messageStatus === "SENDING" ? (
                <span className="opacity-70">
                  <RotateCcw size={10} className="animate-spin" />
                </span>
              ) : hasBeenSeenByOther ? (
                <span className="text-power-orange-solid">
                  <CheckCheck size={13} strokeWidth={2.2} />
                </span>
              ) : hasBeenDeliveredToOther ? (
                <span className="opacity-80">
                  <CheckCheck size={13} strokeWidth={2.2} />
                </span>
              ) : (
                <span className="opacity-80">
                  <Check size={12} strokeWidth={2.2} />
                </span>
              ))}
          </div>

          <div
            className={`absolute hidden items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover/msg:opacity-100 sm:flex ${
              isOwnMessage
                ? "left-0 top-1/2 -translate-x-full -translate-y-1/2 pr-1"
                : "right-0 top-1/2 -translate-y-1/2 translate-x-full pl-1"
            }`}
          >
            <div
              className={`border-hairline flex items-center gap-0.5 rounded-xl border bg-white px-1 py-0.5 ${isOwnMessage ? "flex-row-reverse" : "flex-row"}`}
            >
              {/* React */}
              {!message.isDeleted && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowReactionPicker(!showReactionPicker)}
                    className="text-ink-muted hover:bg-paper-deep hover:text-ink-body flex h-7 w-7 items-center justify-center rounded-lg transition"
                    title="React"
                    aria-label="React"
                    aria-expanded={showReactionPicker}
                  >
                    <Smile size={14} />
                  </button>
                  <AnimatePresence>
                    {showReactionPicker && (
                      <EmojiPicker
                        onSelect={handleEmojiSelect}
                        onClose={() => setShowReactionPicker(false)}
                        alignRight={isOwnMessage}
                      />
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Reply */}
              {!message.isDeleted && onReply && (
                <button
                  onClick={() => onReply(message)}
                  className="text-ink-muted hover:bg-paper-deep hover:text-ink-body flex h-7 w-7 items-center justify-center rounded-lg transition"
                  title="Reply"
                  aria-label="Reply"
                >
                  <CornerUpLeft size={14} />
                </button>
              )}

              {/* Copy */}
              {!message.isDeleted && !isImageMessage && (
                <button
                  onClick={() => onCopy(message)}
                  className="text-ink-muted hover:bg-paper-deep hover:text-ink-body flex h-7 w-7 items-center justify-center rounded-lg transition"
                  title={isCopied ? "Copied!" : "Copy"}
                >
                  {isCopied ? <Check size={14} className="text-turf-green" /> : <Copy size={14} />}
                </button>
              )}

              {/* Forward */}
              {!message.isDeleted && (
                <button
                  onClick={() => onForward?.(message)}
                  className="text-ink-muted hover:bg-paper-deep hover:text-ink-body flex h-7 w-7 items-center justify-center rounded-lg transition"
                  title="Forward"
                  aria-label="Forward"
                >
                  <Forward size={14} />
                </button>
              )}

              {/* Pin */}
              {!message.isDeleted && (
                <button
                  onClick={() => onPin?.(message)}
                  className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
                    isPinned
                      ? "text-power-orange-solid bg-wash hover:bg-wash"
                      : "text-ink-muted hover:bg-paper-deep hover:text-ink-body"
                  }`}
                  title={isPinned ? "Unpin" : "Pin"}
                >
                  <Pin size={14} className={isPinned ? "fill-power-orange" : ""} />
                </button>
              )}

              {/* Retry */}
              {isOwnMessage && isFailed && (
                <button
                  onClick={() => onRetry(message)}
                  className="text-power-orange-solid hover:bg-wash flex h-7 w-7 items-center justify-center rounded-lg transition"
                  title="Retry"
                  aria-label="Retry"
                >
                  <RotateCcw size={14} />
                </button>
              )}

              {/* Edit */}
              {canMutateMessage && (
                <button
                  onClick={() => onEdit(message)}
                  disabled={isMutating}
                  className="text-ink-muted hover:bg-paper-deep hover:text-ink-body flex h-7 w-7 items-center justify-center rounded-lg transition disabled:opacity-50"
                  title={isEditing ? "Editing…" : "Edit"}
                >
                  <Pencil size={14} />
                </button>
              )}

              {/* Delete */}
              {!message.isDeleted && (
                <button
                  onClick={() => onDelete(message)}
                  disabled={isMutating}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                  title="Delete"
                  aria-label="Delete"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
});
