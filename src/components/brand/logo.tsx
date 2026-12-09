import React from "react";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  iconOnly?: boolean;
  size?: "sm" | "md" | "lg";
}

/**
 * Original Ingat.in Brand Mark:
 * Combines a calendar frame (top binding tabs), a subtle chat-bubble tail (bottom-left),
 * and a decisive checkmark inside — representing "Cukup chat, biar kami yang ingat."
 */
export function IngatInLogo({ className, iconOnly = false, size = "md" }: LogoProps) {
  const iconSizes = {
    sm: "h-7 w-7",
    md: "h-9 w-9",
    lg: "h-11 w-11",
  };

  const textSizes = {
    sm: "text-lg",
    md: "text-xl",
    lg: "text-2xl",
  };

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn(iconSizes[size], "shrink-0")}
        aria-hidden="true"
      >
        {/* Soft green backdrop glow */}
        <rect x="4" y="6" width="32" height="29" rx="8" className="fill-brand-soft dark:fill-emerald-950/80" />
        {/* Calendar + Chat-bubble hybrid outline */}
        <path
          d="M12 7H28C31.866 7 35 10.134 35 14V26C35 29.866 31.866 33 28 33H14.5L8.2 36.2C7.4 36.6 6.5 35.9 6.7 35L7.6 31.1C5.99 29.81 5 27.99 5 26V14C5 10.134 8.13401 7 12 7Z"
          stroke="#16A34A"
          strokeWidth="2.6"
          strokeLinejoin="round"
          className="fill-white dark:fill-slate-900"
        />
        {/* Calendar top binding tabs */}
        <path
          d="M14 4.2V9.2M26 4.2V9.2"
          stroke="#15803D"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        {/* Subtle top divider bar */}
        <path d="M9 13.5H31" stroke="#DCFCE7" strokeWidth="2" strokeLinecap="round" />
        {/* Crisp checkmark inside */}
        <path
          d="M14.2 22.2L18.4 26.3L26.5 17.5"
          stroke="#16A34A"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!iconOnly && (
        <span
          className={cn(
            textSizes[size],
            "font-extrabold tracking-tight text-slate-900 dark:text-white"
          )}
        >
          ingat<span className="text-brand">.in</span>
        </span>
      )}
    </span>
  );
}
