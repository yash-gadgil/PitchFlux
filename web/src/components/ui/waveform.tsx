import { useEffect, useRef } from "react";
import { useWavesurfer } from "@wavesurfer/react"
import Button from "./button";
import { motion } from "motion/react";

interface WaveformProps {
  url: string | undefined;
  filename?: string;
}

export default function Waveform({ url, filename }: WaveformProps) {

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
        className="w-72 sm:w-96 h-[100px]  rounded-lg"
      />
      <div className="flex justify-center items-center gap-x-4  " >

        <Button text={isPlaying ? "Pause" : "Play"} onClickFn={toggle} />

        <motion.a
          href={url}
          download={filename ?? `fluxed-${Date.now()}.wav`}
          className="bg-foreground p-2 rounded-lg bg-orange text-background-light dark:text-background-dark"
          whileHover={{
            scale: 1.05
          }}
          whileTap={{
            scale: 0.95
          }}
        >
          Download
        </motion.a>
      </div>
    </div>
  );
}