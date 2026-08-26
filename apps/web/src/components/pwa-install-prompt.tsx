"use client";

import * as React from "react";
import { useState, useEffect } from "react";
import { Download, Sparkles, WifiOff, X } from "lucide-react";
import { Button } from "./ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    // Check online/offline status
    const updateOnlineStatus = () => setIsOffline(!navigator.onLine);
    window.addEventListener("online", updateOnlineStatus);
    window.addEventListener("offline", updateOnlineStatus);
    setIsOffline(!navigator.onLine);

    // Capture PWA install prompt
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      // Check if dismissed previously in session
      const dismissed = sessionStorage.getItem("pwa_prompt_dismissed");
      if (!dismissed) setShowBanner(true);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => {
      window.removeEventListener("online", updateOnlineStatus);
      window.removeEventListener("offline", updateOnlineStatus);
      window.removeEventListener("beforeinstallprompt", handler);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setShowBanner(false);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setShowBanner(false);
    sessionStorage.setItem("pwa_prompt_dismissed", "true");
  };

  if (isOffline) {
    return (
      <div className="sticky top-14 z-30 flex items-center justify-center gap-2 bg-amber-500/20 px-4 py-2 text-xs font-medium text-amber-300 backdrop-blur border-b border-amber-500/30">
        <WifiOff className="size-3.5" />
        <span>You are currently offline. Serving cached briefings and bookmarked articles.</span>
      </div>
    );
  }

  if (!showBanner) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-40 mx-auto max-w-md rounded-2xl border border-[var(--accent)]/40 bg-[var(--card)] p-4 shadow-2xl backdrop-blur-md sm:bottom-6 sm:right-6 sm:left-auto">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-[var(--accent)] text-white shadow-md">
            <Sparkles className="size-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[var(--foreground)]">Install News PWA</p>
            <p className="text-xs text-[var(--muted)]">Get fast offline intelligence updates on your device.</p>
          </div>
        </div>

        <button onClick={handleDismiss} className="rounded p-1 text-[var(--muted)] hover:text-white">
          <X className="size-3.5" />
        </button>
      </div>

      <div className="mt-3 flex items-center justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={handleDismiss} className="h-7 text-xs">
          Not now
        </Button>
        <Button variant="default" size="sm" onClick={handleInstall} className="h-7 gap-1 text-xs">
          <Download className="size-3" />
          <span>Install</span>
        </Button>
      </div>
    </div>
  );
}
