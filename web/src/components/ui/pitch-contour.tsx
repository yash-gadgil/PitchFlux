import { useRef, useEffect } from "react";
import { motion } from "motion/react";
import { Music } from "lucide-react";
import type { PitchData } from "@/lib/types";

interface PitchContourProps {
  data: PitchData;
}

const NOTE_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];

function midiToName(midi: number) {
  const note = NOTE_NAMES[midi % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${note}${octave}`;
}

function freqToMidi(f: number) {
  return 69 + 12 * Math.log2(f / 440);
}

export default function PitchContour({ data }: PitchContourProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const W = rect.width * dpr;
    const H = rect.height * dpr;
    canvas.width = W;
    canvas.height = H;
    ctx.scale(dpr, dpr);
    const w = rect.width;
    const h = rect.height;

    ctx.clearRect(0, 0, w, h);

    // gather valid frequencies for range
    const allFreqs: number[] = [];
    for (const f of data.cleaned_frequency) {
      if (f != null && f > 0) allFreqs.push(f);
    }
    if (allFreqs.length === 0) return;

    const minF = Math.min(...allFreqs) * 0.8;
    const maxF = Math.max(...allFreqs) * 1.3;
    const logMin = Math.log2(minF);
    const logMax = Math.log2(maxF);

    const tMin = data.time[0];
    const tMax = data.time[data.time.length - 1];
    const tRange = tMax - tMin || 1;

    const pad = { top: 8, bottom: 20, left: 36, right: 8 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;

    const xOf = (t: number) => pad.left + ((t - tMin) / tRange) * cw;
    const yOf = (f: number) =>
      pad.top + ch - ((Math.log2(f) - logMin) / (logMax - logMin)) * ch;

    // ── grid lines at each C note ──
    const midiLow = Math.floor(freqToMidi(minF));
    const midiHigh = Math.ceil(freqToMidi(maxF));

    ctx.font = "10px -apple-system, system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    for (let m = midiLow; m <= midiHigh; m++) {
      if (m % 12 !== 0 && m % 12 !== 7) continue; // only C and G notes
      const freq = 440 * Math.pow(2, (m - 69) / 12);
      if (freq < minF || freq > maxF) continue;
      const y = yOf(freq);

      ctx.strokeStyle =
        m % 12 === 0
          ? "rgba(138, 130, 120, 0.25)"
          : "rgba(138, 130, 120, 0.1)";
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();

      ctx.fillStyle = "rgba(138, 130, 120, 0.6)";
      ctx.fillText(midiToName(m), pad.left - 4, y);
    }

    // ── time axis labels ──
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "rgba(138, 130, 120, 0.5)";
    const tSteps = Math.min(6, Math.floor(tRange));
    for (let i = 0; i <= tSteps; i++) {
      const t = tMin + (tRange * i) / tSteps;
      ctx.fillText(`${t.toFixed(1)}s`, xOf(t), h - pad.bottom + 4);
    }

    // ── raw pitch (faint dots) ──
    ctx.fillStyle = "rgba(232, 77, 14, 0.12)";
    for (let i = 0; i < data.time.length; i++) {
      const f = data.raw_frequency[i];
      if (f == null || f <= 0) continue;
      const x = xOf(data.time[i]);
      const y = yOf(f);
      ctx.beginPath();
      ctx.arc(x, y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // ── cleaned pitch (solid line) ──
    ctx.strokeStyle = "#e84d0e";
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    let drawing = false;
    for (let i = 0; i < data.time.length; i++) {
      const f = data.cleaned_frequency[i];
      if (f == null || f <= 0) {
        if (drawing) {
          ctx.stroke();
          drawing = false;
        }
        continue;
      }
      const x = xOf(data.time[i]);
      const y = yOf(f);
      if (!drawing) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        drawing = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    if (drawing) ctx.stroke();
  }, [data]);

  return (
    <motion.div
      className="space-y-2"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-widest text-muted-light dark:text-muted-dark">
          Pitch Contour
        </p>
        <div className="flex items-center gap-3 text-xs text-muted-light dark:text-muted-dark">
          {data.detected_key && (
            <span className="flex items-center gap-1">
              <Music size={12} className="text-accent" />
              <span className="font-display text-sm text-accent tracking-wide">
                {data.detected_key}
              </span>
            </span>
          )}
          {data.detected_bpm != null && (
            <span>
              <span className="font-display text-sm text-accent tracking-wide">
                {data.detected_bpm}
              </span>{" "}
              BPM
            </span>
          )}
        </div>
      </div>

      <div className="w-full rounded-xl border border-border-light dark:border-border-dark bg-elevated-light/60 dark:bg-elevated-dark/60 overflow-hidden">
        <canvas
          ref={canvasRef}
          className="w-full"
          style={{ height: 140, display: "block" }}
        />
      </div>
    </motion.div>
  );
}
