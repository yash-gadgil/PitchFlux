import { motion } from "motion/react";
import type { MouseEventHandler, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ButtonProps {
  children: ReactNode;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  icon?: ReactNode;
  className?: string;
  fullWidth?: boolean;
}

const variantStyles: Record<string, string> = {
  primary:
    "bg-accent text-white hover:bg-accent-hover shadow-sm shadow-accent/15",
  secondary:
    "border border-border-light dark:border-border-dark text-text-light dark:text-text-dark hover:bg-elevated-light dark:hover:bg-elevated-dark",
  ghost:
    "text-muted-light dark:text-muted-dark hover:text-text-light dark:hover:text-text-dark hover:bg-border-light/30 dark:hover:bg-border-dark/40",
  danger: "bg-red-600 text-white hover:bg-red-500",
};

const sizeStyles: Record<string, string> = {
  sm: "px-3 py-1.5 text-sm gap-1.5 rounded-lg",
  md: "px-4 py-2 text-sm gap-2 rounded-xl",
  lg: "px-6 py-3 text-base gap-2.5 rounded-xl",
};

export default function Button({
  children,
  onClick,
  disabled = false,
  variant = "secondary",
  size = "md",
  icon,
  className,
  fullWidth = false,
}: ButtonProps) {
  return (
    <motion.button
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center font-medium transition-colors duration-150 cursor-pointer",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-light dark:focus-visible:ring-offset-surface-dark",
        disabled && "opacity-35 cursor-not-allowed pointer-events-none",
        fullWidth && "w-full",
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
      whileHover={disabled ? {} : { scale: 1.02 }}
      whileTap={disabled ? {} : { scale: 0.97 }}
    >
      {icon && <span className="shrink-0 flex items-center">{icon}</span>}
      {children}
    </motion.button>
  );
}
