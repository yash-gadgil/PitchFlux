import { motion } from "motion/react";
import type { MouseEventHandler } from "react";

interface ButtonProps {
  text?: string
  onClickFn?: MouseEventHandler<HTMLButtonElement>
  disabled?: boolean
}

export default function Button({
  text,
  onClickFn,
  disabled = false
}: ButtonProps) {



  return (
    <motion.button
      onClick={disabled ? undefined : onClickFn}
      disabled={disabled}
      className={`p-2 rounded-lg ${disabled
        ? 'bg-gray-400 dark:bg-gray-600 text-gray-600 dark:text-gray-400 cursor-not-allowed'
        : 'bg-foreground bg-orange text-background-light dark:text-background-dark'
        }`}
      whileHover={disabled ? {} : {
        scale: 1.05
      }}
      whileTap={disabled ? {} : {
        scale: 0.95
      }}
    >
      {text}
    </motion.button>
  );
}