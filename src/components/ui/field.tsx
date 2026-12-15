import * as React from "react";
import { cn } from "@/lib/utils";

export function Field({
  label, htmlFor, hint, children, className,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium">{label}</label>
      {children}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

const control =
  "field-control min-h-11 w-full rounded-md border border-[var(--color-field)] bg-surface px-3 text-base placeholder:text-muted focus:border-[var(--color-focus)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_oklab,var(--color-focus)_30%,transparent)] md:min-h-10 md:text-sm";

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(control, "pr-8", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(control, "min-h-24 py-2", className)} {...props} />;
}
