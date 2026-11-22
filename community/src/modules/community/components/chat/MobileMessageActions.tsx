import { motion } from "framer-motion";
import { Copy, RotateCcw, Pencil, Trash2, Smile, Pin, BookmarkCheck } from "lucide-react";
import type { ConversationMessage } from "@/modules/community/types";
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
};

export function MobileMessageActions({
  message,
  profileUserId,
  onClose,
  onCopy,
  onRetry,
  onEdit,
  onDelete,
  onMarkUnread,
}: MobileMessageActionsProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="bg-ink/40 fixed inset-0 z-[60] flex items-end p-0 sm:hidden"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 25, stiffness: 200 }}
        className="w-full rounded-t-[32px] border-t border-white/60 bg-white px-5 pb-8 pt-4 supports-[backdrop-filter]:bg-white"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Drag handle */}
        <div className="bg-paper-deep/60 mx-auto mb-5 h-1.5 w-12 rounded-full shadow-inner" />

        <p className="text-ink-muted mb-1 text-sm font-semibold">Message Options</p>

        <div className="mt-4 space-y-3">
          {/* React */}
          {!message.isDeleted && (
            <button
              onClick={onClose}
              className="text-ink flex w-full items-center gap-3.5 rounded-2xl bg-white px-5 py-3.5 text-[15px] font-semibold transition hover:bg-white active:scale-[0.98]"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-yellow-100 text-yellow-600">
                <Smile size={18} strokeWidth={2.5} />
              </div>
              React
            </button>
          )}

          {/* Copy */}
          {!message.isDeleted && (
            <button
              onClick={() => {
                onCopy(message);
                onClose();
              }}
              className="text-ink flex w-full items-center gap-3.5 rounded-2xl bg-white px-5 py-3.5 text-[15px] font-semibold transition hover:bg-white active:scale-[0.98]"
            >
              <div className="bg-paper-deep text-ink-body flex h-9 w-9 items-center justify-center rounded-full">
                <Copy size={18} strokeWidth={2.5} />
              </div>
              Copy message
            </button>
          )}

          {/* Pin */}
          {!message.isDeleted && (
            <button
              onClick={onClose}
              className="text-ink flex w-full items-center gap-3.5 rounded-2xl bg-white px-5 py-3.5 text-[15px] font-semibold transition hover:bg-white active:scale-[0.98]"
            >
              <div className="bg-paper-deep text-ink flex h-9 w-9 items-center justify-center rounded-md">
                <Pin size={18} strokeWidth={2.5} />
              </div>
              Pin message
            </button>
          )}

          {/* Mark as unread */}
          {message.senderId !== profileUserId && !message.isDeleted && (
            <button
              onClick={() => {
                onMarkUnread?.(message);
                onClose();
              }}
              className="text-ink flex w-full items-center gap-3.5 rounded-2xl bg-white px-5 py-3.5 text-[15px] font-semibold transition hover:bg-white active:scale-[0.98]"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-green-100 text-green-600">
                <BookmarkCheck size={18} strokeWidth={2.5} />
              </div>
              Mark as unread
            </button>
          )}

          {/* Retry */}
          {message.senderId === profileUserId && message.messageStatus === "FAILED" && (
            <button
              onClick={() => {
                onRetry(message);
                onClose();
              }}
              className="text-ink flex w-full items-center gap-3.5 rounded-2xl bg-white px-5 py-3.5 text-[15px] font-semibold transition hover:bg-white active:scale-[0.98]"
            >
              <div className="text-power-orange-solid bg-wash flex h-9 w-9 items-center justify-center rounded-full">
                <RotateCcw size={18} strokeWidth={2.5} />
              </div>
              Retry sending
            </button>
          )}

          {/* Edit & Delete */}
          {message.senderId === profileUserId &&
            !message.isDeleted &&
            message.messageStatus !== "FAILED" && (
              <button
                onClick={() => {
                  onEdit(message);
                  onClose();
                }}
                disabled={!isWithinMessageEditWindow(message.createdAt)}
                className="text-ink flex w-full items-center gap-3.5 rounded-2xl bg-white px-5 py-3.5 text-[15px] font-semibold transition hover:bg-white active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100"
              >
                <div className="bg-paper-deep text-ink-body flex h-9 w-9 items-center justify-center rounded-full">
                  <Pencil size={18} strokeWidth={2.5} />
                </div>
                Edit message
              </button>
            )}

          {/* Delete */}
          {!message.isDeleted && (
            <button
              onClick={() => {
                onDelete(message);
                onClose();
              }}
              className="flex w-full items-center gap-3.5 rounded-2xl bg-red-50/80 px-5 py-3.5 text-[15px] font-semibold text-red-600 transition hover:bg-red-50 active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-red-100/80 text-red-600">
                <Trash2 size={18} strokeWidth={2.5} />
              </div>
              Delete message
            </button>
          )}
        </div>

        <button
          onClick={onClose}
          className="bg-paper-deep/60 text-ink-body hover:bg-paper-deep mt-5 w-full rounded-2xl px-4 py-4 text-[15px] font-semibold transition active:scale-[0.98]"
        >
          Cancel
        </button>
      </motion.div>
    </motion.div>
  );
}
