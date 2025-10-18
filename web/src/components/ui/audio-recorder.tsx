import { ReactMediaRecorder } from "react-media-recorder";
import { Activity, useEffect, useRef, useState } from "react";
import Button from "./button";
import Waveform from "./waveform";


export default function AudioRecorder() {

  const [currentUrl, setCurrentUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const prevUrlRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  function handleFile(file: File) {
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
        <div className="w-fit flex-row justify-center items-center gap-8 text-3xl">

          <Activity mode={(currentUrl === null) ? "hidden" : "visible"}>
            <Waveform url={currentUrl ?? ""} />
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
          </div>
        </div>
      )}
    />
  );
}