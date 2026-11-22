"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { motion } from "framer-motion";
import { CommunityPageHeader } from "@/modules/community/components/CommunityPageHeader";
import { FeaturedCommunitiesStrip } from "@/modules/community/components/FeaturedCommunitiesStrip";
import { communityFollowStore } from "@/modules/community/lib/followStore";
import { toast } from "@/lib/toast";
import { shellVariants, panelVariants } from "@/modules/community/constants/communityPage";
import type { CommunityPageViewModel } from "@/modules/community/hooks/useCommunityPage";

type Props = { page: CommunityPageViewModel };

export default function CommunityOverviewPanel({ page }: Props) {
  const {
    setActiveSidebarTab,
    setSidebarMode,
    setWorkspaceView,
    setDirectoryView,
    mainAppUrl,
    featuredGroups,
    getFeaturedGroupActionLabel,
    handleFeaturedGroupAction,
    followedGroupIds,
    setFollowedGroupIds,
    conversations: safeConversations,
    totalUnread,
    groupsJoinedCount,
    isSocketConnected,
  } = page;

  return (
    <motion.main
      variants={panelVariants}
      className="flex min-h-full min-w-0 flex-col overflow-y-auto lg:h-full"
    >
      <div className="space-y-5 p-4 sm:space-y-6 sm:p-6 lg:p-8">
        <section id="community-overview" className="mb-6 scroll-mt-28">
          <CommunityPageHeader
            title="PowerMySport Community"
            subtitle="Anonymous-first community chat with your privacy controls."
            badge="Community Network"
            action={
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => {
                    setActiveSidebarTab("conversations");
                    setSidebarMode("INBOX");
                    setWorkspaceView("DIRECTORY");
                    setDirectoryView("CONTACTS");
                  }}
                  className="border-hairline text-ink-body hover:bg-paper-deep inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border bg-white px-4 py-2.5 text-sm font-semibold sm:w-auto"
                >
                  Open chats
                </button>
                <Link
                  href="/questions"
                  className="border-hairline text-ink-body hover:bg-paper-deep inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border bg-white px-4 py-2.5 text-sm font-semibold sm:w-auto"
                >
                  Explore Q&A
                </Link>
                <a
                  href={mainAppUrl}
                  className="border-hairline text-ink-body hover:bg-paper-deep inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border bg-white px-4 py-2.5 text-sm font-semibold sm:w-auto"
                >
                  Switch to Main App <ExternalLink size={16} />
                </a>
              </div>
            }
          />
        </section>

        <FeaturedCommunitiesStrip
          groups={featuredGroups}
          getActionLabel={getFeaturedGroupActionLabel}
          onGroupAction={(group) => {
            void handleFeaturedGroupAction(group);
          }}
          isGroupFollowed={(groupId) => followedGroupIds.includes(groupId)}
          onToggleGroupFollow={(group) => {
            void (async () => {
              try {
                const result = await communityFollowStore.toggle({
                  kind: "GROUP",
                  targetId: group.id,
                });
                setFollowedGroupIds(await communityFollowStore.getIdsByKind("GROUP"));
                toast.success(
                  result.following ? `Following ${group.name}` : `Unfollowed ${group.name}`
                );
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Failed to update follow");
              }
            })();
          }}
          onViewAll={() => {
            setActiveSidebarTab("conversations");
            setWorkspaceView("DIRECTORY");
            setDirectoryView("GROUPS");
          }}
        />

        <motion.section
          variants={shellVariants}
          initial="hidden"
          animate="show"
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <motion.div
            variants={panelVariants}
            className="border-border/80 shadow-xs rounded-2xl border bg-white p-4"
          >
            <p className="text-ink-muted text-xs font-semibold">Conversations</p>
            <p className="text-ink mt-2 text-2xl font-semibold">{safeConversations.length}</p>
            <p className="text-ink-muted mt-1 text-sm">Active threads</p>
          </motion.div>
          <motion.div
            variants={panelVariants}
            className="border-border/80 shadow-xs rounded-2xl border bg-white p-4"
          >
            <p className="text-ink-muted text-xs font-semibold">Unread</p>
            <p className="text-ink mt-2 text-2xl font-semibold">{totalUnread}</p>
            <p className="text-ink-muted mt-1 text-sm">Messages waiting</p>
          </motion.div>
          <motion.div
            variants={panelVariants}
            className="border-border/80 shadow-xs rounded-2xl border bg-white p-4"
          >
            <p className="text-ink-muted text-xs font-semibold">Groups joined</p>
            <p className="text-ink mt-2 text-2xl font-semibold">{groupsJoinedCount}</p>
            <p className="text-ink-muted mt-1 text-sm">Community circles</p>
          </motion.div>
          <motion.div
            variants={panelVariants}
            className="border-border/80 shadow-xs rounded-2xl border bg-white p-4"
          >
            <p className="text-ink-muted text-xs font-semibold">Connection</p>
            <p className="text-ink mt-2 text-lg font-semibold">
              {isSocketConnected ? "Realtime" : "Polling"}
            </p>
            <p className="text-ink-muted mt-1 text-sm">
              {isSocketConnected ? "Instant updates" : "Auto-refreshing"}
            </p>
          </motion.div>
        </motion.section>
      </div>
    </motion.main>
  );
}
