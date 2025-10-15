import { useTheme } from "../../provider/ThemeProvider";
import { motion } from "motion/react";

export default function ThemeToggle() {

  const { theme, toggleTheme } = useTheme();

  return (
    <motion.button
      onClick={() => toggleTheme()}

    >
      {theme}
    </motion.button>
  );
}