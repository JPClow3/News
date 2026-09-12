"use client";

import { useState } from "react";
import { FileText, Headphones, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "./ui/button";

export function AudioBriefingPlayer({
  transcript,
  topicName,
  audioUrl,
  autoPlay = false,
}: {
  durationSeconds?: number;
  transcript: string;
  topicName: string;
  audioUrl?: string;
  autoPlay?: boolean;
}) {
  const [showTranscript, setShowTranscript] = useState(false);
  const [audioFailed, setAudioFailed] = useState(false);

  return (
    <div className="ledger-sheet rounded-xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <Headphones className="mt-1 size-5 shrink-0 text-[var(--accent-deep)]" aria-hidden />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[var(--foreground)]">Audio briefing</h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              {audioUrl && !audioFailed ? "Listen to the summary or read the transcript." : "Audio is not available yet. Read the briefing transcript below."}
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => setShowTranscript(true)} className="min-h-10 gap-2" aria-label="Open audio briefing transcript">
          <FileText className="size-4" aria-hidden />
          Read transcript
        </Button>
      </div>
      {audioUrl && !audioFailed && (
        <audio key={audioUrl} controls preload="metadata" autoPlay={autoPlay} src={audioUrl} onError={() => setAudioFailed(true)} aria-label={`${topicName} audio briefing`} className="mt-4 w-full">
          Your browser does not support audio playback. Read the transcript instead.
        </audio>
      )}
      {audioFailed && <p role="status" className="mt-3 text-sm text-[var(--warning)]">The recording could not be loaded. The transcript is still available.</p>}
      <Dialog.Root open={showTranscript} onOpenChange={setShowTranscript}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
          <Dialog.Content className="ledger-sheet fixed left-1/2 top-1/2 z-50 max-h-[85dvh] w-[min(92vw,560px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl p-5 focus:outline-none sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Dialog.Title className="font-serif text-xl font-bold">Audio Briefing Transcript</Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-[var(--muted)]">{topicName}</Dialog.Description>
              </div>
              <Dialog.Close aria-label="Close transcript" className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--accent-soft)]"><X className="size-4" aria-hidden /></Dialog.Close>
            </div>
            <p className="mt-5 whitespace-pre-line text-sm leading-7 text-[var(--foreground)]">{transcript}</p>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
