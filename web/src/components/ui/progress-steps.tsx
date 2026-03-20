import { motion } from "motion/react";
import { cn } from "@/lib/utils";

const STEPS = [
  { key: "extracting", label: "Extracting pitch" },
  { key: "cleaning", label: "Cleaning signal" },
  { key: "analyzing", label: "Analyzing key & BPM" },
  { key: "synthesizing", label: "Synthesizing bass" },
] as const;

interface ProgressStepsProps {
  currentStep: string | null | undefined;
}

export default function ProgressSteps({ currentStep }: ProgressStepsProps) {
  const activeIdx = STEPS.findIndex((s) => s.key === currentStep);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex flex-col gap-2.5 py-2"
    >
      {STEPS.map((step, i) => {
        const isDone = activeIdx > i;
        const isActive = activeIdx === i;
        const isPending = activeIdx < i;

        return (
          <div key={step.key} className="flex items-center gap-3">
            {/* dot */}
            <div className="relative flex items-center justify-center w-5 h-5 shrink-0">
              {isActive && (
                <motion.div
                  className="absolute inset-0 rounded-full bg-accent/30"
                  animate={{ scale: [1, 1.8, 1], opacity: [0.5, 0, 0.5] }}
                  transition={{ duration: 1.2, repeat: Infinity }}
                />
              )}
              <div
                className={cn(
                  "w-2.5 h-2.5 rounded-full transition-colors duration-300",
                  isDone && "bg-accent",
                  isActive && "bg-accent",
                  isPending && "bg-border-light dark:bg-border-dark"
                )}
              />
            </div>

            {/* label */}
            <span
              className={cn(
                "text-sm transition-colors duration-300",
                isDone && "text-accent font-medium",
                isActive && "text-text-light dark:text-text-dark font-medium",
                isPending && "text-muted-light dark:text-muted-dark"
              )}
            >
              {step.label}
              {isDone && (
                <span className="ml-1.5 text-accent text-xs">&check;</span>
              )}
            </span>
          </div>
        );
      })}
    </motion.div>
  );
}
