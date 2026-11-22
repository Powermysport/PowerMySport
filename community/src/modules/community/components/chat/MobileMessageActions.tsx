"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { BookmarkCheck, Copy, Pencil, Pin, RotateCcw, Smile, Trash2 } from "lucide-react";
import type { ConversationMessage } from "@/modules/community/types";
import { useDialogFocus } from "@/modules/community/hooks/useDialogFocus";
import { isWithinMessageEditWindow } from "../../utils/chatUtils";

type MobileMessageActionsProps = {
  message: ConversationMessage;
  profileUserId?: string;
  onClose: () => void;
  onCopy: (message: ConversationMessage) => void;
  onRetry: (message: ConversationMessage) => void;
  onEdit: (message: ConversationMessage) => void;
  onDelete: (message: ConversationMessage) => void;
  onMarkUnread?: (message: ConversationMessage) => void;
  /** Reacting and pinning were buttons that only closed this sheet. */
  onReact?: (message: ConversationMessage, emoji: string) => void;
  /** Only passed where the person may pin (a group they can post in). */
  onPin?: (message: ConversationMessage) => void;
};

const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

const rowCls =
  "text-ink hover:bg-paper-deep flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-base font-semibold transition-colors duration-200 disabled:opacity-50";
const iconCls =
  "bg-paper-deep text-ink-body flex h-9 w-9 shrink-0 items-center justify-center rounded-md";

/**
 * The bottom sheet a long press on a message opens on a phone. It is a modal
 * dialog, so it moves focus in, closes on Escape and returns focus; and every
 * row does what it says (React and Pin used to just close the sheet).
 */
export function MobileMessageActions({
  message,
  profileUserId,
  onClose,
  onCopy,
  onRetry,
  onEdit,
  onDelete,
  onMarkUnread,
  onReact,
  onPin,
}: MobileMessageActionsProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  useDialogFocus(true, sheetRef);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const isMine = message.senderId === profileUserId;
  const run = (action: () => void) => () => {
    action();
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="bg-ink/50 fixed inset-0 z-[220] flex items-end p-0 sm:hidden"
      onClick={onClose}
    >
      <motion.div
        ref={sheetRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Message options"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 28, stiffness: 260 }}
        className="bg-paper w-full rounded-t-2xl px-4 pb-6 pt-3 outline-none"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="bg-hairline mx-auto mb-3 h-1 w-10 rounded-sm" aria-hidden="true" />

        {!message.isDeleted && onReact ? (
          <div
            role="group"
            aria-label="React"
            className="border-hairline mb-2 flex items-center justify-between border-b pb-3"
          >
            <Smile size={18} className="text-ink-muted ml-2 shrink-0" aria-hidden="true" />
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-label={`React with ${emoji}`}
                onClick={run(() => onReact(message, emoji))}
                className="hover:bg-paper-deep flex h-11 w-11 items-center justify-center rounded-md text-2xl transition-colors duration-200"
              >
                {emoji}
              </button>
            ))}
          </div>
        ) : null}

        <div>
          {!message.isDeleted && (
            <button type="button" onClick={run(() => onCopy(message))} className={rowCls}>
              <span className={iconCls}>
                <Copy size={18} aria-hidden="true" />
              </span>
              Copy message
            </button>
          )}

          {!message.isDeleted && onPin && (
            <button type="button" onClick={run(() => onPin(message))} className={rowCls}>
              <span className={iconCls}>
                <Pin size={18} aria-hidden="true" />
              </span>
              Pin or unpin
            </button>
          )}

          {!isMine && !message.isDeleted && onMarkUnread && (
            <button type="button" onClick={run(() => onMarkUnread(message))} className={rowCls}>
              <span className={iconCls}>
                <BookmarkCheck size={18} aria-hidden="true" />
              </span>
              Mark as unread
            </button>
          )}

          {isMine && message.messageStatus === "FAILED" && (
            <button type="button" onClick={run(() => onRetry(message))} className={rowCls}>
              <span className={`${iconCls} text-power-orange-solid`}>
                <RotateCcw size={18} aria-hidden="true" />
              </span>
              Retry sending
            </button>
          )}

          {isMine && !message.isDeleted && message.messageStatus !== "FAILED" && (
            <button
              type="button"
              onClick={run(() => onEdit(message))}
              disabled={!isWithinMessageEditWindow(message.createdAt)}
              className={rowCls}
            >
              <span className={iconCls}>
                <Pencil size={18} aria-hidden="true" />
              </span>
              Edit message
            </button>
          )}

          {!message.isDeleted && (
            <button
              type="button"
              onClick={run(() => onDelete(message))}
              className="flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-base font-semibold text-red-700 transition-colors duration-200 hover:bg-red-50"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-red-50">
                <Trash2 size={18} aria-hidden="true" />
              </span>
              Delete message
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="border-hairline text-ink hover:bg-paper-deep mt-3 min-h-12 w-full rounded-md border bg-white text-base font-semibold transition-colors duration-200"
        >
          Cancel
        </button>
      </motion.div>
    </motion.div>
  );
}
