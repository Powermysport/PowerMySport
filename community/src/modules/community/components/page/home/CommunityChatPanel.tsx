"use client";

import {
  ArrowUp,
  Check,
  ChevronLeft,
  Loader2,
  Megaphone,
  Mic,
  MoreVertical,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Pencil,
  Pin,
  RotateCcw,
  Smile,
  Square,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { MessageBubble } from "@/modules/community/components/chat/MessageBubble";
import EmojiPicker from "@/modules/community/components/chat/EmojiPicker";
import CommunityChatEmptyState from "@/modules/community/components/page/home/CommunityChatEmptyState";
import ChatHeaderMenu from "@/modules/community/components/chat/ChatHeaderMenu";
import ConversationSearchBar from "@/modules/community/components/chat/ConversationSearchBar";
import ConfirmActionModal from "@/modules/community/components/chat/ConfirmActionModal";
import type { CommunityPageViewModel } from "@/modules/community/hooks/useCommunityPage";
import { useRef, useEffect, useLayoutEffect, useCallback, useState, useMemo } from "react";
import { getCommunitySocket } from "@/lib/realtime/socket";
import { formatLastSeen } from "@/modules/community/utils/chatUtils";

type Props = { page: CommunityPageViewModel };

/** The server rejects a message over this (CommunityMessage maxlength). */
const MESSAGE_MAX = 2000;

/** Touch keyboards have no Shift, so Enter has to be a line break there. */
const isTouchInput = () =>
  typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

export default function CommunityChatPanel({ page }: Props) {
  const {
    workspaceView,
    selectedConversationPhotoUrl,
    selectedConversationDisplayName,
    selectedConversationAvatarChar,
    selectedConversation,
    setIsConversationSidebarOpen,
    setSidebarMode,
    setWorkspaceView,
    showGroupMembersPanel,
    setShowGroupMembersPanel,
    selectedConversationIsPending,
    selectedConversationNeedsMyApproval,
    handleAcceptRequest,
    handleRejectRequest,
    messages,
    profile,
    setMobileActionMessageId,
    retryFailedMessage,
    handleBeginEditMessage,
    handleDeleteMessage,
    handleCopyMessage,
    copiedMessageId,
    editingMessageId,
    isMutatingMessageId,
    messagesEndRef,
    editingMessageDraft,
    setEditingMessageDraft,
    handleSaveEditedMessage,
    handleCancelEditMessage,
    newMessage,
    replyingTo,
    handleReactToMessage,
    setReplyingTo,
    setNewMessage,
    canSendSelectedConversationMessage,
    isSending,
    handleSendMessage,
    handleSendImageMessage,
    isUploadingImage,
    pendingImageFile,
    setPendingImageFile,
    imageInputRef,
    handleSendAttachment,
    isRecording,
    toggleVoiceRecording,
    hasMoreMessages,
    isLoadingMoreMessages,
    isLoadingMessages,
    loadMoreMessages,
    typingUsers,
    scrollContainerRef,
    showChatDetailsSidebar,
    setShowChatDetailsSidebar,
    showEmojiPicker,
    setShowEmojiPicker,
    handleMarkAllAsRead,
    handleMarkConversationAsUnread,
    pinGroupMessage,
    selectedConversationPinnedId,
    setForwardingMessages,
    setSelectChatsMode,
    pinnedConversationIds,
    handleTogglePinConversation,
    mutedConversationIds,
    handleToggleMuteConversation,
    handleToggleConversationBlock,
    isTogglingBlockUser,
    selectedConversationIsBlocked,
    handleOpenReportModal,
    handleClearChat,
    handleDeleteChat,
  } = page;

  const previousScrollHeightRef = useRef<number>(0);
  const previousScrollTopRef = useRef<number>(0);
  const typingEmitTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [textareaRows, setTextareaRows] = useState(1);
  const lastTypingEmitRef = useRef(0);

  // createObjectURL was called in render for the image preview, so every
  // keystroke minted a new blob URL that was never released.
  const pendingPreviewUrl = useMemo(
    () => (pendingImageFile ? URL.createObjectURL(pendingImageFile) : null),
    [pendingImageFile]
  );
  useEffect(() => {
    return () => {
      if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    };
  }, [pendingPreviewUrl]);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const headerMenuRef = useRef<HTMLDivElement>(null);

  const [isMessageSelectionMode, setIsMessageSelectionMode] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>([]);
  const [firstUnreadMessageId, setFirstUnreadMessageId] = useState<string | null>(null);

  // Search state
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchMatchIndex, setSearchMatchIndex] = useState(0);

  // Confirm modal state
  type ConfirmAction = "block" | "clear" | "delete" | null;
  const [pendingConfirmAction, setPendingConfirmAction] = useState<ConfirmAction>(null);

  const currentConversationIdRef = useRef<string | null>(null);
  const lastMessageIdRef = useRef<string | null>(null);
  const hasCalculatedUnreadRef = useRef<string | null>(null);

  // Reset first unread + search when changing conversation
  useEffect(() => {
    setFirstUnreadMessageId(null);
    hasCalculatedUnreadRef.current = null;
    setIsSearchOpen(false);
    setSearchQuery("");
    setSearchMatchIndex(0);
  }, [selectedConversation?.id]);

  // Search match IDs (TEXT messages only, not deleted)
  const searchMatchIds = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return messages
      .filter((m) => m.type === "TEXT" && !m.isDeleted && m.content.toLowerCase().includes(q))
      .map((m) => m.id);
  }, [messages, searchQuery]);

  // Reset index when query changes
  useEffect(() => {
    setSearchMatchIndex(0);
  }, [searchQuery]);

  // Scroll to current search match
  useEffect(() => {
    if (searchMatchIds.length === 0) return;
    const id = searchMatchIds[searchMatchIndex];
    if (!id) return;
    document.getElementById(`msg-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [searchMatchIndex, searchMatchIds]);

  const handleSearchNext = useCallback(() => {
    if (searchMatchIds.length === 0) return;
    setSearchMatchIndex((prev) => (prev + 1) % searchMatchIds.length);
  }, [searchMatchIds.length]);

  const handleSearchPrev = useCallback(() => {
    if (searchMatchIds.length === 0) return;
    setSearchMatchIndex((prev) => (prev - 1 + searchMatchIds.length) % searchMatchIds.length);
  }, [searchMatchIds.length]);

  // Find the first unread message ONLY ONCE per conversation
  useEffect(() => {
    if (
      messages.length > 0 &&
      profile?.userId &&
      selectedConversation?.id &&
      messages[0].conversationId === selectedConversation.id && // Ensure messages match current chat
      hasCalculatedUnreadRef.current !== selectedConversation.id
    ) {
      const firstUnread = messages.find(
        (m) => m.senderId !== profile.userId && !m.readBy?.includes(profile.userId)
      );
      if (firstUnread) {
        setFirstUnreadMessageId(firstUnread.id);
      }
      hasCalculatedUnreadRef.current = selectedConversation.id;
    }
  }, [messages, profile?.userId, selectedConversation?.id]);

  // Preserve scroll position when prepending older messages, and auto-scroll to bottom
  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    if (isLoadingMoreMessages) {
      const currentHeight = container.scrollHeight;
      if (currentHeight > previousScrollHeightRef.current) {
        const heightDifference = currentHeight - previousScrollHeightRef.current;
        container.scrollTop = previousScrollTopRef.current + heightDifference;
      }
      return;
    }

    const messagesMatchConversation =
      messages.length === 0 || messages[0].conversationId === selectedConversation?.id;
    if (!messagesMatchConversation) return;

    const isNewConversation = currentConversationIdRef.current !== selectedConversation?.id;
    const lastMessageId = messages.length > 0 ? messages[messages.length - 1].id : null;
    const isNewMessage = lastMessageId !== lastMessageIdRef.current;

    if (isNewConversation || isNewMessage) {
      const isAtBottom =
        container.scrollHeight - container.scrollTop - container.clientHeight < 250;
      const isMyMessage =
        messages.length > 0 && messages[messages.length - 1].senderId === profile?.userId;

      if (isNewConversation || isAtBottom || isMyMessage) {
        container.scrollTop = container.scrollHeight;
      }

      currentConversationIdRef.current = selectedConversation?.id || null;
      lastMessageIdRef.current = lastMessageId;
    }
  }, [messages, isLoadingMoreMessages, selectedConversation?.id, profile?.userId]);

  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container) return;
    previousScrollHeightRef.current = container.scrollHeight;
    previousScrollTopRef.current = container.scrollTop;
    if (container.scrollTop < 100 && hasMoreMessages && !isLoadingMoreMessages) {
      void loadMoreMessages();
    }
  };

  const handleSend = () => {
    if (typingEmitTimeoutRef.current) clearTimeout(typingEmitTimeoutRef.current);
    const socket = getCommunitySocket();
    if (selectedConversation) {
      socket.emit("community:typingStop", {
        conversationId: selectedConversation.id,
      });
    }
    if (pendingImageFile) {
      void handleSendImageMessage(pendingImageFile, newMessage.trim());
      setPendingImageFile(null);
    } else {
      handleSendMessage();
    }
    setTextareaRows(1);
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  const handleMessageChange = useCallback(
    (val: string) => {
      setNewMessage(val);

      const lineCount = (val.match(/\n/g) || []).length + 1;
      setTextareaRows(Math.min(lineCount, 5));

      if (!selectedConversation) return;
      const socket = getCommunitySocket();
      if (val.trim().length > 0) {
        // One event per 1.5 seconds, not one per keystroke.
        if (Date.now() - lastTypingEmitRef.current > 1500) {
          lastTypingEmitRef.current = Date.now();
          socket.emit("community:typingStart", {
            conversationId: selectedConversation.id,
          });
        }
        if (typingEmitTimeoutRef.current) clearTimeout(typingEmitTimeoutRef.current);
        typingEmitTimeoutRef.current = setTimeout(() => {
          socket.emit("community:typingStop", {
            conversationId: selectedConversation.id,
          });
        }, 2000);
      } else {
        socket.emit("community:typingStop", {
          conversationId: selectedConversation.id,
        });
      }
    },
    [setNewMessage, selectedConversation]
  );

  const handleEmojiSelect = useCallback(
    (emoji: string) => {
      setNewMessage((prev: string) => prev + emoji);
      setShowEmojiPicker(false);
      textareaRef.current?.focus();
    },
    [setNewMessage, setShowEmojiPicker]
  );

  const currentlyTypingUsers = selectedConversation
    ? typingUsers[selectedConversation.id] || []
    : [];
  const isSomeoneTyping = currentlyTypingUsers.length > 0;
  const isGroup = selectedConversation?.conversationType === "GROUP";

  // The typing bubble sits below the last message. If the reader is following
  // the conversation, bring it into view; if they scrolled up, leave them be.
  useEffect(() => {
    if (!isSomeoneTyping) return;
    const container = scrollContainerRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    if (distanceFromBottom < 160) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [isSomeoneTyping, scrollContainerRef, messagesEndRef]);

  // The group's shared pin, with the local mirror taking precedence so the
  // banner reacts to this user's own pin before the conversation refetches.
  const pinnedMessageId =
    selectedConversationPinnedId ?? selectedConversation?.group?.pinnedMessageId ?? null;
  const isAnnouncementGroup = selectedConversation?.group?.postPolicy === "ADMIN_ONLY";
  // The server computes this; an announcement group offers the pin control
  // only to admins, and an ordinary group offers it to anyone who can post.
  const canPinInGroup = selectedConversation?.group?.canPost !== false;
  const hasContent = newMessage.trim().length > 0 || !!pendingImageFile;

  // Last seen for DM
  const lastSeenText =
    !isGroup && selectedConversation?.otherParticipant?.lastSeenAt
      ? formatLastSeen(selectedConversation.otherParticipant.lastSeenAt)
      : null;

  // Empty state — no conversation selected
  if (!selectedConversation) {
    return (
      <div
        className={`h-full min-h-0 min-w-0 flex-col overflow-hidden ${workspaceView === "CHAT" ? "flex" : "hidden md:flex"}`}
      >
        <CommunityChatEmptyState
          onBack={() => {
            setIsConversationSidebarOpen(true);
            setSidebarMode("INBOX");
            setWorkspaceView("DIRECTORY");
          }}
        />
      </div>
    );
  }

  return (
    <motion.section
      className={`chat-bg relative h-full min-h-0 min-w-0 flex-col overflow-hidden ${workspaceView === "CHAT" ? "flex" : "hidden md:flex"}`}
    >
      {/* ── Header ── */}
      <div className="border-hairline z-20 shrink-0 border-b bg-white px-3 py-2.5 supports-[backdrop-filter]:bg-white sm:px-4">
        <div className="flex items-center gap-3">
          {/* Back button (mobile only) */}
          <button
            onClick={() => {
              setIsConversationSidebarOpen(true);
              setSidebarMode("INBOX");
              setWorkspaceView("DIRECTORY");
            }}
            className="text-ink-body hover:bg-paper-deep active:bg-paper-deep inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md transition md:hidden"
            aria-label="Back"
          >
            <ChevronLeft size={22} strokeWidth={2.5} />
          </button>

          {/* Clickable Avatar + Name */}
          <button
            type="button"
            onClick={() => setShowChatDetailsSidebar(!showChatDetailsSidebar)}
            aria-expanded={showChatDetailsSidebar}
            aria-label={`Details for ${selectedConversationDisplayName}`}
            className="flex min-w-0 flex-1 items-center gap-3 text-left transition hover:opacity-80"
          >
            <div className="bg-paper-deep text-ink-body inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-semibold ring-2 ring-white">
              {selectedConversationPhotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selectedConversationPhotoUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                selectedConversationAvatarChar
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="text-ink truncate text-base font-semibold leading-tight">
                {selectedConversationDisplayName}
              </h2>
              <p className="text-ink-muted mt-0.5 text-sm">
                {lastSeenText ? (
                  <span className="text-ink-body">{lastSeenText}</span>
                ) : isGroup ? (
                  "Group chat"
                ) : (
                  "Direct message"
                )}
              </p>
            </div>
          </button>

          {/* Right actions */}
          <div className="relative flex shrink-0 items-center gap-0.5">
            {isGroup && (
              <button
                onClick={() => setShowGroupMembersPanel(!showGroupMembersPanel)}
                className="text-ink-body hover:bg-paper-deep active:bg-paper-deep inline-flex h-11 w-11 items-center justify-center rounded-md transition"
                aria-label={showGroupMembersPanel ? "Hide members" : "Show members"}
              >
                {showGroupMembersPanel ? (
                  <PanelRightClose size={18} />
                ) : (
                  <PanelRightOpen size={18} />
                )}
              </button>
            )}

            {/* Three-dot menu */}
            <button
              type="button"
              data-chat-menu-trigger
              onClick={() => setShowHeaderMenu((prev) => !prev)}
              className="text-ink-body hover:bg-paper-deep inline-flex h-11 w-11 items-center justify-center rounded-md transition-colors duration-200"
              aria-label="More options"
              aria-haspopup="menu"
              aria-expanded={showHeaderMenu}
            >
              <MoreVertical size={18} />
            </button>

            {/* Header dropdown menu */}
            <AnimatePresence>
              {showHeaderMenu && (
                <ChatHeaderMenu
                  menuRef={headerMenuRef}
                  isGroup={isGroup}
                  isMessageSelectionMode={isMessageSelectionMode}
                  isMuted={mutedConversationIds.includes(selectedConversation.id)}
                  isFavourited={pinnedConversationIds.includes(selectedConversation.id)}
                  isBlocked={selectedConversationIsBlocked}
                  isTogglingBlockUser={isTogglingBlockUser}
                  onClose={() => setShowHeaderMenu(false)}
                  onViewInfo={() => setShowChatDetailsSidebar(true)}
                  onToggleSearch={() => setIsSearchOpen((prev) => !prev)}
                  onMarkAllAsRead={handleMarkAllAsRead}
                  onToggleSelectMessages={() => {
                    setIsMessageSelectionMode((prev) => !prev);
                    if (isMessageSelectionMode) setSelectedMessageIds([]);
                  }}
                  onToggleMute={() => handleToggleMuteConversation(selectedConversation.id)}
                  onToggleFavourite={() => handleTogglePinConversation(selectedConversation.id)}
                  onBlock={() => setPendingConfirmAction("block")}
                  onReport={() =>
                    handleOpenReportModal(
                      isGroup ? "GROUP" : "MESSAGE",
                      isGroup
                        ? (selectedConversation.group?.id ?? selectedConversation.id)
                        : selectedConversation.id
                    )
                  }
                  onClearChat={() => setPendingConfirmAction("clear")}
                  onDeleteChat={() => setPendingConfirmAction("delete")}
                />
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Pending request banner */}
        <AnimatePresence>
          {selectedConversationIsPending && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="mt-2.5 overflow-hidden"
            >
              <div className="bg-wash rounded-lg border border-transparent px-3.5 py-2.5">
                {selectedConversationNeedsMyApproval ? (
                  <>
                    <p className="text-ink text-sm font-semibold">Message request</p>
                    <p className="text-ink mt-0.5 text-sm">
                      Do you want to accept this conversation request?
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <button
                        onClick={handleAcceptRequest}
                        className="bg-power-orange-solid min-h-11 rounded-md px-5 text-sm font-semibold text-white transition active:scale-[0.98]"
                      >
                        Accept
                      </button>
                      <button
                        onClick={handleRejectRequest}
                        className="border-hairline text-ink-body hover:bg-paper-deep min-h-11 rounded-md border bg-white px-5 text-sm font-semibold transition active:scale-[0.98]"
                      >
                        Decline
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="text-ink text-sm font-medium">
                    Request sent. You can still message while waiting for a reply.
                  </p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Search Bar */}
      <AnimatePresence>
        {isSearchOpen && (
          <ConversationSearchBar
            query={searchQuery}
            matchCount={searchMatchIds.length}
            currentMatchIndex={searchMatchIndex}
            onChange={(q) => setSearchQuery(q)}
            onClose={() => {
              setIsSearchOpen(false);
              setSearchQuery("");
              setSearchMatchIndex(0);
            }}
            onNext={handleSearchNext}
            onPrev={handleSearchPrev}
          />
        )}
      </AnimatePresence>

      {/* Pinned Message Banner */}
      <AnimatePresence>
        {selectedConversation && pinnedMessageId && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-hairline bg-paper-deep/60 z-10 shrink-0 overflow-hidden border-b"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <Pin size={12} className="text-power-orange-solid fill-power-orange shrink-0" />
                <p className="text-ink-body truncate text-xs font-medium">
                  <span className="text-power-orange-solid mr-1 font-semibold">Pinned:</span>
                  {messages.find((m) => m.id === pinnedMessageId)?.content || "Pinned message"}
                </p>
              </div>
              {canPinInGroup ? (
                <button
                  type="button"
                  onClick={() => void pinGroupMessage(pinnedMessageId)}
                  aria-label="Unpin message for everyone"
                  title="Unpin message for everyone"
                  className="text-ink-muted hover:bg-paper-deep hover:text-ink flex h-11 w-11 shrink-0 items-center justify-center rounded-md transition-colors duration-200"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Messages area ────────────────────────────────────────── */}
      <div
        ref={scrollContainerRef}
        role="log"
        aria-label="Messages"
        aria-busy={isLoadingMessages}
        onScroll={handleScroll}
        className="min-h-0 flex-1 space-y-1 overflow-y-auto overflow-x-hidden px-3 pb-4 pt-4 sm:px-4 sm:pt-5"
      >
        {/* Load more spinner */}
        <AnimatePresence>
          {isLoadingMoreMessages && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex justify-center py-3"
            >
              <div className="border-hairline text-ink-muted flex items-center gap-2 rounded-md border bg-white px-4 py-1.5 text-xs font-medium">
                <Loader2 className="text-power-orange-solid h-3.5 w-3.5 animate-spin" />
                Loading older messages…
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Message list */}
        {messages.map((message, index) => {
          const prevMessage = messages[index - 1];
          const showDateSeparator =
            !prevMessage ||
            new Date(message.createdAt).toDateString() !==
              new Date(prevMessage.createdAt).toDateString();

          const isFirstUnread = message.id === firstUnreadMessageId;

          const isSearchMatch = isSearchOpen && searchMatchIds.includes(message.id);
          const isActiveSearchMatch =
            isSearchOpen && searchMatchIds[searchMatchIndex] === message.id;

          return (
            <div
              key={message.id}
              id={`msg-${message.id}`}
              className={
                isActiveSearchMatch
                  ? "ring-power-orange/50 rounded-2xl ring-2 ring-offset-1 transition-all"
                  : isSearchMatch
                    ? "rounded-2xl ring-1 ring-[#d9d3c8] ring-offset-1 transition-all"
                    : undefined
              }
            >
              {showDateSeparator && (
                <div className="flex items-center gap-3 py-3">
                  <div className="bg-hairline h-px flex-1" />
                  <span className="border-hairline text-ink-muted shrink-0 rounded-md border bg-white px-3 py-1 text-xs font-semibold tracking-wide">
                    {new Date(message.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "long",
                      year:
                        new Date(message.createdAt).getFullYear() !== new Date().getFullYear()
                          ? "numeric"
                          : undefined,
                    })}
                  </span>
                  <div className="bg-hairline h-px flex-1" />
                </div>
              )}
              {isFirstUnread && (
                <div className="flex items-center gap-3 py-2">
                  <div className="bg-hairline h-px flex-1" />
                  <span className="text-power-orange-solid bg-wash shrink-0 rounded-md border border-transparent px-3 py-1 text-xs font-semibold tracking-wide">
                    New messages
                  </span>
                  <div className="bg-hairline h-px flex-1" />
                </div>
              )}
              <MessageBubble
                message={message}
                isOwnMessage={message.senderId === profile?.userId}
                isGroupConversation={isGroup}
                profileUserId={profile?.userId}
                onOpenMobileActions={(m) => setMobileActionMessageId(m.id)}
                onRetry={retryFailedMessage}
                onEdit={handleBeginEditMessage}
                onDelete={handleDeleteMessage}
                onCopy={handleCopyMessage}
                isCopied={copiedMessageId === message.id}
                isEditing={editingMessageId === message.id}
                isMutating={isMutatingMessageId === message.id}
                onReply={(m) => setReplyingTo(m)}
                onReact={(m, emoji) => void handleReactToMessage(m, emoji)}
                onJumpToMessage={(messageId) => {
                  const node = document.getElementById(`message-${messageId}`);
                  if (node) {
                    node.scrollIntoView({ behavior: "smooth", block: "center" });
                  }
                }}
                isPinned={pinnedMessageId === message.id}
                // Only offered in groups, and only to admins — the server
                // rejects anyone else, so showing it would be a dead control.
                onPin={isGroup && canPinInGroup ? (m) => void pinGroupMessage(m.id) : undefined}
                onForward={(m) => {
                  setForwardingMessages([m]);
                  setSelectChatsMode(true);
                  if (window.innerWidth < 768) {
                    page.setWorkspaceView("DIRECTORY");
                  }
                }}
                onMarkUnread={() => handleMarkConversationAsUnread(selectedConversation!.id)}
                isSelectMode={isMessageSelectionMode}
                isSelected={selectedMessageIds.includes(message.id)}
                onToggleSelect={(id) => {
                  setSelectedMessageIds((prev) =>
                    prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
                  );
                }}
                onClickName={
                  isGroup
                    ? (m) => {
                        if (m.senderId && page.handleOpenMemberProfile) {
                          page.handleOpenMemberProfile(m.senderId);
                        }
                      }
                    : undefined
                }
              />
            </div>
          );
        })}

        {isLoadingMessages && messages.length === 0 ? (
          <div aria-label="Loading messages" className="space-y-4 py-2">
            {["w-2/3 self-start", "w-1/2 ml-auto", "w-3/5 self-start"].map((cls, index) => (
              <div key={index} className={`${cls} bg-ink/10 h-10 animate-pulse rounded-2xl`} />
            ))}
          </div>
        ) : null}

        {!isLoadingMessages && messages.length === 0 ? (
          <p className="text-ink-muted px-2 py-10 text-center text-base">
            {selectedConversationIsPending ? "No messages yet." : "No messages yet. Say hello."}
          </p>
        ) : null}

        {/* Typing indicator */}
        <AnimatePresence>
          {isSomeoneTyping && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="mt-2 flex items-end justify-start gap-2"
            >
              <div className="border-hairline inline-flex items-center gap-2 rounded-xl rounded-bl-sm border bg-white px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span
                    className="bg-ink-muted h-1.5 w-1.5 animate-pulse rounded-full"
                    style={{ animationDelay: "0ms" }}
                  />
                  <span
                    className="bg-ink-muted h-1.5 w-1.5 animate-pulse rounded-full"
                    style={{ animationDelay: "150ms" }}
                  />
                  <span
                    className="bg-ink-muted h-1.5 w-1.5 animate-pulse rounded-full"
                    style={{ animationDelay: "300ms" }}
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div ref={messagesEndRef} className="h-2" />
      </div>

      {/* ── Edit banner ──────────────────────────────────────────── */}
      <AnimatePresence>
        {editingMessageId && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-wash shrink-0 overflow-hidden border-t border-transparent"
          >
            <div className="px-4 py-3 sm:px-5">
              <div className="mb-2 flex items-center justify-between">
                <div className="text-power-orange-solid flex items-center gap-1.5 text-sm font-semibold">
                  <Pencil size={14} />
                  Editing message
                </div>
                <button
                  type="button"
                  onClick={handleCancelEditMessage}
                  aria-label="Cancel editing"
                  className="text-ink-muted hover:bg-paper-deep hover:text-ink flex h-11 w-11 items-center justify-center rounded-md transition-colors duration-200"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
              <textarea
                value={editingMessageDraft}
                maxLength={MESSAGE_MAX}
                aria-label="Edit message"
                onChange={(e) => setEditingMessageDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSaveEditedMessage();
                  }
                  if (e.key === "Escape") handleCancelEditMessage();
                }}
                rows={2}
                className="focus:border-power-orange focus:ring-power-orange/10 border-hairline w-full resize-none rounded-lg border bg-white px-4 py-2.5 text-sm transition focus:bg-white focus:outline-none focus:ring-4"
              />
              <div className="mt-2 flex justify-end gap-2">
                <button
                  onClick={handleCancelEditMessage}
                  className="border-hairline text-ink-body hover:bg-paper-deep rounded-md border bg-white px-4 py-1.5 text-sm font-semibold transition active:scale-[0.98]"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveEditedMessage}
                  disabled={isMutatingMessageId === editingMessageId}
                  className="bg-power-orange-solid flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
                >
                  <Check size={13} /> Save
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Composer ── */}
      <div className="border-hairline z-20 shrink-0 border-t bg-white px-3 py-2.5 supports-[backdrop-filter]:bg-white sm:px-4">
        {/* Hidden file input */}
        {/* One picker for both kinds. Two buttons that both opened a file
            dialog read as duplicates; which dialog you wanted was a decision
            the app can make from the file itself. */}
        <input
          ref={imageInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,.pdf,.txt,.csv,.doc,.docx,.xls,.xlsx"
          className="sr-only"
          aria-hidden="true"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              // Images get the preview-and-caption flow; anything else uploads
              // straight away, since there is nothing to preview.
              if (file.type.startsWith("image/")) {
                setPendingImageFile(file);
              } else {
                void handleSendAttachment(file, "FILE");
              }
            }
            e.target.value = "";
          }}
        />

        {/* Pending image preview */}
        <AnimatePresence>
          {pendingImageFile && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              className="mb-2.5"
            >
              <div className="border-hairline relative inline-block rounded-xl border bg-white/50 p-1">
                <button
                  type="button"
                  onClick={() => setPendingImageFile(null)}
                  aria-label="Remove photo"
                  className="bg-ink absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border border-white text-white transition after:absolute after:-inset-3 after:content-[''] active:scale-90"
                >
                  <X size={12} aria-hidden="true" />
                </button>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pendingPreviewUrl ?? undefined}
                  alt="Photo to send"
                  className="h-24 w-auto max-w-[180px] rounded-lg object-cover"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {selectedConversationIsBlocked ? (
          <div className="bg-paper-deep text-ink-body mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm">
            <span>You blocked this person, so sending is off.</span>
            <button
              type="button"
              onClick={() => setPendingConfirmAction("block")}
              className="text-ink decoration-ink/30 hover:decoration-ink min-h-11 font-semibold underline underline-offset-4"
            >
              Unblock
            </button>
          </div>
        ) : null}

        {/* Announcement notice: says why the composer is disabled, rather
            than leaving a greyed-out box with no explanation. */}
        {isAnnouncementGroup && !canPinInGroup ? (
          <div className="bg-paper-deep text-ink-body mb-2 flex items-center gap-2 rounded-lg px-3 py-2 text-xs">
            <Megaphone size={14} className="text-ink-muted shrink-0" />
            Only admins can post in this group.
          </div>
        ) : null}

        {/* Replying-to bar */}
        {replyingTo ? (
          <div className="border-power-orange bg-paper-deep mb-2 flex items-start gap-2 rounded-lg border-l-2 px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="text-power-orange-solid text-xs font-semibold">
                Replying to {replyingTo.senderDisplayName}
              </p>
              <p className="text-ink-body truncate text-xs">
                {replyingTo.type === "IMAGE" ? "Photo" : replyingTo.content}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReplyingTo(null)}
              aria-label="Cancel reply"
              className="text-ink-muted hover:bg-paper-deep hover:text-ink-body shrink-0 rounded p-1 transition"
            >
              <X size={14} />
            </button>
          </div>
        ) : null}

        {/* Input row: Emoji | Input | Attach | Send */}
        <div className="flex items-center gap-2">
          {/* Emoji button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              disabled={!canSendSelectedConversationMessage}
              className="hover:text-power-orange-solid text-ink-muted hover:bg-paper-deep inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Emoji"
            >
              <Smile size={20} strokeWidth={2} />
            </button>
            <AnimatePresence>
              {showEmojiPicker && (
                <EmojiPicker
                  onSelect={handleEmojiSelect}
                  onClose={() => setShowEmojiPicker(false)}
                />
              )}
            </AnimatePresence>
          </div>

          {/* Textarea */}
          <div className="relative min-w-0 flex-1">
            <textarea
              ref={textareaRef}
              value={newMessage}
              onChange={(e) => handleMessageChange(e.target.value)}
              onKeyDown={(e) => {
                // On a phone Enter is a line break; there is no Shift to hold.
                if (e.key === "Enter" && !e.shiftKey && !isTouchInput()) {
                  e.preventDefault();
                  if (canSendSelectedConversationMessage && hasContent) handleSend();
                }
              }}
              placeholder={
                !selectedConversation
                  ? "Select a conversation"
                  : pendingImageFile
                    ? "Add a caption…"
                    : "Type a message..."
              }
              disabled={!canSendSelectedConversationMessage || isUploadingImage}
              maxLength={MESSAGE_MAX}
              aria-label="Message"
              rows={textareaRows}
              className="focus:border-power-orange/50 focus:ring-power-orange/10 focus:ring-3 border-hairline bg-paper-deep/60 w-full resize-none rounded-xl border px-4 py-2 text-sm leading-relaxed transition-all focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              style={{
                maxHeight: "9rem",
                overflowY: textareaRows >= 5 ? "auto" : "hidden",
              }}
            />
            {newMessage.length >= MESSAGE_MAX - 200 ? (
              <p className="text-ink-muted mt-1 text-right text-xs tabular-nums" aria-live="polite">
                {newMessage.length.toLocaleString("en-IN")} / {MESSAGE_MAX.toLocaleString("en-IN")}
              </p>
            ) : null}
          </div>

          {/* Attach image button */}
          <button
            type="button"
            disabled={!canSendSelectedConversationMessage || isSending || isUploadingImage}
            onClick={() => imageInputRef.current?.click()}
            aria-label="Attach a photo or file"
            className="hover:text-power-orange-solid text-ink-muted hover:bg-paper-deep inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isUploadingImage ? (
              <RotateCcw size={18} className="text-power-orange-solid animate-spin" />
            ) : (
              <Paperclip size={19} strokeWidth={2} />
            )}
          </button>

          {/* Record a voice note */}
          <button
            type="button"
            disabled={!canSendSelectedConversationMessage || isSending || isUploadingImage}
            onClick={() => void toggleVoiceRecording()}
            aria-label={isRecording ? "Stop recording" : "Record voice message"}
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${
              isRecording
                ? "bg-red-50 text-red-600"
                : "hover:text-power-orange-solid text-ink-muted hover:bg-paper-deep"
            }`}
          >
            {isRecording ? <Square size={16} /> : <Mic size={19} strokeWidth={2} />}
          </button>

          {/* Send button */}
          <motion.button
            whileTap={{ scale: 0.9 }}
            disabled={
              isSending || isUploadingImage || !canSendSelectedConversationMessage || !hasContent
            }
            onClick={handleSend}
            className="bg-power-orange-solid inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-white transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Send message"
          >
            {isSending ? (
              <RotateCcw size={16} className="animate-spin" />
            ) : (
              <ArrowUp size={18} className="translate-x-[0.5px]" strokeWidth={2.5} />
            )}
          </motion.button>
        </div>
      </div>

      {/* Confirm: Block/Unblock */}
      <ConfirmActionModal
        isOpen={pendingConfirmAction === "block"}
        title={selectedConversationIsBlocked ? "Unblock user?" : "Block user?"}
        description={
          selectedConversationIsBlocked
            ? "They will be able to message you again."
            : "They won't be able to send you messages. You can unblock them anytime."
        }
        confirmLabel={selectedConversationIsBlocked ? "Unblock" : "Block"}
        variant="danger"
        isLoading={isTogglingBlockUser}
        onConfirm={() => {
          void handleToggleConversationBlock();
          setPendingConfirmAction(null);
        }}
        onCancel={() => setPendingConfirmAction(null)}
      />

      {/* Confirm: Clear Chat */}
      <ConfirmActionModal
        isOpen={pendingConfirmAction === "clear"}
        title="Clear chat?"
        description="This will remove all messages from this conversation on your device. The other person's messages won't be affected."
        confirmLabel="Clear"
        variant="danger"
        onConfirm={() => {
          void handleClearChat(selectedConversation.id);
          setPendingConfirmAction(null);
        }}
        onCancel={() => setPendingConfirmAction(null)}
      />

      {/* Confirm: Delete Chat */}
      <ConfirmActionModal
        isOpen={pendingConfirmAction === "delete"}
        title="Delete chat?"
        description="This will remove this conversation from your inbox on your device. It will reappear if you receive a new message."
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => {
          void handleDeleteChat(selectedConversation.id);
          setPendingConfirmAction(null);
        }}
        onCancel={() => setPendingConfirmAction(null)}
      />

      {/* Message Selection Forward Bar */}
      <AnimatePresence>
        {isMessageSelectionMode && (
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            className="border-hairline absolute bottom-0 left-0 right-0 z-30 flex gap-2 border-t bg-white p-3"
          >
            <button
              onClick={() => {
                setIsMessageSelectionMode(false);
                setSelectedMessageIds([]);
              }}
              className="border-hairline text-ink-body hover:bg-paper-deep min-h-11 flex-1 rounded-md border text-sm font-semibold transition"
            >
              Cancel
            </button>
            <button
              disabled={selectedMessageIds.length === 0}
              onClick={() => {
                const selectedMsgs = messages.filter((m) => selectedMessageIds.includes(m.id));
                page.setForwardingMessages(selectedMsgs);
                page.setSelectChatsMode(true);
                if (window.innerWidth < 768) {
                  page.setWorkspaceView("DIRECTORY");
                }
                setIsMessageSelectionMode(false);
                setSelectedMessageIds([]);
              }}
              className="bg-power-orange-solid min-h-11 flex-1 rounded-md text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              Forward
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
