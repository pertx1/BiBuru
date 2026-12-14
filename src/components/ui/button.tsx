import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  // Teclas moldeadas (tema Furrow): 6 px, borde superior iluminado y sombra inferior; al pulsar se hunden 1 px.
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border px-5 [&_svg]:shrink-0 text-[15px] font-medium transition-[background-color,transform,box-shadow] duration-[var(--dur-micro)] active:translate-y-px disabled:pointer-events-none disabled:opacity-40 md:min-h-10 md:text-sm",
  {
    variants: {
      variant: {
        primary: "border-[color-mix(in_oklab,var(--color-accent)_78%,var(--color-ink))] bg-accent text-accent-foreground shadow-[inset_0_1px_0_color-mix(in_oklab,var(--color-sheet)_35%,transparent),inset_0_-1px_0_color-mix(in_oklab,var(--color-ink)_12%,transparent)] hover:bg-[color-mix(in_oklab,var(--color-accent)_92%,var(--color-ink))]",
        secondary: "border-border bg-surface text-foreground shadow-[var(--key-edge)] hover:bg-surface-2",
        ghost: "border-transparent text-accent hover:bg-fill",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant }), className)} {...props} />;
}
export { buttonVariants };
