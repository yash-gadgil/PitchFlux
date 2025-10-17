import { useEffect, useRef } from "react";
import { useWavesurfer } from "@wavesurfer/react"
import Button from "./button";


interface WaveformProps {
  url: string | undefined;
}

export default function Waveform({ url }: WaveformProps) {

  const containerRef = useRef<HTMLDivElement>(null)
  const { wavesurfer, isPlaying } = useWavesurfer({
    container: containerRef,
    waveColor: "#ff4d00",
    progressColor: "#4f46e5",
    cursorColor: "transparent",
    backend: 'MediaElement',
    barWidth: 2,
    barRadius: 2,
    height: 80,
    normalize: true,

  })

  useEffect(() => {

    if (wavesurfer && url) {

      wavesurfer.load(url);
    }
  }, [url, wavesurfer]);

  const toggle = () => wavesurfer?.playPause();


  return (
    <div className="flex flex-col justify-center items-center space-y-2 my-6">
      <div
        ref={containerRef}
        className="w-[400px] h-[100px]  rounded-lg"
      />

      <Button text={isPlaying ? "Pause" : "Play"} onClickFn={toggle} />

    </div>
  );
}