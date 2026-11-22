"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { WAVEFORM_BARS } from "@/modules/community/utils/audioWaveform";

/** One voice note at a time: starting another pauses the one already playing. */
let activeAudio: HTMLAudioElement | null = null;

/** mm:ss. */
function formatClock(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

/**
 * A voice note, drawn the way a messaging app draws one.
 *
 * Replaces the browser's `<audio controls>`, which shipped its own play button,
 * its own timer, a volume slider and an overflow menu — a second, differently
 * styled control panel sitting inside the bubble, next to a duration label that
 * repeated what the widget already showed.
 *
 * Bars come from `waveform`, computed once when the clip was recorded. Without
 * them the track falls back to an even row, so an older or undecodable clip
 * still gets a usable player rather than a broken one.
 */
export function VoiceMessagePlayer({
  src,
  durationMs,
  waveform,
  isOwnMessage,
}: {
  src: string;
  durationMs?: number;
  waveform?: number[];
  isOwnMessage: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [loadedDuration, setLoadedDuration] = useState(0);
  const [failed, setFailed] = useState(false);

  // The recorded length is known before the file is fetched, so the bubble can
  // show a real duration immediately instead of "0:00" until metadata loads.
  const totalSeconds = loadedDuration || (durationMs ? durationMs / 1000 : 0) || 0;
  const progress = totalSeconds > 0 ? Math.min(1, elapsed / totalSeconds) : 0;

  const bars =
    waveform && waveform.length > 0 ? waveform : Array.from({ length: WAVEFORM_BARS }, () => 28);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTime = () => setElapsed(audio.currentTime);
    const onLoaded = () => {
      // Some browsers report Infinity for a MediaRecorder blob until it is
      // seeked; the recorded duration is the reliable value in that case.
      if (Number.isFinite(audio.duration)) {
        setLoadedDuration(audio.duration);
      }
    };
    const onEnded = () => {
      setIsPlaying(false);
      setElapsed(0);
    };

    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onLoaded);
    audio.addEventListener("ended", onEnded);
    const onPause = () => setIsPlaying(false);
    const onError = () => setFailed(true);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("error", onError);
    return () => {
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("error", onError);
      if (activeAudio === audio) activeAudio = null;
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onLoaded);
      audio.removeEventListener("ended", onEnded);
    };
  }, []);

  const toggle = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    try {
      if (activeAudio && activeAudio !== audio) activeAudio.pause();
      activeAudio = audio;
      await audio.play();
      setIsPlaying(true);
    } catch {
      // Autoplay policy or a fetch failure — leave the button in its resting
      // state rather than showing a pause icon over silence.
      setIsPlaying(false);
    }
  };

  /** Arrow keys seek five seconds, so the track works without a pointer. */
  const seekBy = (delta: number) => {
    const audio = audioRef.current;
    if (!audio || totalSeconds <= 0) return;
    audio.currentTime = Math.max(0, Math.min(totalSeconds, audio.currentTime + delta));
    setElapsed(audio.currentTime);
  };

  /** Tapping the track seeks, the same as dragging a scrubber would. */
  const seekTo = (event: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    if (!audio || totalSeconds <= 0) return;

    const bounds = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    audio.currentTime = ratio * totalSeconds;
    setElapsed(audio.currentTime);
  };

  // The played portion is brand orange on both sides; only the unplayed track
  // changes, so it stays legible against each bubble background.
  const playedBar = "bg-power-orange";
  const pendingBar = "bg-ink/15";

  return (
    <div className="flex w-fit items-center gap-2.5 py-0.5 pr-1">
      <audio ref={audioRef} preload="metadata" src={src} className="hidden" />

      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          void toggle();
        }}
        aria-label={isPlaying ? "Pause voice message" : "Play voice message"}
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-[0.98] ${
          isOwnMessage
            ? "bg-power-orange-solid text-white"
            : "bg-paper-deep text-ink-body hover:bg-paper-deep"
        }`}
      >
        {isPlaying ? (
          <Pause size={14} fill="currentColor" />
        ) : (
          <Play size={14} fill="currentColor" className="ml-0.5" />
        )}
      </button>

      <div
        onClick={(event) => {
          event.stopPropagation();
          seekTo(event);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            seekBy(5);
          } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            seekBy(-5);
          }
        }}
        role="slider"
        tabIndex={0}
        aria-label="Voice message position"
        aria-valuemin={0}
        aria-valuemax={Math.round(totalSeconds)}
        aria-valuenow={Math.round(elapsed)}
        aria-valuetext={`${formatClock(elapsed)} of ${formatClock(totalSeconds)}`}
        // Sized by its bars rather than `flex-1`. Stretching to the bubble's
        // max-width spread 40 hairlines across ~400px, which reads as a
        // progress-bar texture rather than a waveform. Bars and gaps shrink
        // on small screens so the bubble stays inside its 82% cap there.
        className="flex h-8 shrink-0 cursor-pointer items-center gap-[1px] sm:gap-[2px]"
      >
        {bars.map((height, index) => {
          // (index + 1), not index: at zero progress `0 / n <= 0` is true, which
          // left the first bar looking played on every clip nobody had started.
          const isPlayed = (index + 1) / bars.length <= progress;
          return (
            <span
              key={index}
              style={{ height: `${Math.max(12, height)}%` }}
              className={`w-[2px] shrink-0 rounded-full transition-colors sm:w-[3px] ${
                isPlayed ? playedBar : pendingBar
              }`}
            />
          );
        })}
      </div>

      <span className="text-ink-muted shrink-0 text-xs tabular-nums">
        {failed ? "Could not play" : formatClock(isPlaying || elapsed > 0 ? elapsed : totalSeconds)}
      </span>
    </div>
  );
}
