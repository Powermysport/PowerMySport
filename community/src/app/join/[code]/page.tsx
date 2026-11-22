"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { communityService } from "@/modules/community/services/community";
import { toast } from "@/lib/toast";
import { hasAuthToken } from "@/lib/auth/token";
import { redirectToMainLogin } from "@/lib/auth/redirect";

type JoinStatus = "ready" | "signin" | "loading" | "success" | "error" | "redirecting";

const isValidInviteCode = (value: unknown): value is string => {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value !== "undefined" &&
    value !== "null"
  );
};

export default function JoinCommunityPage() {
  const params = useParams();
  const router = useRouter();
  const inviteCodeParam = params.code;
  const inviteCode = Array.isArray(inviteCodeParam) ? inviteCodeParam[0] : inviteCodeParam;

  // Opening an invite link used to join you on the spot. A page load should not
  // change your memberships (a link opened by mistake, a browser restoring a
  // tab), so it now waits for you to press Join. Signed-out visitors are sent to
  // sign in first instead of seeing a raw "unauthorized" error.
  const [status, setStatus] = useState<JoinStatus>("ready");
  const [error, setError] = useState<string | null>(null);
  const activeRef = useRef(true);

  useEffect(() => {
    activeRef.current = true;
    setStatus(hasAuthToken() ? "ready" : "signin");
    return () => {
      activeRef.current = false;
    };
  }, []);

  const joinGroup = useCallback(async () => {
    try {
      if (!isValidInviteCode(inviteCode)) {
        throw new Error("This invite link is not valid.");
      }

      setError(null);
      setStatus("loading");
      const result = await communityService.joinGroupByCode(inviteCode.trim());
      if (!activeRef.current) return;

      setStatus("success");
      await new Promise((resolve) => setTimeout(resolve, 1200));
      if (!activeRef.current) return;

      setStatus("redirecting");
      router.push(
        `/chats?sidebar=conversations&conversation=${encodeURIComponent(result.conversationId)}`
      );
    } catch (joinError) {
      if (!activeRef.current) return;
      const message =
        joinError instanceof Error ? joinError.message : "We could not add you to this group";
      setError(message);
      setStatus("error");
      toast.error(message);
    }
  }, [inviteCode, router]);

  const btn =
    "btn-motion inline-flex min-h-12 flex-1 items-center justify-center rounded-md px-6 text-base font-semibold";

  return (
    <div className="bg-paper flex min-h-screen items-center justify-center px-4 py-6 sm:py-8">
      <div className="w-full max-w-md" role="status" aria-live="polite">
        {status === "ready" && (
          <>
            <h1 className="font-editorial text-ink text-4xl font-light leading-[1.1]">
              You have been invited to a group.
            </h1>
            <p className="text-ink-body mt-3 text-base leading-relaxed">
              Joining adds you to its members and its chat.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => router.push("/")}
                className={`${btn} border-ink text-ink hover:bg-ink border hover:text-white`}
              >
                Not now
              </button>
              <button
                type="button"
                onClick={() => void joinGroup()}
                className={`${btn} bg-power-orange-solid text-white hover:bg-indigo-700`}
              >
                Join group
              </button>
            </div>
          </>
        )}

        {status === "signin" && (
          <>
            <h1 className="font-editorial text-ink text-4xl font-light leading-[1.1]">
              Sign in to join this group.
            </h1>
            <p className="text-ink-body mt-3 text-base leading-relaxed">
              You will come straight back to this invite afterwards.
            </p>
            <div className="mt-8">
              <button
                type="button"
                onClick={() => redirectToMainLogin()}
                className={`${btn} bg-power-orange-solid w-full text-white hover:bg-indigo-700 sm:w-auto`}
              >
                Sign in
              </button>
            </div>
          </>
        )}

        {status === "loading" && (
          <>
            <h1 className="font-editorial text-ink text-4xl font-light leading-[1.1]">
              Joining the group
            </h1>
            <p className="text-ink-body mt-3 text-base leading-relaxed">
              One moment while we add you.
            </p>
          </>
        )}

        {status === "success" && (
          <>
            <h1 className="font-editorial text-ink text-4xl font-light leading-[1.1]">
              You are in.
            </h1>
            <p className="text-ink-body mt-3 text-base leading-relaxed">
              You have been added to the group. Taking you there now.
            </p>
          </>
        )}

        {status === "redirecting" && (
          <>
            <h1 className="font-editorial text-ink text-4xl font-light leading-[1.1]">
              Opening the group
            </h1>
          </>
        )}

        {status === "error" && (
          <>
            <h1 className="font-editorial text-ink text-4xl font-light leading-[1.1]">
              That did not work.
            </h1>
            <p className="text-ink-body mt-3 text-base leading-relaxed [overflow-wrap:anywhere]">
              {error}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => router.push("/")}
                className={`${btn} border-ink text-ink hover:bg-ink border hover:text-white`}
              >
                Go to community
              </button>
              <button
                type="button"
                onClick={() => void joinGroup()}
                className={`${btn} bg-power-orange-solid text-white hover:bg-indigo-700`}
              >
                Try again
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
