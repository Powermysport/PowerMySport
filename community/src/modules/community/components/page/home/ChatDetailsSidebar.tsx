"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Shield,
  MapPin,
  Clock3,
  BadgeCheck,
  UserCircle2,
  MessageSquare,
  BellOff,
  Bell,
  Ban,
  Flag,
  LogOut,
  UserPlus,
  Users,
} from "lucide-react";
import { GroupMembersList } from "@/modules/community/components/GroupMembersList";
import type { CommunityPageViewModel } from "@/modules/community/hooks/useCommunityPage";
import { formatLastSeen } from "@/modules/community/utils/chatUtils";

type Props = { page: CommunityPageViewModel };

export default function ChatDetailsSidebar({ page }: Props) {
  const {
    showDetailsSidebar,
    selectedConversation,
    setShowChatDetailsSidebar,
    selectedConversationDisplayName,
    selectedConversationPhotoUrl,
    selectedConversationAvatarChar,
    mutedConversationIds,
    handleToggleMuteConversation,
    handleOpenReportModal,
    handleLeaveGroup,
    isLeavingGroupId,
    handleMemberClick,
    selectedMemberProfile,
    handleCloseMemberProfile,
    handleToggleConversationBlock,
    isTogglingBlockUser,
    selectedConversationIsBlocked,
    handleMessageSelectedMember,
  } = page;

  const [membersCount, setMembersCount] = useState(0);
  const [enlargedImage, setEnlargedImage] = useState<string | null>(null);

  const isViewingMember = !!selectedMemberProfile;
  const isGroup = selectedConversation?.conversationType === "GROUP" && !isViewingMember;
  const isMuted = selectedConversation
    ? mutedConversationIds.includes(selectedConversation.id)
    : false;

  // Use server-authoritative blocked state
  const isBlocked = !isGroup && selectedConversationIsBlocked;

  return (
    <>
      <AnimatePresence initial={false}>
        {showDetailsSidebar && selectedConversation && (
          <>
            {/* Backdrop for mobile */}
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                if (isViewingMember) {
                  handleCloseMemberProfile();
                } else {
                  setShowChatDetailsSidebar(false);
                }
              }}
              className="bg-ink/40 absolute inset-0 z-40 xl:hidden"
            />
            <motion.section
              initial={{ opacity: 0, x: 28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-y-0 right-0 z-50 flex w-[92vw] max-w-sm flex-col overflow-y-auto border-l border-white/40 bg-white supports-[backdrop-filter]:bg-white xl:w-[340px] xl:max-w-none"
            >
              {/* Close button */}
              <div className="flex flex-none items-center justify-between px-4 pb-2 pt-4">
                <h3 className="text-ink-body text-sm font-normal">
                  {isViewingMember ? "Contact Info" : isGroup ? "Group Info" : "Contact Info"}
                </h3>
                <button
                  onClick={() => {
                    if (isViewingMember) {
                      handleCloseMemberProfile();
                    } else {
                      setShowChatDetailsSidebar(false);
                    }
                  }}
                  className="border-hairline text-ink-muted hover:bg-paper-deep hover:text-ink inline-flex h-8 w-8 items-center justify-center rounded-full border bg-white transition"
                  aria-label={isViewingMember ? "Back" : "Close"}
                >
                  <X size={15} />
                </button>
              </div>

              {/* Profile Header */}
              <div className="border-hairline flex flex-none flex-col items-center border-b px-4 pb-5 pt-3">
                <button
                  onClick={() => {
                    const imgToEnlarge =
                      isViewingMember && selectedMemberProfile
                        ? selectedMemberProfile.photoUrl
                        : selectedConversationPhotoUrl;
                    if (imgToEnlarge) setEnlargedImage(imgToEnlarge);
                  }}
                  className={`bg-paper-deep text-ink-body flex h-20 w-20 items-center justify-center overflow-hidden rounded-full text-2xl font-semibold ring-4 ring-white ${
                    (isViewingMember && selectedMemberProfile?.photoUrl) ||
                    selectedConversationPhotoUrl
                      ? "cursor-pointer transition hover:opacity-90"
                      : ""
                  }`}
                >
                  {isViewingMember && selectedMemberProfile ? (
                    selectedMemberProfile.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={selectedMemberProfile.photoUrl}
                        alt={selectedMemberProfile.displayName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <UserCircle2 size={40} className="text-ink-muted" />
                    )
                  ) : selectedConversationPhotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selectedConversationPhotoUrl}
                      alt={selectedConversationDisplayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    selectedConversationAvatarChar
                  )}
                </button>

                <h2 className="text-ink mt-3 text-center text-lg font-semibold tracking-tight">
                  {isViewingMember && selectedMemberProfile
                    ? selectedMemberProfile.displayName
                    : selectedConversationDisplayName}
                </h2>

                {!isGroup && !isViewingMember && (
                  <p className="text-ink-muted mt-0.5 text-sm">
                    {selectedConversation.otherParticipant.isIdentityPublic
                      ? "Public profile"
                      : "Anonymous profile"}
                  </p>
                )}

                {isViewingMember && selectedMemberProfile && (
                  <div className="mt-2 flex w-full flex-col items-center">
                    <p className="text-ink-muted text-sm">
                      {selectedMemberProfile.isIdentityPublic ? "Public profile" : "Alias only"}
                    </p>
                    <button
                      onClick={handleMessageSelectedMember}
                      className="bg-power-orange-solid mt-3 flex w-full max-w-[200px] items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 active:scale-[0.98]"
                    >
                      <MessageSquare size={16} />
                      Message
                    </button>
                  </div>
                )}

                {isGroup && !isViewingMember && selectedConversation.group && (
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <Users size={13} className="text-ink-muted" />
                    <span className="text-ink-body text-sm font-medium">
                      {selectedConversation.group.memberCount} members
                    </span>
                  </div>
                )}

                {/* Last seen for DM */}
                {!isGroup &&
                  !isViewingMember &&
                  selectedConversation.otherParticipant.lastSeenAt && (
                    <div className="mt-2 flex items-center gap-1.5">
                      <Clock3 size={12} className="text-ink-muted" />
                      <p className="capitalize-first text-ink-muted text-sm">
                        {formatLastSeen(selectedConversation.otherParticipant.lastSeenAt)}
                      </p>
                    </div>
                  )}
              </div>

              {/* ── DM or Member Profile Details ── */}
              {(!isGroup || isViewingMember) && (
                <div className="border-hairline flex-none space-y-3 border-b px-4 py-4">
                  {/* Role */}
                  <div className="flex items-center gap-3">
                    <div className="bg-paper-deep flex h-8 w-8 items-center justify-center rounded-lg">
                      <BadgeCheck size={16} className="text-ink-muted" />
                    </div>
                    <div>
                      <p className="text-ink-muted text-xs font-semibold">Role</p>
                      <p className="text-ink text-sm font-medium">
                        {isViewingMember && selectedMemberProfile
                          ? selectedMemberProfile.role === "Coach"
                            ? "Coach"
                            : "Player"
                          : "Player"}
                      </p>
                    </div>
                  </div>

                  {/* Privacy */}
                  <div className="flex items-center gap-3">
                    <div className="bg-paper-deep flex h-8 w-8 items-center justify-center rounded-lg">
                      <Shield size={16} className="text-ink-muted" />
                    </div>
                    <div>
                      <p className="text-ink-muted text-xs font-semibold">Privacy</p>
                      <p className="text-ink text-sm font-medium">
                        {isViewingMember && selectedMemberProfile
                          ? selectedMemberProfile.isIdentityPublic
                            ? "Public identity"
                            : "Private identity"
                          : selectedConversation.otherParticipant?.isIdentityPublic
                            ? "Public identity"
                            : "Private identity"}
                      </p>
                    </div>
                  </div>

                  {isViewingMember && selectedMemberProfile?.city && (
                    <div className="flex items-center gap-3">
                      <div className="bg-paper-deep flex h-8 w-8 items-center justify-center rounded-lg">
                        <MapPin size={16} className="text-ink-muted" />
                      </div>
                      <div>
                        <p className="text-ink-muted text-xs font-semibold">Location</p>
                        <p className="text-ink text-sm font-medium">{selectedMemberProfile.city}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ── Group Details ── */}
              {isGroup && selectedConversation.group && (
                <div className="flex min-h-0 flex-1 flex-col">
                  {/* Group info */}
                  <div className="border-hairline flex-none border-b px-4 py-3">
                    <div className="text-ink-muted flex items-center gap-2 text-sm">
                      <span className="border-hairline bg-paper-deep inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium">
                        {selectedConversation.group.sport || "General"}
                      </span>
                      {selectedConversation.group.city && (
                        <span className="border-hairline bg-paper-deep inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium">
                          <MapPin size={10} />
                          {selectedConversation.group.city}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Members list */}
                  <div className="flex-none px-4 pb-1 pt-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-ink text-sm font-semibold">Members ({membersCount})</h4>
                      <button
                        onClick={() => {
                          if (page.setSidebarMode) page.setSidebarMode("TOOLS");
                          if (page.setGroupToolsMode) page.setGroupToolsMode("INVITE");
                          if (page.setInviteGroupId)
                            page.setInviteGroupId(selectedConversation.group!.id);
                          if (page.setShowChatDetailsSidebar) page.setShowChatDetailsSidebar(false);
                          if (window.innerWidth < 1280 && page.setWorkspaceView) {
                            page.setWorkspaceView("DIRECTORY");
                          }
                        }}
                        className="text-power-orange-solid flex items-center gap-1 text-xs font-semibold transition hover:opacity-80"
                      >
                        <UserPlus size={13} /> Invite
                      </button>
                    </div>
                  </div>

                  <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
                    <GroupMembersList
                      groupId={selectedConversation.group.id}
                      onMemberClick={handleMemberClick}
                      onMembersCountChange={setMembersCount}
                    />
                  </div>
                </div>
              )}

              {/* ── Action Buttons ── */}
              <div className="border-hairline flex-none space-y-2 border-t px-4 py-4">
                {/* Mute */}
                <button
                  onClick={() => handleToggleMuteConversation(selectedConversation.id)}
                  className="text-ink-body hover:bg-paper-deep flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition"
                >
                  {isMuted ? (
                    <>
                      <Bell size={16} className="text-ink-muted" />
                      Unmute Notifications
                    </>
                  ) : (
                    <>
                      <BellOff size={16} className="text-ink-muted" />
                      Mute Notifications
                    </>
                  )}
                </button>

                {/* Group-specific: Leave */}
                {isGroup && (
                  <button
                    onClick={() =>
                      selectedConversation.group &&
                      void handleLeaveGroup(selectedConversation.group.id)
                    }
                    disabled={isLeavingGroupId === selectedConversation.group?.id}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    <LogOut size={16} />
                    Leave Group
                  </button>
                )}

                {/* DM-specific: Block */}
                {!isGroup && (
                  <button
                    onClick={() => void handleToggleConversationBlock()}
                    disabled={isTogglingBlockUser}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    <Ban size={16} />
                    {isTogglingBlockUser
                      ? "Please wait…"
                      : isBlocked
                        ? "Unblock User"
                        : "Block User"}
                  </button>
                )}

                {/* Report */}
                <button
                  onClick={() =>
                    handleOpenReportModal(
                      isGroup ? "GROUP" : "MESSAGE",
                      isGroup
                        ? selectedConversation.group?.id || selectedConversation.id
                        : selectedConversation.id
                    )
                  }
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-700 transition hover:bg-red-50"
                >
                  <Flag size={16} />
                  Report
                </button>
              </div>
            </motion.section>
          </>
        )}
      </AnimatePresence>

      {/* Enlarged Image Modal */}
      <AnimatePresence>
        {enlargedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
            onClick={() => setEnlargedImage(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="relative aspect-square w-full max-w-sm overflow-hidden rounded-full bg-white sm:max-w-md"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setEnlargedImage(null)}
                className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white transition hover:bg-black/70"
              >
                <X size={20} />
              </button>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={enlargedImage}
                alt="Enlarged profile"
                className="h-full w-full object-cover"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
