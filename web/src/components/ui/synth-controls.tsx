import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import type { SynthParams, TrackType, Quality } from "@/lib/types";
import { ChevronDown, Mic2, Drum, Zap, Gem } from "lucide-react";
import { useState } from "react";

interface SynthControlsProps {
  params: SynthParams;
  onChange: (p: SynthParams) => void;
  disabled?: boolean;
}

const MODES = [
  { value: "classic_808" as const, label: "808" },
  { value: "sine_sub" as const, label: "Sub" },
  { value: "acid" as const, label: "Acid" },
  { value: "pluck" as const, label: "Pluck" },
];

const OCTAVES = [
  { value: 1 as const, label: "-1 oct" },
  { value: 2 as const, label: "-2 oct" },
  { value: 3 as const, label: "-3 oct" },
];

const TRACK_TYPES: { value: TrackType; label: string; icon: typeof Mic2 }[] = [
  { value: "bass", label: "Bass", icon: Mic2 },
  { value: "drums", label: "Drums", icon: Drum },
];

const QUALITIES: { value: Quality; label: string; icon: typeof Zap }[] = [
  { value: "fast", label: "Fast", icon: Zap },
  { value: "accurate", label: "Accurate", icon: Gem },
];

function Toggle({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => !disabled && onChange(!checked)}
      className={cn(
        "flex items-center gap-2 text-sm transition-colors cursor-pointer",
        disabled && "opacity-40 pointer-events-none"
      )}
    >
      <span
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 transition-colors duration-200",
          checked
            ? "bg-accent border-accent"
            : "bg-border-light dark:bg-border-dark border-border-light dark:border-border-dark"
        )}
      >
        <span
          className={cn(
            "pointer-events-none inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform duration-200 mt-[1px]",
            checked ? "translate-x-[15px]" : "translate-x-[1px]"
          )}
        />
      </span>
      <span className="text-text-light dark:text-text-dark">{label}</span>
    </button>
  );
}

