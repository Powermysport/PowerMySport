"use client";

import { Search, X, ChevronUp, ChevronDown } from "lucide-react";
import { useRef, useEffect } from "react";
import { motion } from "framer-motion";

interface Props {
  query: string;
  matchCount: number;
  currentMatchIndex: number;
  onChange: (q: string) => void;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

const iconBtn =
  "text-ink-muted hover:bg-paper-deep hover:text-ink flex h-11 w-11 shrink-0 items-center justify-center rounded-md transition-colors duration-200";

export default function ConversationSearchBar({
  query,
  matchCount,
  currentMatchIndex,
  onChange,
  onClose,
  onPrev,
  onNext,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const hasQuery = query.trim().length > 0;

  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.15 }}
      role="search"
      className="border-hairline bg-paper z-10 shrink-0 overflow-hidden border-b"
    >
      <div className="flex items-center gap-1 px-3 py-1">
        <Search size={16} className="text-ink-muted ml-1 shrink-0" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (e.shiftKey) onPrev();
              else onNext();
            }
            if (e.key === "Escape") onClose();
          }}
          aria-label="Search in this conversation"
          placeholder="Search in conversation"
          className="text-ink placeholder:text-ink-muted h-11 min-w-0 flex-1 bg-transparent px-2 text-base focus:outline-none"
        />
        {hasQuery && (
          <span
            role="status"
            className="text-ink-muted shrink-0 text-sm tabular-nums"
            aria-live="polite"
          >
            {matchCount === 0 ? "No results" : `${currentMatchIndex + 1} of ${matchCount}`}
          </span>
        )}
        {matchCount > 0 && (
          <>
            <button type="button" onClick={onPrev} className={iconBtn} aria-label="Previous match">
              <ChevronUp size={18} aria-hidden="true" />
            </button>
            <button type="button" onClick={onNext} className={iconBtn} aria-label="Next match">
              <ChevronDown size={18} aria-hidden="true" />
            </button>
          </>
        )}
        <button type="button" onClick={onClose} className={iconBtn} aria-label="Close search">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
    </motion.div>
  );
}
