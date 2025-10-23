import { ReactMediaRecorder } from "react-media-recorder";
import { Activity, useEffect, useRef, useState } from "react";
import Button from "./button";
import Waveform from "./waveform";
import { useUploadAudio, useJob } from "../../hooks/audio";
import { fetchResultAsObjectUrl } from "../../lib/fetchResultBlob";
import { convertBlobToWavFile } from "../../lib/wavConversion";
import Loader from "../kokonutui/loader";


export default function AudioRecorder() {

  const [currentUrl, setCurrentUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const prevUrlRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const upload = useUploadAudio();
  const [jobId, setJobId] = useState<string | null>(null);
  const jobQuery = useJob(jobId ?? undefined);
  const [fluxedUrl, setFluxedUrl] = useState<string | null>(null);
  const [fluxedFilename, setFluxedFilename] = useState<string | null>(null);

  useEffect(() => {
    if (!jobId || jobQuery.data?.status !== 'done') return;

    console.log('Job done! Fetching result for jobId:', jobId);

    (async () => {
      try {
        const { url, filename } = await fetchResultAsObjectUrl(jobId);
        console.log('Result fetched successfully:', { url, filename });
        setFluxedUrl(url)
        setFluxedFilename(filename ?? `processed-${jobId}.wav`)
        setJobId(null);
      } catch (err) {
        console.error('Failed to fetch result:', err);
        alert('Failed to download processed audio');
        setJobId(null); // Clear jobId even on error to stop loader
      }
    })();
  }, [jobId, jobQuery.data?.status]);

  async function handleFluxify() {
    if (!currentUrl) {
      alert('No audio to process');
      return;
    }

    try {
      const response = await fetch(currentUrl);
      if (!response.ok) throw new Error('Failed to read audio');

      const blob = await response.blob();

      let file: File;

      let isRiff = false;
      try {
        const headBuf = await blob.slice(0, 12).arrayBuffer();
        const head = new Uint8Array(headBuf);
        isRiff = head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46;
      } catch (e) {
      }

      if (isRiff) {
        file = new File([blob], (fileName && fileName.replace(/\.[^.]+$/, '')) ?? 'recording.wav', { type: 'audio/wav' });
      } else {
        file = await convertBlobToWavFile(blob, (fileName && fileName.replace(/\.[^.]+$/, '')) ?? 'recording', 25000);
      }

      const formData = new FormData();
      formData.append('file', file);

      upload.mutate(formData, {
        onSuccess: (data) => {
          setJobId(data.job_id);
        },
        onError: (error) => {
          console.error('Upload failed:', error);
          alert('Upload failed');
        }
      });
    } catch (error) {
      console.error('Error preparing upload:', error);
      alert('Failed to prepare audio for upload');
    }
  }


  const handleFile = (file: File) => {
    const MAX_BYTES = 25 * 1024 * 1024;
    if (file.size > MAX_BYTES) {
      alert('File too large');
      return;
    }
    if (!file.type.startsWith('audio/')) {
      alert('Please upload an audio file');
      return;
    }
    const url = URL.createObjectURL(file);
    setCurrentUrl(url);
    setFileName(file.name.replace(/[^\w .-_()]/g, '_').slice(0, 200));
  }

  useEffect(() => {
    if (prevUrlRef.current && prevUrlRef.current !== currentUrl) {
      try { URL.revokeObjectURL(prevUrlRef.current); } catch { }
    }
    prevUrlRef.current = currentUrl;
    return () => {
      if (prevUrlRef.current) {
        try { URL.revokeObjectURL(prevUrlRef.current); } catch { }
        prevUrlRef.current = null;
      }
    };
  }, [currentUrl]);

  return (
    <ReactMediaRecorder
      audio
      mediaRecorderOptions={{ mimeType: "audio/webm;codecs=opus" }}
      onStop={(blobUrl: string) => {
        setCurrentUrl(blobUrl);
        setFileName(null);
      }}
      render={({
        startRecording,
        stopRecording,
        resumeRecording,
        pauseRecording,
        status
      }) => (
        <div className="w-fit flex-row justify-center items-center gap-8 text-xl sm:text-3xl">

          <Activity mode={(currentUrl === null) ? "hidden" : "visible"}>
            <Waveform url={currentUrl ?? ""} filename={fileName ?? undefined} />
          </Activity>

          <div className="flex justify-center items-center gap-x-4">

            <Button
              text={status === "recording" ? "Stop Recording" : "Start Recording"}
              onClickFn={status === "recording" ? stopRecording : startRecording}
            />

            <Activity mode={(status === "recording" || status === "paused") ? "visible" : "hidden"}>
              <Button
                text={status === "recording" ? "Pause Recording" : "Resume Recording"}
                onClickFn={status === "recording" ? pauseRecording : resumeRecording}
              />
            </Activity>

            <input
              ref={inputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
                e.currentTarget.value = "";
              }}
              aria-hidden="true"
            />

            <Button
              text={fileName ? (fileName.length > 28 ? `${fileName.slice(0, 25)}...` : fileName) : "Upload"}
              onClickFn={() => inputRef.current?.click()}
            />

            <Activity mode={(currentUrl === null) ? "hidden" : "visible"}>
              <Button
                text={jobId ? "Fluxing..." : "Flux"}
                onClickFn={handleFluxify}
                disabled={!!jobId || upload.isPending}
              />
            </Activity>

          </div>

          <Activity mode={(jobId !== null || fluxedUrl !== null) ? "visible" : "hidden"}>
            {
              (jobId !== null && (!jobQuery.data || jobQuery.data.status === "pending" || jobQuery.data.status === "processing")) ?
                <Loader />
                :
                fluxedUrl && <Waveform url={fluxedUrl} filename={fluxedFilename ?? undefined} />
            }
          </Activity>

        </div>
      )}
    />
  );
}