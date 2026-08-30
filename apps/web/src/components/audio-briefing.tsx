"use client";

import * as React from "react";
import { useState, useEffect, useRef } from "react";
import { Play, Pause, FileText, Headphones, X } from "lucide-react";
import { Button } from "./ui/button";
import * as Dialog from "@radix-ui/react-dialog";
import { cn } from "@/lib/utils";

export function AudioBriefingPlayer({
  durationSeconds = 60,
  transcript,
  topicName,
  autoPlay = false,
}: {
  durationSeconds?: number;
  transcript: string;
  topicName: string;
  autoPlay?: boolean;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.25 | 1.5>(1);
  const [showTranscript, setShowTranscript] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (autoPlay) setIsPlaying(true);
  }, [autoPlay]);

  useEffect(() => {
    if (isPlaying) {
      timerRef.current = setInterval(() => {
        setCurrentTime((prev) => {
          if (prev >= durationSeconds) {
            setIsPlaying(false);
            return 0;
          }
          return prev + 1 * playbackRate;
        });
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, durationSeconds, playbackRate]);

  const togglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const progressPct = Math.min(100, (currentTime / durationSeconds) * 100);

  const cycleSpeed = () => {
    if (playbackRate === 1) setPlaybackRate(1.25);
    else if (playbackRate === 1.25) setPlaybackRate(1.5);
    else setPlaybackRate(1);
  };

  return (
    <div className="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? "Pause 60s Situation Briefing" : "Play 60s Situation Briefing"}
            aria-pressed={isPlaying}
            className="flex size-11 items-center justify-center rounded-full bg-[var(--accent-deep)] text-white shadow-sm transition-transform hover:scale-105 active:scale-95"
          >
            {isPlaying ? <Pause className="size-5" /> : <Play className="ml-0.5 size-5" />}
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                Audio briefing
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#edf5ee] px-2 py-0.5 text-[10px] font-medium text-[var(--success)]">
                <Headphones className="size-2.5" /> 60-second briefing
              </span>
            </div>
            <p className="truncate text-sm font-medium text-[var(--foreground)]">
              Listen to today&apos;s executive summary
            </p>
          </div>
        </div>

        {/* Sound Wave Animation & Speed Pill */}
        <div className="flex items-center gap-4">
          <div
            className="flex h-7 items-center gap-1 px-2 py-1"
            aria-hidden="true"
          >
            <span
              className={cn(
                "w-1 rounded-full bg-[var(--accent)] transition-all",
                isPlaying ? "animate-wave-1" : "h-1 opacity-40",
              )}
            />
            <span
              className={cn(
                "w-1 rounded-full bg-[var(--accent)] transition-all",
                isPlaying ? "animate-wave-2" : "h-2 opacity-40",
              )}
            />
            <span
              className={cn(
                "w-1 rounded-full bg-[var(--accent-deep)] transition-all",
                isPlaying ? "animate-wave-3" : "h-3 opacity-40",
              )}
            />
            <span
              className={cn(
                "w-1 rounded-full bg-[var(--accent)] transition-all",
                isPlaying ? "animate-wave-4" : "h-2 opacity-40",
              )}
            />
            <span
              className={cn(
                "w-1 rounded-full bg-[var(--accent)] transition-all",
                isPlaying ? "animate-wave-5" : "h-1 opacity-40",
              )}
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={cycleSpeed}
              className="h-9 min-w-10 px-2 font-mono text-xs text-[var(--muted)] hover:text-[var(--foreground)]"
              aria-label="Change playback speed"
              title="Change playback speed"
            >
              {playbackRate}x
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowTranscript(true)}
              className="min-h-9 min-w-9 gap-1 px-2 text-xs text-[var(--muted)] hover:text-[var(--foreground)]"
              aria-label="Open audio briefing transcript"
            >
              <FileText className="size-3.5" />
              <span className="hidden sm:inline">Transcript</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Scrub & Progress Bar */}
      <div className="mt-3 flex items-center gap-3">
        <span className="w-9 font-mono text-xs tabular-nums text-[var(--muted)]">
          {formatTime(currentTime)}
        </span>
        <input
          type="range"
          min="0"
          max={durationSeconds}
          step="0.1"
          value={currentTime}
          onChange={(event) => setCurrentTime(Number(event.target.value))}
          aria-label="Briefing progress"
          aria-valuetext={`${formatTime(currentTime)} of ${formatTime(durationSeconds)}`}
          className="audio-progress h-2 min-w-0 flex-1 cursor-pointer rounded-full"
          style={{
            background: `linear-gradient(to right, var(--accent) ${progressPct}%, var(--background) ${progressPct}%)`,
          }}
        />
        <span className="w-9 text-right font-mono text-xs tabular-nums text-[var(--muted)]">
          {formatTime(durationSeconds)}
        </span>
      </div>

      {/* Transcript Dialog */}
      <Dialog.Root open={showTranscript} onOpenChange={setShowTranscript}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[min(92vw,560px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-2xl focus:outline-none">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Dialog.Title className="text-lg font-semibold">
                  Audio Briefing Transcript
                </Dialog.Title>
                <Dialog.Description className="text-xs text-[var(--muted)]">
                  {topicName} · 60s Situation Summary
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close transcript"
                  className="inline-flex size-10 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </Dialog.Close>
            </div>
            <div className="mt-4 rounded-xl border border-[var(--card-border)] bg-[var(--background)] p-4 text-sm leading-relaxed text-[var(--foreground)]/90">
              {transcript}
            </div>
            <div className="mt-4 flex justify-end">
              <Button variant="outline" size="sm" onClick={() => setShowTranscript(false)}>
                Close
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
