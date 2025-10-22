import { useMutation, useQuery } from "@tanstack/react-query";
import type { JobStatus, UploadResponse } from "../lib/types";

const API_BASE = import.meta.env.VITE_API_BASE ?? "http://127.0.0.1:5001";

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
  return useMutation({
    mutationFn: uploadAudio,
  });
}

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
      return status === "pending" || status === "processing" ? 2000 : false;
    },
    retry: false,
  });
}
