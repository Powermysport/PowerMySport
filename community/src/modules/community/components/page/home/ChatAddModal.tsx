"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import CommunityDialog from "@/modules/community/components/CommunityDialog";
import type { CommunityPageViewModel } from "@/modules/community/hooks/useCommunityPage";

/** Photo, or the first grapheme of the name when there is none or it fails to load. */
function ResultAvatar({ name, photoUrl }: { name: string; photoUrl?: string | null }) {
  const [failed, setFailed] = useState(false);
  const initial = (Array.from((name || "?").trim())[0] ?? "?").toLocaleUpperCase();
  return (
    <span className="bg-paper-deep text-ink-muted flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl text-base font-semibold">
      {photoUrl && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photoUrl}
          alt=""
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        initial
      )}
    </span>
  );
}

/**
 * Find someone to message, or a group to join, from the inbox. Built on the
 * shared dialog shell (it was a hand-rolled slate overlay with no dialog role,
 * no focus handling and 28px buttons).
 */
export function ChatAddModal({
  isOpen,
  onClose,
  mode,
  page,
}: {
  isOpen: boolean;
  onClose: () => void;
  mode: "CONTACTS" | "GROUPS";
  page: CommunityPageViewModel;
}) {
  const router = useRouter();

  const isGroup = mode === "GROUPS";
  const searchQuery = isGroup ? page.groupSearchQuery : page.playerSearchQuery;
  const setSearchQuery = isGroup ? page.setGroupSearchQuery : page.setPlayerSearchQuery;
  const isSearching = isGroup ? page.isSearchingGroups : page.isSearchingPlayers;
  const results = isGroup ? page.groupResults || [] : page.playerSearchResults || [];
  const hasQuery = searchQuery.trim().length > 0;

  return (
    <CommunityDialog
      isOpen={isOpen}
      onClose={onClose}
      title={isGroup ? "Find a group" : "Find a person"}
      kicker={isGroup ? "Join a community chat" : "Start a conversation"}
      maxWidthClassName="max-w-md"
    >
      <div
        role="search"
        className="focus-within:border-ink hover:border-ink/45 flex items-center rounded-md border border-[#d9d3c8] bg-white transition-colors duration-200"
      >
        <Search size={16} className="text-ink-muted ml-4 shrink-0" aria-hidden="true" />
        <input
          autoFocus
          type="search"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          aria-label={isGroup ? "Search communities" : "Search people"}
          placeholder={isGroup ? "Search communities" : "Search people by name"}
          className="text-ink placeholder:text-ink-muted h-12 w-full bg-transparent px-3 text-base outline-none"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            aria-label="Clear search"
            className="text-ink-muted hover:text-ink flex h-12 w-12 shrink-0 items-center justify-center transition-colors duration-200"
          >
            <X size={16} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {hasQuery ? (
        <div className="mt-5" aria-live="polite">
          {isSearching ? (
            <p className="text-ink-muted text-sm">Searching</p>
          ) : results.length === 0 ? (
            <p className="text-ink-body py-4 text-base">No results. Try a different name.</p>
          ) : (
            <ul className="border-hairline max-h-[50dvh] overflow-y-auto border-t">
              {results.map((result: any) => {
                // People results carry `id`; the old `userId` was undefined, so Chat started
                // a conversation with nobody and every row shared one React key.
                const id: string = result.id;
                const name = isGroup ? result.name : result.displayName;
                const memberCount = Number(result.memberCount ?? 0);
                const subtitle = isGroup
                  ? `${memberCount.toLocaleString("en-IN")} ${memberCount === 1 ? "member" : "members"}`
                  : result.city || result.sports?.[0] || "Community member";
                const photoUrl = isGroup ? result.bannerUrl : result.photoUrl;
                const action = isGroup && !result.isMember ? "Join" : "Chat";

                return (
                  <li
                    key={id}
                    className="border-hairline flex items-center justify-between gap-3 border-b py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <ResultAvatar name={name} photoUrl={photoUrl} />
                      <div className="min-w-0">
                        <p className="text-ink truncate text-base font-semibold" title={name}>
                          {name}
                        </p>
                        <p className="text-ink-muted truncate text-sm">{subtitle}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`${action} ${name}`}
                      onClick={() => {
                        if (isGroup) {
                          if (result.isMember) {
                            const conversation = page.getGroupConversationByGroupId(id);
                            if (conversation) page.handleOpenConversation(conversation.id);
                          } else {
                            page.handleJoinGroup(id);
                          }
                        } else {
                          page.handleStartConversation(id, { name });
                        }
                        onClose();
                      }}
                      className={`btn-motion inline-flex min-h-11 shrink-0 items-center rounded-md px-5 text-base font-semibold text-white ${
                        action === "Join"
                          ? "bg-power-orange-solid hover:bg-indigo-700"
                          : "bg-ink hover:bg-ink-hover"
                      }`}
                    >
                      {action}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <div className="mt-6">
          <p className="text-ink-body text-base leading-relaxed">
            {isGroup
              ? "Search for a group by name, or browse every community in Discover."
              : "Search for a person by name to message them, or browse parents in Discover."}
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              router.push("/discover");
            }}
            className="text-ink decoration-ink/30 hover:decoration-ink mt-2 inline-flex min-h-11 items-center text-base font-semibold underline underline-offset-4 transition-colors duration-200"
          >
            {isGroup ? "Browse groups in Discover" : "Browse people in Discover"}
          </button>
        </div>
      )}
    </CommunityDialog>
  );
}
