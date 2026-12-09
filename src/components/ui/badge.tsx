import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "bg-brand-soft text-brand-dark dark:bg-emerald-950 dark:text-emerald-300",
        secondary: "bg-muted text-muted-foreground",
        outline: "border border-border text-foreground",
        danger: "bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300",
        warning: "bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300",
        info: "bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300",
        success: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
