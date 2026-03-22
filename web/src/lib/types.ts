export type UploadResponse = {
  job_id: string;
};

export type JobStatus = {
  status: "pending" | "processing" | "done" | "error";
  step?: "extracting" | "cleaning" | "analyzing" | "synthesizing" | "done" | null;
  detected_key?: string | null;
  detected_bpm?: number | null;
};

export type TrackType = "bass" | "drums";
export type Quality = "fast" | "accurate";

export type SynthParams = {
  track_type: TrackType;
  quality: Quality;
  synth_mode: "classic_808" | "sine_sub" | "acid" | "pluck";
  octave_shift: 1 | 2 | 3;
  attack_ms: number;
  release_ms: number;
  quantize_key: boolean;
  quantize_bpm: boolean;
  harmony: boolean;
};

export type PitchData = {
  time: number[];
  raw_frequency: (number | null)[];
  cleaned_frequency: (number | null)[];
  confidence: number[];
  detected_key: string | null;
  detected_bpm: number | null;
};

export type HistoryEntry = {
  jobId: string;
  timestamp: number;
  fileName: string;
  synthMode: string;
};

export const DEFAULT_SYNTH_PARAMS: SynthParams = {
  track_type: "bass",
  quality: "fast",
  synth_mode: "classic_808",
  octave_shift: 1,
  attack_ms: 50,
  release_ms: 200,
  quantize_key: false,
  quantize_bpm: false,
  harmony: false,
};
