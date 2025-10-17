import { motion } from "motion/react";
import type { MouseEventHandler } from "react";

interface ButtonProps {
  text?: string
  onClickFn?: MouseEventHandler<HTMLButtonElement>
}

export default function Button({
  text,
  onClickFn
}: ButtonProps) {



  return (
    <motion.button onClick={onClickFn} className="bg-foreground p-2 rounded-lg bg-orange text-background-light dark:text-background-dark"
      whileHover={{
        scale: 1.05
      }}
      whileTap={{
        scale: 0.95
      }}
    >
      {text}
    </motion.button>
  );
}