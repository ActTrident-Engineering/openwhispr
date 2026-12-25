import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "../lib/utils";
import { BRAND_GLASS_SURFACE } from "./gradientCircle";

const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap",
    "rounded-full text-sm font-medium cursor-pointer select-none",
    "transition-[background-color,border-color,color,transform] duration-200 ease-out",
    "outline-none focus-visible:ring-2 focus-visible:ring-focus/30 focus-visible:ring-offset-1 focus-visible:ring-offset-surface-primary",
    "disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed",
    "[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0 shrink-0",
  ].join(" "),
  {
    variants: {
      variant: {
        // Primary CTA — brand glass capsule
        default: [
          "relative font-semibold tracking-[0.005em]",
          BRAND_GLASS_SURFACE,
          "hover:brightness-110",
          "active:brightness-95 active:scale-[0.985]",
          "transition-[filter,transform] duration-200 ease-out",
        ].join(" "),

        // Success — uses design tokens
        success: [
          "relative text-on-solid font-semibold tracking-[0.01em]",
          "bg-green-solid",
          "border border-green-solid/70",
          "hover:bg-green-solid/90",
          "active:bg-green-solid/80 active:scale-[0.98]",
        ].join(" "),

        // Destructive — uses design tokens
        destructive: [
          "relative text-on-solid font-semibold tracking-[0.01em]",
          "bg-red-solid",
          "border border-red-solid/70",
          "hover:bg-red-solid/90",
          "active:bg-red-solid/80 active:scale-[0.98]",
        ].join(" "),

        // Outline — refined with subtle glassmorphism
        outline: [
          "relative font-medium",
          "text-white bg-[#151515]",
          "border border-white/[0.10]",
          "hover:bg-[#1F1F1F] hover:border-white/[0.18]",
          "active:scale-[0.97]",
          "transition-[background-color,border-color,color,transform] duration-150 ease-out",
        ].join(" "),

        // Outline flat — transparent with thin border, no fill or shadow
        "outline-flat": [
          "font-medium",
          "text-secondary/70 bg-transparent",
          "border border-default/70",
          "hover:text-primary/80 hover:border-default hover:bg-text-primary/3",
          "active:scale-[0.98]",
          "dark:border-text-primary/10 dark:hover:bg-text-primary/5 dark:hover:border-text-primary/15",
        ].join(" "),

        // Secondary — uses design tokens
        secondary: [
          "relative font-medium",
          "text-primary bg-surface-secondary",
          "border border-default/70",
          "hover:bg-surface-tertiary",
          "active:scale-[0.98]",
          "dark:bg-text-primary/8 dark:border-text-primary/10 dark:hover:bg-text-primary/12",
        ].join(" "),

        // Ghost — uses design tokens
        ghost: ["font-medium", "text-primary", "hover:bg-state-hover", "active:scale-[0.98]"].join(
          " "
        ),

        // Link — uses design tokens
        link: [
          "font-medium",
          "text-brand",
          "hover:text-brand/80 hover:underline",
          "underline-offset-4",
        ].join(" "),

        // Social button for auth flows - ultra-premium glassmorphism
        social: [
          "relative font-medium",
          "text-white bg-[#151515]",
          "border border-white/[0.10] gap-2",
          "hover:bg-[#1F1F1F] hover:border-white/[0.18]",
          "active:scale-[0.97]",
          "transition-[background-color,border-color,color,transform] duration-200 ease-out",
        ].join(" "),
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 px-3 text-xs gap-1.5",
        lg: "h-12 px-6 text-sm",
        // Icon buttons keep the 4px radius; the pill base is sized for text labels.
        icon: "size-10 rounded",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant ?? "default"}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button };
