import { useRef, useEffect } from "react";
import { useWavesurfer } from "@wavesurfer/react";
import { motion } from "motion/react";
import { Play, Pause, Download } from "lucide-react";
import Button from "./button";

interface WaveformProps {
  url: string;
  filename?: string;
  label?: string;
}

export default function Waveform({ url, filename, label }: WaveformProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { wavesurfer, isPlaying } = useWavesurfer({
    container: containerRef,
    waveColor: "#c44a15",
    progressColor: "#e84d0e",
    cursorColor: "transparent",
    backend: "MediaElement",
    barWidth: 2,
    barGap: 1,
    barRadius: 3,
    height: 64,
    normalize: true,
  });

  useEffect(() => {
    if (wavesurfer && url) {
      wavesurfer.load(url);
    }
  }, [url, wavesurfer]);

  const toggle = () => wavesurfer?.playPause();

  return (
    <motion.div
      className="space-y-3"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      {label && (
        <p className="text-xs font-medium uppercase tracking-widest text-muted-light dark:text-muted-dark">
          {label}
        </p>
      )}

      <div
        ref={containerRef}
        className="w-full rounded-xl border border-border-light dark:border-border-dark bg-elevated-light/60 dark:bg-elevated-dark/60 p-3 overflow-hidden"
      />

      <div className="flex items-center gap-2">
        <Button
          onClick={toggle}
          variant="secondary"
          size="sm"
          icon={isPlaying ? <Pause size={14} /> : <Play size={14} />}
        >
          {isPlaying ? "Pause" : "Play"}
        </Button>

        <motion.a
          href={url}
          download={filename ?? `audio-${Date.now()}.wav`}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium border border-border-light dark:border-border-dark text-text-light dark:text-text-dark hover:bg-elevated-light dark:hover:bg-elevated-dark transition-colors duration-150"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
        >
          <Download size={14} />
          Download
        </motion.a>
      </div>
    </motion.div>
  );
}
