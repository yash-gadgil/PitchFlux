const API_BASE = import.meta.env.VITE_API_BASE ?? "http://127.0.0.1:5001";

export async function fetchResultAsObjectUrl(
  jobId: string
): Promise<{ url: string; filename: string }> {
  const res = await fetch(`${API_BASE}/jobs/${jobId}/result`);
  if (!res.ok) {
    const text = await res.text().catch(() => "Unknown error");
    throw new Error(`Failed to fetch result: ${text}`);
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);

  let filename = `processed-${jobId}.wav`;
  const cd = res.headers.get("content-disposition");
  if (cd) {
    const fnMatch = cd.match(
      /filename\*=UTF-8''([^;\n\r]+)|filename="?([^";]+)"?/i
    );
    if (fnMatch) {
      filename = decodeURIComponent(fnMatch[1] || fnMatch[2]);
    }
  } else {
    const ct = res.headers.get("content-type") || blob.type || "";
    if (ct.includes("wav")) filename = `processed-${jobId}.wav`;
    else if (ct.includes("mpeg") || ct.includes("mp3"))
      filename = `processed-${jobId}.mp3`;
    else if (ct.includes("ogg")) filename = `processed-${jobId}.ogg`;
  }

  return { url, filename };
}
