"use client";

import * as React from "react";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  Scale,
  Search,
} from "lucide-react";
import { OUTLETS_DIRECTORY, type OutletProfile } from "@/lib/mock-data";
import { framingLabel } from "@news/core";
import { Badge } from "./ui/badge";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  "All Outlets",
  "Wire Service",
  "Mainstream Press",
  "Broadcast",
  "Financial",
  "Digital Native",
] as const;

export function OutletsDirectory() {
  const [selectedCategory, setSelectedCategory] = useState<string>("All Outlets");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOutlet, setSelectedOutlet] = useState<OutletProfile | null>(null);

  const filteredOutlets = OUTLETS_DIRECTORY.filter((o) => {
    if (selectedCategory !== "All Outlets" && o.category !== selectedCategory) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = o.name.toLowerCase().includes(q);
      const matchDomain = o.domain.toLowerCase().includes(q);
      const matchDesc = o.description.toLowerCase().includes(q);
      if (!matchName && !matchDomain && !matchDesc) return false;
    }
    return true;
  });

  return (
    <div className="space-y-8">
      {/* Hero Intro */}
      <div className="relative overflow-hidden rounded-3xl border border-[var(--card-border)] bg-gradient-to-b from-white/[0.05] via-white/[0.02] to-transparent p-6 sm:p-10 shadow-2xl">
        <div
          className="aurora-blob -top-24 right-0 size-72"
          style={{ background: "var(--accent)" }}
        />
        <div
          className="aurora-blob -bottom-32 left-10 size-64"
          style={{ background: "var(--right-color)", animationDelay: "-9s" }}
        />

        <div className="relative">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-[var(--accent)]">
              Transparency & Calibration
            </span>
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl text-gradient">
            Media Bias & Reliability Map
          </h1>
          <p className="mt-2 max-w-2xl text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
            Every score in this app distinguishes between an outlet&apos;s baseline editorial lean and an individual article&apos;s framing. Explore how global publications are mapped across political axes and fact-checking reliability standards.
          </p>
        </div>
      </div>

      {/* Interactive 2D Spectrum Map Visualizer */}
      <div className="rounded-3xl border border-[var(--card-border)] bg-gradient-to-b from-white/[0.02] to-black/40 p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-6">
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[var(--foreground)] flex items-center gap-2">
              <Scale className="size-4 text-[var(--accent)]" /> Global Media Spectrum
            </h3>
            <p className="text-xs text-[var(--muted)]">
              Horizontal: Political Lean (-100 Left to +100 Right) · Vertical: Factuality & Sourcing Reliability
            </p>
          </div>
          <Badge variant="outline" className="text-xs">
            {OUTLETS_DIRECTORY.length} Calibrated Outlets
          </Badge>
        </div>

        {/* 2D Coordinate Grid */}
        <div className="relative h-72 sm:h-84 w-full rounded-2xl border border-white/10 bg-black/40 p-4 overflow-hidden">
          {/* Background Grid Lines */}
          <div className="absolute inset-0 grid grid-cols-6 grid-rows-4 pointer-events-none opacity-20 divide-x divide-y divide-white/20" />

          {/* Center Vertical Axis (Center / Neutral) */}
          <div className="absolute inset-y-0 left-1/2 w-0.5 bg-white/20 -translate-x-1/2" />

          {/* Spectrum Quadrant Labels */}
          <div className="absolute top-2 left-3 text-[10px] uppercase font-bold tracking-widest text-[var(--left-color)] opacity-70">
            Left / High Reliability
          </div>
          <div className="absolute top-2 right-3 text-[10px] uppercase font-bold tracking-widest text-[var(--right-color)] opacity-70">
            Right / High Reliability
          </div>
          <div className="absolute bottom-2 left-3 text-[10px] uppercase font-bold tracking-widest text-[var(--left-color)] opacity-40">
            Left / Variable
          </div>
          <div className="absolute bottom-2 right-3 text-[10px] uppercase font-bold tracking-widest text-[var(--right-color)] opacity-40">
            Right / Variable
          </div>

          {/* Outlet Pins */}
          {OUTLETS_DIRECTORY.map((outlet) => {
            // Map lean -100..+100 to 5%..95% X
            const posX = ((outlet.baselineLean + 100) / 200) * 88 + 6;
            // Map reliability 60..100 to 80%..15% Y (higher reliability = higher up)
            const posY = 100 - ((outlet.reliabilityScore - 60) / 40) * 75 - 12;

            const isSelected = selectedOutlet?.id === outlet.id;

            return (
              <motion.button
                key={outlet.id}
                type="button"
                whileHover={{ scale: 1.15 }}
                onClick={() => setSelectedOutlet(outlet)}
                className={cn(
                  "absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-md transition-all",
                  isSelected
                    ? "bg-[var(--accent)] text-white ring-4 ring-[var(--accent)]/40 scale-110"
                    : outlet.baselineLean < -12
                      ? "bg-blue-600/80 text-white border border-blue-400/40 hover:bg-blue-600"
                      : outlet.baselineLean > 12
                        ? "bg-rose-600/80 text-white border border-rose-400/40 hover:bg-rose-600"
                        : "bg-slate-700/80 text-white border border-slate-500/40 hover:bg-slate-700",
                )}
                style={{ left: `${posX}%`, top: `${posY}%` }}
                title={`${outlet.name} (Lean: ${outlet.baselineLean}, Reliability: ${outlet.reliabilityScore}%)`}
              >
                {outlet.name}
              </motion.button>
            );
          })}
        </div>

        {/* Selected Outlet Quick View */}
        {selectedOutlet && (
          <div className="mt-4 rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-4 text-xs transition-all">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-white">{selectedOutlet.name}</span>
                <Badge variant="outline">{selectedOutlet.category}</Badge>
                <span className="text-[var(--muted)]">· {selectedOutlet.country}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-emerald-300">
                  Reliability: <span className="font-bold">{selectedOutlet.reliabilityScore}%</span>
                </span>
                <span className="font-mono text-[var(--foreground)]">
                  Lean: <span className="font-bold">{framingLabel(selectedOutlet.baselineLean)} ({selectedOutlet.baselineLean > 0 ? `+${selectedOutlet.baselineLean}` : selectedOutlet.baselineLean})</span>
                </span>
              </div>
            </div>
            <p className="mt-2 text-[var(--foreground)]/85 leading-relaxed">{selectedOutlet.description}</p>
          </div>
        )}
      </div>

      {/* Outlets Directory List */}
      <div className="space-y-4">
        {/* Search & Category Filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="text"
              placeholder="Search outlets by name, country, or domain..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 w-full rounded-xl border border-[var(--card-border)] bg-black/40 pl-9 pr-4 text-xs text-[var(--foreground)] placeholder-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-lg px-3 py-1 font-medium transition-colors whitespace-nowrap ${
                  selectedCategory === cat
                    ? "bg-[var(--accent)] text-white shadow-sm"
                    : "text-[var(--muted)] hover:bg-white/5 hover:text-white"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Directory Grid */}
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredOutlets.map((outlet) => (
            <div
              key={outlet.id}
              id={outlet.id}
              className="flex flex-col justify-between rounded-2xl border border-[var(--card-border)] bg-white/[0.015] p-5 transition-all hover:border-white/20 hover:bg-white/[0.03]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-semibold text-sm text-[var(--foreground)]">{outlet.name}</h4>
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.2 text-[10px] font-semibold",
                      outlet.baselineLean < -12
                        ? "bg-blue-500/15 text-blue-300"
                        : outlet.baselineLean > 12
                          ? "bg-rose-500/15 text-rose-300"
                          : "bg-slate-500/15 text-slate-300",
                    )}
                  >
                    {framingLabel(outlet.baselineLean)}
                  </span>
                </div>

                <div className="mt-1 flex items-center gap-2 text-xs text-[var(--muted)]">
                  <span>{outlet.category}</span>
                  <span>·</span>
                  <span>{outlet.country}</span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[var(--foreground)]/80 line-clamp-3">
                  {outlet.description}
                </p>
              </div>

              <div className="mt-4 border-t border-white/5 pt-3 text-xs">
                <div className="flex items-center justify-between text-[11px] text-[var(--muted)]">
                  <span>Ownership: {outlet.ownership}</span>
                  <span className="font-medium text-emerald-400">{outlet.reliabilityScore}% reliable</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