export default function SynthControls({
  params,
  onChange,
  disabled,
}: SynthControlsProps) {
  const [expanded, setExpanded] = useState(false);
  const isDrums = params.track_type === "drums";

  const set = <K extends keyof SynthParams>(key: K, val: SynthParams[K]) =>
    onChange({ ...params, [key]: val });

  return (
    <div className="space-y-3">
      {/* ── Track type: Bass / Drums (always visible) ── */}
      <div className="grid grid-cols-2 gap-1.5">
        {TRACK_TYPES.map((t) => {
          const Icon = t.icon;
          const active = params.track_type === t.value;
          return (
            <button
              key={t.value}
              type="button"
              disabled={disabled}
              onClick={() => set("track_type", t.value)}
              className={cn(
                "flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium border transition-all duration-150 cursor-pointer",
                active
                  ? "bg-accent text-white border-accent shadow-sm shadow-accent/20"
                  : "bg-elevated-light/60 dark:bg-elevated-dark/60 text-text-light dark:text-text-dark border-border-light dark:border-border-dark hover:border-muted-light dark:hover:border-muted-dark"
              )}
            >
              <Icon size={16} />
              {t.label}
            </button>
          );
        })}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="border border-border-light dark:border-border-dark rounded-xl overflow-hidden"
      >
        {/* collapse header */}
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="w-full flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-elevated-light/40 dark:hover:bg-elevated-dark/40 transition-colors"
        >
          <span className="font-display text-base tracking-widest text-accent uppercase">
            {isDrums ? "Drum Kit" : "Synthesis"}
          </span>
          <div className="flex items-center gap-2">
            {!expanded && (
              <span className="text-xs text-muted-light dark:text-muted-dark font-medium">
                {isDrums ? (
                  "Auto kit"
                ) : (
                  <>
                    {MODES.find((m) => m.value === params.synth_mode)?.label}{" "}
                    &middot;{" "}
                    {OCTAVES.find((o) => o.value === params.octave_shift)?.label}
                    {params.harmony ? " + Harmony" : ""}
                  </>
                )}
              </span>
            )}
            <motion.span
              animate={{ rotate: expanded ? 180 : 0 }}
              transition={{ duration: 0.2 }}
            >
              <ChevronDown
                size={16}
                className="text-muted-light dark:text-muted-dark"
              />
            </motion.span>
          </div>
        </button>

        {/* expanded panel */}
        <motion.div
          initial={false}
          animate={{ height: expanded ? "auto" : 0, opacity: expanded ? 1 : 0 }}
          transition={{ duration: 0.25, ease: "easeInOut" }}
          className="overflow-hidden"
        >
          <div className="px-4 pb-5 pt-1 space-y-5">
            {isDrums ? (
              /* ───────── DRUM MODE ───────── */
              <>
                <p className="text-sm text-muted-light dark:text-muted-dark leading-relaxed">
                  Beatbox a rhythm &mdash; boots, cats and hi-hats. Each hit is
                  detected and rebuilt as a{" "}
                  <span className="text-text-light dark:text-text-dark font-medium">
                    kick
                  </span>
                  ,{" "}
                  <span className="text-text-light dark:text-text-dark font-medium">
                    snare
                  </span>{" "}
                  or{" "}
                  <span className="text-text-light dark:text-text-dark font-medium">
                    hi-hat
                  </span>
                  .
                </p>

                <div className="pt-2 border-t border-border-light dark:border-border-dark space-y-3">
                  <label className="text-xs font-medium uppercase tracking-wider text-muted-light dark:text-muted-dark">
                    Features
                  </label>
                  <Toggle
                    label="Snap to BPM"
                    checked={params.quantize_bpm}
                    onChange={(v) => set("quantize_bpm", v)}
                    disabled={disabled}
                  />
                </div>
              </>
            ) : (
              /* ───────── BASS MODE ───────── */
              <>
                {/* Voice */}
                <div className="space-y-2">
                  <label className="text-xs font-medium uppercase tracking-wider text-muted-light dark:text-muted-dark">
                    Voice
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {MODES.map((m) => (
                      <button
                        key={m.value}
                        type="button"
                        disabled={disabled}
                        onClick={() => set("synth_mode", m.value)}
                        className={cn(
                          "py-2 rounded-lg text-sm font-medium transition-all duration-150 cursor-pointer",
                          params.synth_mode === m.value
                            ? "bg-accent text-white shadow-sm shadow-accent/20"
                            : "bg-elevated-light/60 dark:bg-elevated-dark/60 text-text-light dark:text-text-dark hover:bg-border-light/40 dark:hover:bg-border-dark/40"
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Octave */}
                <div className="space-y-2">
                  <label className="text-xs font-medium uppercase tracking-wider text-muted-light dark:text-muted-dark">
                    Octave
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {OCTAVES.map((o) => (
                      <button
                        key={o.value}
                        type="button"
                        disabled={disabled}
                        onClick={() => set("octave_shift", o.value)}
                        className={cn(
                          "py-2 rounded-lg text-sm font-medium transition-all duration-150 cursor-pointer",
                          params.octave_shift === o.value
                            ? "bg-accent text-white shadow-sm shadow-accent/20"
                            : "bg-elevated-light/60 dark:bg-elevated-dark/60 text-text-light dark:text-text-dark hover:bg-border-light/40 dark:hover:bg-border-dark/40"
                        )}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Attack / Release */}
                <div className="space-y-3">
                  <SliderRow
                    label="Attack"
                    value={params.attack_ms}
                    min={10}
                    max={200}
                    step={5}
                    unit="ms"
                    onChange={(v) => set("attack_ms", v)}
                    disabled={disabled}
                  />
                  <SliderRow
                    label="Release"
                    value={params.release_ms}
                    min={50}
                    max={500}
                    step={10}
                    unit="ms"
                    onChange={(v) => set("release_ms", v)}
                    disabled={disabled}
                  />
                </div>

                {/* Feature toggles */}
                <div className="pt-2 border-t border-border-light dark:border-border-dark space-y-3">
                  <label className="text-xs font-medium uppercase tracking-wider text-muted-light dark:text-muted-dark">
                    Features
                  </label>
                  <div className="flex flex-wrap gap-x-5 gap-y-3">
                    <Toggle
                      label="Snap to Key"
                      checked={params.quantize_key}
                      onChange={(v) => set("quantize_key", v)}
                      disabled={disabled}
                    />
                    <Toggle
                      label="Snap to BPM"
                      checked={params.quantize_bpm}
                      onChange={(v) => set("quantize_bpm", v)}
                      disabled={disabled}
                    />
                    <Toggle
                      label="Harmony"
                      checked={params.harmony}
                      onChange={(v) => set("harmony", v)}
                      disabled={disabled}
                    />
                  </div>
                </div>
              </>
            )}

            {/* ── Quality (both modes) ── */}
            <div className="pt-2 border-t border-border-light dark:border-border-dark space-y-2">
              <label className="text-xs font-medium uppercase tracking-wider text-muted-light dark:text-muted-dark">
                Quality
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {QUALITIES.map((qOpt) => {
                  const Icon = qOpt.icon;
                  const active = params.quality === qOpt.value;
                  return (
                    <button
                      key={qOpt.value}
                      type="button"
                      disabled={disabled}
                      onClick={() => set("quality", qOpt.value)}
                      className={cn(
                        "flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all duration-150 cursor-pointer",
                        active
                          ? "bg-accent text-white shadow-sm shadow-accent/20"
                          : "bg-elevated-light/60 dark:bg-elevated-dark/60 text-text-light dark:text-text-dark hover:bg-border-light/40 dark:hover:bg-border-dark/40"
                      )}
                    >
                      <Icon size={14} />
                      {qOpt.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-light dark:text-muted-dark">
                {params.quality === "fast"
                  ? "Quick render for experimenting."
                  : "Slower, more precise pitch tracking."}
              </p>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}

/* ── Slider helper ── */

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
  disabled,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-baseline">
        <span className="text-xs font-medium text-muted-light dark:text-muted-dark uppercase tracking-wider">
          {label}
        </span>
        <span className="font-display text-sm text-accent tabular-nums">
          {value}
          <span className="text-xs text-muted-light dark:text-muted-dark ml-0.5">
            {unit}
          </span>
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        disabled={disabled}
        className="synth-slider w-full"
      />
    </div>
  );
}
