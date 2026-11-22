"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getMainAppUrl } from "@/lib/auth/redirect";
import { hasAuthToken } from "@/lib/auth/token";
import { communityService } from "@/modules/community/services/community";
import { getCommunitySocket } from "@/lib/realtime/socket";
import {
  Bell,
  Menu,
  MessageSquare,
  Shield,
  FileWarning,
  House,
  Trophy,
  UserX,
  ExternalLink,
  ChevronDown,
  X,
  MessagesSquare,
  Heart,
  Compass,
  Newspaper,
} from "lucide-react";

// ─── Additional Settings dropdown items ────────────────────────────────────
/** The "More" menu. Following lives here rather than in the main bar, which is
 *  already carrying seven items — but it has to be somewhere on desktop: it was
 *  only in the mobile drawer, so /following was unreachable on a large screen. */
const SETTINGS_ITEMS = [
  { href: "/following", icon: Heart, label: "Following" },
  { href: "/reports", icon: FileWarning, label: "Reports" },
  { href: "/safety", icon: UserX, label: "Safety" },
  { href: "/privacy", icon: Shield, label: "Privacy" },
];

/** The main destinations, shared by the desktop bar and the mobile drawer so the
 *  two lists cannot drift (the drawer listed Contributors twice). */
const MAIN_NAV = [
  { href: "/", match: (p: string) => p === "/", icon: House, label: "Home" },
  {
    href: "/discover",
    match: (p: string) => p.startsWith("/discover"),
    icon: Compass,
    label: "Discover",
  },
  {
    href: "/chats?sidebar=conversations",
    match: (p: string) => p.startsWith("/chats"),
    icon: MessagesSquare,
    label: "Chats",
    badgeKey: "chats" as const,
  },
  {
    href: "/experiences",
    match: (p: string) => p.startsWith("/experiences"),
    icon: Newspaper,
    label: "Experiences",
  },
  {
    href: "/questions",
    match: (p: string) => p.startsWith("/questions"),
    icon: MessageSquare,
    label: "Questions",
  },
  {
    href: "/contributors",
    match: (p: string) => p.startsWith("/contributors"),
    icon: Trophy,
    label: "Contributors",
  },
];

