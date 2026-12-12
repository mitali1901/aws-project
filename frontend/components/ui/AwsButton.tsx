"use client";

import React from "react";
import { Loader2 } from "lucide-react";

type ButtonVariant = "primary" | "normal" | "secondary" | "danger" | "ghost";
type ButtonSize = "sm" | "md";

interface AwsButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#ec7211] text-white border border-[#ec7211] hover:bg-[#eb5f07] hover:border-[#dd5907] disabled:bg-[#f5b98b] disabled:border-[#f5b98b] disabled:text-white",
  normal:
    "bg-white dark:bg-[#192534] text-[#16191f] dark:text-[#e5e7eb] border border-[#545b64] dark:border-[#687078] hover:bg-[#fafafa] dark:hover:bg-[#233245] disabled:border-[#d5dbdb] dark:disabled:border-[#354150] disabled:text-[#9ba7b6]",
  secondary:
    "bg-white dark:bg-[#192534] text-[#16191f] dark:text-[#e5e7eb] border border-[#545b64] dark:border-[#687078] hover:bg-[#f2f3f3] dark:hover:bg-[#233245] disabled:bg-white dark:disabled:bg-[#192534] disabled:border-[#d5dbdb] dark:disabled:border-[#354150] disabled:text-[#9ba7b6]",
  danger:
    "bg-[#d13212] text-white border border-[#d13212] hover:bg-[#a8240b] hover:border-[#a8240b] disabled:bg-[#eba193] disabled:border-[#eba193]",
  ghost:
    "bg-transparent text-[#0073bb] dark:text-[#539fe5] border border-transparent hover:bg-[#f2f8fd] dark:hover:bg-[#1f3144] disabled:text-[#9ba7b6]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "px-3 py-1 text-[12px] leading-4",
  md: "px-3.5 py-1.5 text-[13px] leading-4",
};

export function AwsButton({
  variant = "secondary",
  size = "md",
  loading = false,
  icon,
  children,
  className = "",
  disabled,
  type = "button",
  ...rest
}: AwsButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-1.5 rounded-[2px] font-bold transition-colors focus:outline-none focus:ring-1 focus:ring-[#0073bb] disabled:cursor-not-allowed whitespace-nowrap ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        icon && <span className="inline-flex items-center">{icon}</span>
      )}
      {children}
    </button>
  );
}
