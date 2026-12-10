import type { ButtonHTMLAttributes } from "react";

const VARIANTS = {
  primary: "bg-dark text-card",
  secondary: "border border-line bg-card text-ink",
  danger: "border border-evil bg-transparent text-evil",
  evil: "bg-evil text-on-fill",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS }) {
  return (
    <button
      className={`min-h-12 w-full rounded-lg px-4 text-base font-bold transition-transform active:scale-[0.98] disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
