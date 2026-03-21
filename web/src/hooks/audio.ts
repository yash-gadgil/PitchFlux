import { useMutation, useQuery } from "@tanstack/react-query";
import type { JobStatus, PitchData, SynthParams, UploadResponse } from "../lib/types";

const API_BASE = import.meta.env.VITE_API_BASE ?? "http://127.0.0.1:5001";

// ── Upload ───────────────────────────────────────────────────────────

async function uploadAudio(formData: FormData): Promise<UploadResponse> {
  const res = await fetch(`${API_BASE}/upload-audio`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Upload failed: ${text}`);
  }
  return res.json();
}

export function useUploadAudio() {
  return useMutation({ mutationFn: uploadAudio });
}

/** Build a FormData with the audio file + synthesis params. */
export function buildUploadForm(file: File, params: SynthParams): FormData {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("track_type", params.track_type);
  fd.append("quality", params.quality);
  fd.append("synth_mode", params.synth_mode);
  fd.append("octave_shift", String(params.octave_shift));
  fd.append("attack_ms", String(params.attack_ms));
  fd.append("release_ms", String(params.release_ms));
  fd.append("quantize_key", String(params.quantize_key));
  fd.append("quantize_bpm", String(params.quantize_bpm));
  fd.append("harmony", String(params.harmony));
  return fd;
}

// ── Job status ───────────────────────────────────────────────────────

async function fetchJobStatus(jobId: string): Promise<JobStatus> {
  const res = await fetch(`${API_BASE}/jobs/${jobId}`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Job fetch failed: ${text}`);
  }
  return res.json();
}

export function useJob(jobId?: string) {
  return useQuery({
    queryKey: ["job", jobId],
    queryFn: () => fetchJobStatus(jobId!),
    enabled: !!jobId,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "pending" || status === "processing" ? 1500 : false;
    },
    retry: false,
  });
}

// ── Pitch data ───────────────────────────────────────────────────────

async function fetchPitchData(jobId: string): Promise<PitchData> {
  const res = await fetch(`${API_BASE}/jobs/${jobId}/pitch-data`);
  if (!res.ok) throw new Error("Pitch data not available");
  return res.json();
}

export function usePitchData(jobId?: string) {
  return useQuery({
    queryKey: ["pitch-data", jobId],
    queryFn: () => fetchPitchData(jobId!),
    enabled: !!jobId,
    staleTime: Infinity,
    retry: false,
  });
}
