import { buildMetadata } from "@/lib/seo";
import { Compass, Home } from "lucide-react";
import Link from "next/link";

/**
 * Built through `buildMetadata` rather than hand-rolled. The previous literal
 * set only `title` and `robots`, so the 404 inherited the root layout's
 * Open Graph block *and* its canonical — every missing URL announced itself to
 * crawlers and social scrapers as the community homepage.
 */
export const metadata = buildMetadata({
  title: "Page not found",
  description: "This PowerMySport community page doesn't exist or may have moved.",
  path: "/404",
  noindex: true,
});

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-xl flex-col justify-center px-4 py-16 sm:px-6">
      <h1 className="font-editorial text-ink text-balance text-5xl font-light leading-[1.05] sm:text-6xl">
        Page not found.
      </h1>
      <p className="text-ink-body mt-4 max-w-[48ch] text-lg leading-relaxed">
        This page does not exist, or it has moved. Try the community home, or browse the questions.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link
          href="/"
          className="btn-motion bg-power-orange-solid inline-flex min-h-12 items-center justify-center gap-2 rounded-md px-7 text-base font-semibold text-white hover:bg-indigo-700"
        >
          <Home size={16} aria-hidden="true" />
          Community home
        </Link>
        <Link
          href="/questions"
          className="text-ink decoration-ink/30 hover:decoration-ink inline-flex min-h-11 items-center gap-2 text-base font-semibold underline underline-offset-4 transition-colors duration-200"
        >
          <Compass size={16} aria-hidden="true" />
          Browse questions
        </Link>
      </div>
    </div>
  );
}
