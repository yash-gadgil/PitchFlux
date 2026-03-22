import { ReactMediaRecorder } from "react-media-recorder";
import { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Mic,
  Square,
  Pause,
  Play,
  Upload,
  Zap,
  RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import Button from "./button";
import Waveform from "./waveform";
import SynthControls from "./synth-controls";
import ProgressSteps from "./progress-steps";
import PitchContour from "./pitch-contour";
import SessionHistory from "./session-history";
import {
  useUploadAudio,
  useJob,
  usePitchData,
  buildUploadForm,
} from "../../hooks/audio";
import { useSessionHistory } from "../../hooks/useSessionHistory";
import { fetchResultAsObjectUrl } from "../../lib/fetchResultBlob";
import { convertBlobToWavFile } from "../../lib/wavConversion";
import {
  DEFAULT_SYNTH_PARAMS,
  type SynthParams,
  type HistoryEntry,
} from "../../lib/types";

export default function AudioRecorder() {
  // ── core state ─────────────────────────────────────────────────────
  const [currentUrl, setCurrentUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const prevUrlRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const upload = useUploadAudio();
  const [jobId, setJobId] = useState<string | null>(null);
  const [completedJobId, setCompletedJobId] = useState<string | null>(null);
  const jobQuery = useJob(jobId ?? undefined);
  const pitchQuery = usePitchData(completedJobId ?? undefined);
  const [fluxedUrl, setFluxedUrl] = useState<string | null>(null);
  const [fluxedFilename, setFluxedFilename] = useState<string | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // synthesis parameters
  const [synthParams, setSynthParams] = useState<SynthParams>(DEFAULT_SYNTH_PARAMS);

  // recording timer
  const [isRecActive, setIsRecActive] = useState(false);
  const [recElapsed, setRecElapsed] = useState(0);

  // session history
  const { entries: historyEntries, addEntry, clearHistory } = useSessionHistory();

  // ── effects ────────────────────────────────────────────────────────

  useEffect(() => {
    if (error) {
      const id = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(id);
    }
  }, [error]);

  useEffect(() => {
    if (!isRecActive) return;
    const id = setInterval(() => setRecElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [isRecActive]);

  // fetch result when job finishes
  useEffect(() => {
    if (!jobId || jobQuery.data?.status !== "done") return;
    const finishedId = jobId;
    (async () => {
      try {
        const { url, filename } = await fetchResultAsObjectUrl(finishedId);
        setFluxedUrl(url);
        setFluxedFilename(filename ?? `processed-${finishedId}.wav`);
        setCompletedJobId(finishedId);
        setJobId(null);

        // save to session history
        addEntry({
          jobId: finishedId,
          timestamp: Date.now(),
          fileName: fileName || "Recording",
          synthMode:
            synthParams.track_type === "drums"
              ? "drums"
              : synthParams.synth_mode,
        });
      } catch (err) {
        console.error("Failed to fetch result:", err);
        setError("Failed to download processed audio");
        setJobId(null);
      }
    })();
  }, [jobId, jobQuery.data?.status]);

  // clean up object URLs
  useEffect(() => {
    if (prevUrlRef.current && prevUrlRef.current !== currentUrl) {
      try { URL.revokeObjectURL(prevUrlRef.current); } catch { /* empty */ }
    }
    prevUrlRef.current = currentUrl;
    return () => {
      if (prevUrlRef.current) {
        try { URL.revokeObjectURL(prevUrlRef.current); } catch { /* empty */ }
        prevUrlRef.current = null;
      }
    };
  }, [currentUrl]);

  // ── handlers ───────────────────────────────────────────────────────

  async function handleFluxify() {
    if (!currentUrl) return;
    try {
      const response = await fetch(currentUrl);
      if (!response.ok) throw new Error("Failed to read audio");
      const blob = await response.blob();

      let file: File;
      let isRiff = false;
      try {
        const headBuf = await blob.slice(0, 12).arrayBuffer();
        const head = new Uint8Array(headBuf);
        isRiff = head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46;
      } catch { /* empty */ }

      if (isRiff) {
        file = new File(
          [blob],
          (fileName && fileName.replace(/\.[^.]+$/, "")) ?? "recording.wav",
          { type: "audio/wav" }
        );
      } else {
        file = await convertBlobToWavFile(
          blob,
          (fileName && fileName.replace(/\.[^.]+$/, "")) ?? "recording",
          25000
        );
      }

      const formData = buildUploadForm(file, synthParams);

      upload.mutate(formData, {
        onSuccess: (data) => {
          setJobId(data.job_id);
          setCompletedJobId(null);
          setFluxedUrl(null);
          setFluxedFilename(null);
        },
        onError: (err) => {
          console.error("Upload failed:", err);
          setError("Upload failed. Please try again.");
        },
      });
    } catch (err) {
      console.error("Error preparing upload:", err);
      setError("Failed to prepare audio for upload");
    }
  }

  const handleFile = useCallback((file: File) => {
    const MAX_BYTES = 25 * 1024 * 1024;
    if (file.size > MAX_BYTES) { setError("File too large (max 25 MB)"); return; }
    if (!file.type.startsWith("audio/")) { setError("Please upload an audio file"); return; }
    const url = URL.createObjectURL(file);
    setCurrentUrl(url);
    setFileName(file.name.replace(/[^\w .\-_()]/g, "_").slice(0, 200));
    setFluxedUrl(null);
    setFluxedFilename(null);
    setCompletedJobId(null);
  }, []);

  function handleReset() {
    setCurrentUrl(null);
    setFileName(null);
    setJobId(null);
    setCompletedJobId(null);
    setFluxedUrl(null);
    setFluxedFilename(null);
    setIsRecActive(false);
    setRecElapsed(0);
    setError(null);
  }

  async function handleLoadHistory(entry: HistoryEntry) {
    try {
      const { url, filename } = await fetchResultAsObjectUrl(entry.jobId);
      setFluxedUrl(url);
      setFluxedFilename(filename);
      setCompletedJobId(entry.jobId);
      setFileName(entry.fileName);
      setCurrentUrl(null); // no input waveform for history items
    } catch {
      setError("This result has expired and is no longer available.");
    }
  }

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  };

  const isProcessing = !!jobId || upload.isPending;

  // drag-and-drop
  const onDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const onDragLeave = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(false); };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  // ── render ─────────────────────────────────────────────────────────

  return (
    <ReactMediaRecorder
      audio
      mediaRecorderOptions={{ mimeType: "audio/webm;codecs=opus" }}
      onStop={(blobUrl: string) => {
        setCurrentUrl(blobUrl);
        setFileName(null);
        setIsRecActive(false);
      }}
      render={({
        startRecording,
        stopRecording,
        resumeRecording,
        pauseRecording,
        status,
      }) => {
        const isRecording = status === "recording";
        const isPaused = status === "paused";
        const isActive = isRecording || isPaused;

        return (
          <>
            <div className="bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-2xl p-5 sm:p-8 space-y-6 shadow-sm">
              {/* ── inline error ── */}
              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-sm"
                  >
                    {error}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ═══════ IDLE — drop zone + record ═══════ */}
              {!currentUrl && !isActive && !fluxedUrl && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="space-y-5"
                >
                  <div
                    onDragOver={onDragOver}
                    onDragLeave={onDragLeave}
                    onDrop={onDrop}
                    onClick={() => inputRef.current?.click()}
                    className={cn(
                      "flex flex-col items-center justify-center gap-3 py-14 px-6 rounded-xl border-2 border-dashed cursor-pointer transition-all duration-200",
                      isDragging
                        ? "border-accent bg-accent/5 scale-[1.01]"
                        : "border-border-light dark:border-border-dark hover:border-muted-light dark:hover:border-muted-dark"
                    )}
                  >
                    <div className="w-10 h-10 rounded-full bg-border-light/60 dark:bg-border-dark/60 flex items-center justify-center">
                      <Upload size={20} className="text-muted-light dark:text-muted-dark" />
                    </div>
                    <div className="text-center">
                      <p className="text-sm font-medium text-text-light dark:text-text-dark">
                        Drop audio here or click to browse
                      </p>
                      <p className="text-xs text-muted-light dark:text-muted-dark mt-1">
                        WAV, MP3, WEBM, OGG, M4A, FLAC &mdash; up to 25 MB
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-px bg-border-light dark:bg-border-dark" />
                    <span className="text-xs text-muted-light dark:text-muted-dark uppercase tracking-wider font-medium">or</span>
                    <div className="flex-1 h-px bg-border-light dark:bg-border-dark" />
                  </div>

                  <Button
                    onClick={() => { setRecElapsed(0); setIsRecActive(true); startRecording(); }}
                    variant="secondary"
                    size="lg"
                    icon={<Mic size={18} />}
                    fullWidth
                  >
                    Record
                  </Button>
                </motion.div>
              )}

              {/* ═══════ RECORDING / PAUSED ═══════ */}
              {isActive && !currentUrl && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex flex-col items-center gap-6 py-10"
                >
                  <div className="flex flex-col items-center gap-3">
                    <div className="relative flex items-center justify-center w-6 h-6">
                      {isRecording && (
                        <motion.div
                          className="absolute inset-0 rounded-full bg-red-500/40"
                          animate={{ scale: [1, 2, 1], opacity: [0.6, 0, 0.6] }}
                          transition={{ duration: 1.4, repeat: Infinity }}
                        />
                      )}
                      <div className={cn(
                        "w-3.5 h-3.5 rounded-full",
                        isRecording ? "bg-red-500" : "bg-muted-light dark:bg-muted-dark"
                      )} />
                    </div>
                    <p className="text-sm font-medium text-text-light dark:text-text-dark">
                      {isRecording ? "Recording" : "Paused"}
                    </p>
                    <p className="font-display text-5xl text-accent tabular-nums leading-none">
                      {formatTime(recElapsed)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {isRecording ? (
                      <Button onClick={() => { setIsRecActive(false); pauseRecording(); }} variant="secondary" icon={<Pause size={16} />}>
                        Pause
                      </Button>
                    ) : (
                      <Button onClick={() => { setIsRecActive(true); resumeRecording(); }} variant="secondary" icon={<Play size={16} />}>
                        Resume
                      </Button>
                    )}
                    <Button onClick={stopRecording} variant="danger" icon={<Square size={14} />}>
                      Stop
                    </Button>
                  </div>
                </motion.div>
              )}

              {/* hidden file input */}
              <input
                ref={inputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => { const file = e.target.files?.[0]; if (file) handleFile(file); e.currentTarget.value = ""; }}
              />

              {/* ═══════ INPUT WAVEFORM ═══════ */}
              <AnimatePresence>
                {currentUrl && (
                  <motion.div
                    key="input-waveform"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                  >
                    <Waveform
                      url={currentUrl}
                      filename={fileName ?? undefined}
                      label={
                        fluxedUrl
                          ? "Your Recording"
                          : fileName
                            ? fileName.length > 36 ? `${fileName.slice(0, 33)}...` : fileName
                            : "Recording"
                      }
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ═══════ SYNTH CONTROLS + FLUX / RE-FLUX ═══════ */}
              {currentUrl && !isProcessing && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 }}
                  className="space-y-4"
                >
                  <SynthControls
                    params={synthParams}
                    onChange={setSynthParams}
                    disabled={isProcessing}
                  />

                  <Button
                    onClick={handleFluxify}
                    variant="primary"
                    size="lg"
                    icon={<Zap size={18} />}
                    fullWidth
                    disabled={isProcessing}
                  >
                    {fluxedUrl ? "RE-FLUX" : "FLUX IT"}
                  </Button>
                </motion.div>
              )}

              {/* ═══════ PROCESSING — stepped progress ═══════ */}
              <AnimatePresence>
                {isProcessing && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-col items-center gap-4 py-4"
                  >
                    <ProgressSteps currentStep={jobQuery.data?.step ?? null} />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ═══════ PITCH CONTOUR ═══════ */}
              <AnimatePresence>
                {pitchQuery.data && !isProcessing && (
                  <motion.div
                    key="pitch-contour"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                  >
                    <PitchContour data={pitchQuery.data} />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ═══════ FLUXED OUTPUT ═══════ */}
              <AnimatePresence>
                {fluxedUrl && (
                  <motion.div
                    key="output-waveform"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="pt-5 border-t border-border-light dark:border-border-dark"
                  >
                    <Waveform
                      url={fluxedUrl}
                      filename={fluxedFilename ?? undefined}
                      label="Fluxed Output"
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ═══════ START OVER ═══════ */}
              {(currentUrl || fluxedUrl) && !isProcessing && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.15 }}
                  className="flex justify-center pt-1"
                >
                  <Button onClick={handleReset} variant="ghost" size="sm" icon={<RotateCcw size={14} />}>
                    Start Over
                  </Button>
                </motion.div>
              )}
            </div>

            {/* ═══════ SESSION HISTORY (outside main card) ═══════ */}
            <SessionHistory
              entries={historyEntries}
              onLoad={handleLoadHistory}
              onClear={clearHistory}
            />
          </>
        );
      }}
    />
  );
}
