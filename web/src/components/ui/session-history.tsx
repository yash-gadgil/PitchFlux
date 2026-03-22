import { motion } from "motion/react";
import { Clock, Trash2 } from "lucide-react";
import type { HistoryEntry } from "@/lib/types";

interface SessionHistoryProps {
  entries: HistoryEntry[];
  onLoad: (entry: HistoryEntry) => void;
  onClear: () => void;
}

function timeAgo(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

const MODE_LABELS: Record<string, string> = {
  classic_808: "808",
  sine_sub: "Sub",
  acid: "Acid",
  pluck: "Pluck",
  drums: "Drums",
};

export default function SessionHistory({
  entries,
  onLoad,
  onClear,
}: SessionHistoryProps) {
  if (entries.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
      className="mt-6 border border-border-light dark:border-border-dark rounded-2xl overflow-hidden bg-surface-light/60 dark:bg-surface-dark/60"
    >
      {/* header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border-light dark:border-border-dark">
        <span className="font-display text-base tracking-widest text-accent uppercase">
          Recent
        </span>
        <button
          onClick={onClear}
          className="text-muted-light dark:text-muted-dark hover:text-red-500 transition-colors cursor-pointer"
          title="Clear history"
        >
          <Trash2 size={14} />
        </button>
      </div>

      {/* list */}
      <div className="divide-y divide-border-light dark:divide-border-dark">
        {entries.map((entry) => (
          <button
            key={entry.jobId}
            onClick={() => onLoad(entry)}
            className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-elevated-light/40 dark:hover:bg-elevated-dark/40 transition-colors cursor-pointer group"
          >
            <Clock
              size={14}
              className="shrink-0 text-muted-light dark:text-muted-dark"
            />

            <div className="flex-1 min-w-0">
              <p className="text-sm text-text-light dark:text-text-dark truncate">
                {entry.fileName || "Recording"}
              </p>
            </div>

            <span className="shrink-0 text-xs font-medium text-accent px-2 py-0.5 rounded-md bg-accent/10">
              {MODE_LABELS[entry.synthMode] ?? entry.synthMode}
            </span>

            <span className="shrink-0 text-xs text-muted-light dark:text-muted-dark">
              {timeAgo(entry.timestamp)}
            </span>
          </button>
        ))}
      </div>
    </motion.div>
  );
}