export default function CommunityTopNav() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadChatsCount, setUnreadChatsCount] = useState(0);
  const isMounted = typeof document !== "undefined";
  const settingsRef = useRef<HTMLDivElement>(null);

  // ── load / refresh unread badge ──────────────────────────────────────────
  // This nav renders on every page, including public ones (blog/Q&A posts,
  // writer profiles, home) — these two counts are personal, so skip them
  // entirely for guests rather than let a 401 trip the global axios
  // interceptor and bounce a guest reader to login.
  useEffect(() => {
    const loadUnreadCount = async () => {
      if (!hasAuthToken()) {
        setUnreadCount(0);
        return;
      }
      try {
        const count = await communityService.getCommunityUnreadNotificationCount();
        setUnreadCount(count);
      } catch {
        setUnreadCount(0);
      }
    };

    const loadUnreadChatsCount = async () => {
      if (!hasAuthToken()) {
        setUnreadChatsCount(0);
        return;
      }
      try {
        const count = await communityService.getUnreadConversationCount();
        setUnreadChatsCount(count);
      } catch {
        setUnreadChatsCount(0);
      }
    };

    void loadUnreadCount();
    void loadUnreadChatsCount();

    const socket = getCommunitySocket();
    // A burst of messages persists a notification each; refetch once, not per event.
    let notificationRefreshTimer: ReturnType<typeof setTimeout> | null = null;
    const handleNewNotification = () => {
      if (notificationRefreshTimer) clearTimeout(notificationRefreshTimer);
      notificationRefreshTimer = setTimeout(() => {
        notificationRefreshTimer = null;
        void communityService.clearNotificationCache();
        void loadUnreadCount();
      }, 300);
    };
    // The count is cached client-side, so a socket event has to drop the cache
    // first or the refetch just returns the number from before the change.
    // One message fires newMessage, conversationUpdated and messagesRead within
    // a few hundred ms, and a burst fires them in dozens: collapse them into a
    // single refetch so clearing the cache does not become one request each.
    let chatsRefreshTimer: ReturnType<typeof setTimeout> | null = null;
    const handleChatsChanged = () => {
      if (chatsRefreshTimer) clearTimeout(chatsRefreshTimer);
      chatsRefreshTimer = setTimeout(() => {
        chatsRefreshTimer = null;
        void communityService.clearUnreadConversationCache();
        void loadUnreadChatsCount();
      }, 300);
    };

    socket.on("notification:new", handleNewNotification);
    socket.on("community:newMessage", handleChatsChanged);
    socket.on("community:messagesRead", handleChatsChanged);
    socket.on("community:conversationUpdated", handleChatsChanged);
    if (!socket.connected) socket.connect();

    // Also update badge when notifications are marked read locally
    const handleLocalRead = () => {
      void loadUnreadCount();
    };
    window.addEventListener("community:notificationsRead", handleLocalRead);

    return () => {
      if (chatsRefreshTimer) clearTimeout(chatsRefreshTimer);
      if (notificationRefreshTimer) clearTimeout(notificationRefreshTimer);
      socket.off("notification:new", handleNewNotification);
      socket.off("community:newMessage", handleChatsChanged);
      socket.off("community:messagesRead", handleChatsChanged);
      socket.off("community:conversationUpdated", handleChatsChanged);
      window.removeEventListener("community:notificationsRead", handleLocalRead);
    };
  }, []);

  // ── close settings dropdown on outside click ─────────────────────────────
  useEffect(() => {
    if (!isSettingsOpen) return;
    const handler = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setIsSettingsOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [isSettingsOpen]);

  // The drawer lives in the header, which stays mounted across navigation, so a
  // link that did not close it left it open on top of the next page.
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsSettingsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isSettingsOpen && !isMobileMenuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsSettingsOpen(false);
      setIsMobileMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isSettingsOpen, isMobileMenuOpen]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isMobileMenuOpen]);

  // ── hide on join pages ────────────────────────────────────────────────────
  if (pathname.startsWith("/join/")) return null;

  const isSettingsActive = SETTINGS_ITEMS.some((item) => pathname.startsWith(item.href));

  // ── primary nav-link style helper (center) ───────────────────────────────
  const navLinkCls = (active: boolean) =>
    `inline-flex min-h-10 items-center gap-1.5 rounded-md px-2 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-200 xl:px-3 ${
      active
        ? "text-power-orange-solid bg-paper-deep"
        : "text-ink-body hover:bg-paper-deep hover:text-ink"
    }`;

  return (
    <header className="z-120 border-hairline bg-paper/90 sticky top-0 border-b">
      <div className="mx-auto flex w-full max-w-7xl flex-col px-3 sm:px-4 lg:px-6">
        <div className="flex h-16 items-center justify-between gap-2 lg:gap-3">
          {/* Left section: Back button & Logo */}
          <div className="flex flex-shrink-0 items-center">
            {/* ── Logo ──────────────────────────────────────────────────────── */}
            {/* Goes to the main site's home, not this app's own "/" — that
             * destination is a separate app/origin, so a plain anchor is used
             * rather than next/link's same-app client-side Link. */}
            <a
              href={getMainAppUrl()}
              className="inline-flex h-full flex-col items-start justify-center"
            >
              <span className="font-editorial text-[27px] font-medium leading-none">
                <span className="text-ink">Power</span>
                <span className="text-power-orange">My</span>
                <span className="text-ink">Sport</span>
              </span>
              <span className="text-ink-muted mt-1 text-xs font-medium leading-none">
                Community
              </span>
            </a>
          </div>

          {/* ── Desktop Center Nav ────────────────────────────────────────── */}
          <nav
            aria-label="Community"
            className="hidden flex-1 items-center justify-center gap-0.5 lg:mx-1 lg:flex xl:mx-2"
          >
            {MAIN_NAV.map(({ href, match, icon: Icon, label, badgeKey }) => {
              const active = match(pathname);
              const badge = badgeKey === "chats" ? unreadChatsCount : 0;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`relative ${navLinkCls(active)}`}
                >
                  <Icon size={16} aria-hidden="true" />
                  {label}
                  {badge > 0 && (
                    <span
                      role="img"
                      aria-label={`${badge} unread`}
                      className="bg-power-orange-solid ring-paper absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-xs font-semibold text-white ring-2"
                    >
                      {badge > 99 ? "99+" : badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* ── Desktop Right Actions ─────────────────────────────────────── */}
          <div className="hidden flex-shrink-0 items-center justify-end gap-2 lg:flex xl:gap-3">
            {/* Notifications */}
            <Link
              href="/notifications"
              aria-label={
                unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"
              }
              aria-current={pathname.startsWith("/notifications") ? "page" : undefined}
              className={`hover:bg-paper-deep hover:text-ink relative inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors duration-200 ${
                pathname.startsWith("/notifications")
                  ? "text-power-orange-solid bg-paper-deep"
                  : "text-ink-body"
              }`}
            >
              <Bell size={18} aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="bg-power-orange-solid ring-paper absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-xs font-semibold text-white ring-2">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Link>

            {/* Additional Settings dropdown */}
            <div className="relative" ref={settingsRef}>
              <button
                type="button"
                onClick={() => setIsSettingsOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={isSettingsOpen}
                className={`inline-flex min-h-11 items-center gap-1 rounded-md px-2.5 py-2 text-sm font-medium transition-colors duration-200 xl:px-3 ${
                  isSettingsActive
                    ? "text-power-orange-solid bg-paper-deep"
                    : "text-ink-body hover:bg-paper-deep hover:text-ink"
                }`}
              >
                More
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className={`transition-transform duration-200 ${isSettingsOpen ? "rotate-180" : ""}`}
                />
              </button>

              <AnimatePresence>
                {isSettingsOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ duration: 0.15, ease: "easeOut" }}
                    role="menu"
                    className="border-hairline bg-paper absolute right-0 top-[calc(100%+8px)] z-50 min-w-52 overflow-hidden rounded-lg border"
                  >
                    <div className="px-3 pb-1 pt-3">
                      <p className="text-ink-muted text-xs font-medium">Settings</p>
                    </div>
                    {SETTINGS_ITEMS.map(({ href, icon: Icon, label }) => (
                      <Link
                        key={href}
                        href={href}
                        onClick={() => setIsSettingsOpen(false)}
                        role="menuitem"
                        aria-current={pathname.startsWith(href) ? "page" : undefined}
                        className={`hover:bg-paper-deep flex min-h-11 items-center gap-2.5 px-3 text-base font-medium transition-colors duration-200 ${
                          pathname.startsWith(href) ? "text-power-orange-solid" : "text-ink-body"
                        }`}
                      >
                        <Icon size={16} aria-hidden="true" />
                        {label}
                      </Link>
                    ))}
                    <div className="h-1" />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* ── Mobile hamburger ──────────────────────────────────────────── */}
          <div className="flex items-center gap-2 lg:hidden">
            <Link
              href="/notifications"
              aria-label={
                unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"
              }
              className="text-ink-body hover:bg-paper-deep relative inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors duration-200"
            >
              <Bell size={18} aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="bg-power-orange-solid ring-paper absolute right-0 top-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-xs font-semibold text-white ring-2">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={isMobileMenuOpen}
              className="border-hairline text-ink hover:border-ink/40 inline-flex h-11 w-11 items-center justify-center rounded-lg border bg-white transition-colors duration-200"
            >
              <Menu size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* ── Mobile drawer (portal) ────────────────────────────────────────── */}
      {isMounted &&
        createPortal(
          <AnimatePresence>
            {isMobileMenuOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="bg-ink/40 fixed inset-0 lg:hidden"
                style={{ zIndex: 2147483000 }}
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <motion.div
                  initial={{ x: -24, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: -24, opacity: 0 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className="border-hairline bg-paper absolute left-0 top-0 h-full w-[88vw] max-w-sm overflow-y-auto border-r p-4"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Header */}
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-editorial text-ink text-2xl font-light">Community menu</h2>
                    <button
                      type="button"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="border-hairline text-ink hover:border-ink/40 inline-flex h-11 w-11 items-center justify-center rounded-lg border bg-white transition-colors duration-200"
                      aria-label="Close navigation menu"
                    >
                      <X size={18} aria-hidden="true" />
                    </button>
                  </div>

                  {/* Main App link — a different origin, hence a plain anchor
                   * rather than next/link's same-app Link (it was pointing at
                   * this app's own "/" and never actually leaving). */}
                  <div className="border-hairline mt-4 rounded-xl border bg-white p-3">
                    <a
                      href={getMainAppUrl()}
                      className="hover:bg-paper-deep flex items-center gap-3 rounded-lg px-3 py-3 transition-colors duration-200"
                    >
                      <span className="bg-paper-deep text-ink flex h-10 w-10 items-center justify-center rounded-lg">
                        <ExternalLink size={18} aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-ink text-base font-semibold">Main app</p>
                        <p className="text-ink-muted text-sm">Return to the main site</p>
                      </div>
                    </a>
                  </div>

                  {/* Primary nav items */}
                  <p className="text-ink-muted mb-2 mt-5 px-1 text-sm font-medium">Main</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      ...MAIN_NAV,
                      {
                        href: "/following",
                        match: (p: string) => p.startsWith("/following"),
                        icon: Heart,
                        label: "Following",
                      },
                    ].map((item) => {
                      const { href, icon: Icon, label } = item;
                      const badge =
                        "badgeKey" in item && item.badgeKey === "chats" ? unreadChatsCount : 0;
                      return (
                        <Link
                          key={href}
                          href={href}
                          aria-current={item.match(pathname) ? "page" : undefined}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className={`border-hairline hover:border-ink/40 hover:text-ink relative inline-flex min-h-11 items-center justify-center gap-2 rounded-md border bg-white px-3 py-3 text-sm font-medium transition-colors duration-200 ${
                            item.match(pathname) ? "text-power-orange-solid" : "text-ink-body"
                          }`}
                        >
                          <Icon size={15} aria-hidden="true" />
                          {label}
                          {badge > 0 && (
                            <span
                              role="img"
                              aria-label={`${badge} unread`}
                              className="bg-power-orange-solid ring-paper absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-xs font-semibold text-white ring-2"
                            >
                              {badge > 99 ? "99+" : badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}

                    {/* Notifications: full width to make room for the count */}
                    <Link
                      href="/notifications"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="border-hairline text-ink-body hover:border-ink/40 hover:text-ink col-span-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-md border bg-white px-3 py-3 text-sm font-medium transition-colors duration-200"
                    >
                      <Bell size={15} aria-hidden="true" />
                      Notifications
                      {unreadCount > 0 && (
                        <span className="bg-power-orange-solid inline-flex min-w-5 items-center justify-center rounded-md px-1.5 py-0.5 text-xs font-semibold text-white">
                          {unreadCount > 99 ? "99+" : unreadCount}
                        </span>
                      )}
                    </Link>
                  </div>

                  <p className="text-ink-muted mb-2 mt-5 px-1 text-sm font-medium">Account</p>
                  <div className="grid grid-cols-2 gap-2">
                    {SETTINGS_ITEMS.filter((item) => item.href !== "/following").map(
                      ({ href, icon: Icon, label }) => (
                        <Link
                          key={href}
                          href={href}
                          aria-current={pathname.startsWith(href) ? "page" : undefined}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className={`border-hairline hover:border-ink/40 hover:text-ink inline-flex min-h-11 items-center justify-center gap-2 rounded-md border bg-white px-3 py-3 text-sm font-medium transition-colors duration-200 ${
                            pathname.startsWith(href) ? "text-power-orange-solid" : "text-ink-body"
                          }`}
                        >
                          <Icon size={15} aria-hidden="true" />
                          {label}
                        </Link>
                      )
                    )}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </header>
  );
}
