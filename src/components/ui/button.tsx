import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { cn } from "@/lib/cn";

/**
 * Button styles (docs/05-design-system.md §Button). Exported so links can look
 * like buttons: <Link className={buttonVariants({ variant: "cta" })} ...>.
 * Sizes are minimum heights, so longer Hindi / Bengali / Odia labels can wrap.
 */
export const buttonVariants = cva(
  "relative inline-flex items-center justify-center gap-2 rounded-md border border-transparent py-2 text-center leading-tight font-semibold transition-colors duration-150 ease-out disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-gray-100 disabled:text-gray-400",
  {
    variants: {
      variant: {
        primary: "bg-primary-700 text-white hover:bg-primary-800",
        cta: "bg-green-700 text-white hover:bg-green-800",
        whatsapp: "bg-green-700 text-white hover:bg-green-800",
        outline:
          "border-primary-700 bg-white text-primary-700 hover:bg-primary-50",
        ghost: "bg-transparent text-primary-700 hover:bg-primary-50",
        danger: "bg-red-700 text-white hover:bg-red-800",
        // Plan tiers (docs/05 §Plan card)
        basic: "bg-green-700 text-white hover:bg-green-800",
        standard: "bg-primary-700 text-white hover:bg-primary-800",
        premium: "bg-violet-700 text-white hover:bg-violet-800",
        complete: "bg-orange-700 text-white hover:bg-orange-800",
      },
      size: {
        sm: "min-h-9 px-3 text-sm", // 36px
        md: "min-h-11 px-[18px] text-[15px]", // 44px: minimum touch target
        lg: "min-h-13 px-6 text-base", // 52px
      },
      block: {
        true: "w-full",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    /** Shows a spinner, keeps the button's width and blocks double-submits. */
    loading?: boolean;
  };

export function Button({
  className,
  variant,
  size,
  block,
  loading = false,
  disabled,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size, block }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && (
        <span
          aria-hidden="true"
          data-testid="button-spinner"
          className="absolute size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {/* opacity (not visibility) keeps the label readable by screen readers while loading */}
      <span
        className={cn("inline-flex items-center gap-2", loading && "opacity-0")}
      >
        {variant === "whatsapp" && <WhatsAppIcon className="size-[18px]" />}
        {children}
      </span>
    </button>
  );
}
