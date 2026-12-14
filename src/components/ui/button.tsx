import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  // Cápsulas (tema Cristal): la principal azul con brillo, la secundaria de cristal; al pulsar se hunden 1 px.
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border px-5 [&_svg]:shrink-0 text-[15px] font-medium transition-[background-color,transform,box-shadow] duration-[var(--dur-micro)] active:translate-y-px disabled:pointer-events-none disabled:opacity-40 md:min-h-10 md:text-sm",
  {
    variants: {
      variant: {
        primary: "key-primary border-transparent bg-accent text-accent-foreground",
        secondary: "border-border bg-surface text-foreground hover:bg-surface-2",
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
