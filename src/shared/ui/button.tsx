import { forwardRef, type ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primario" | "contorno" | "link" | "icone";

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
  }
>(function Button({ className, variant, ...props }, ref) {
  const classes = [variant, variant === "icone" ? "botao-icone" : "", className]
    .filter(Boolean)
    .join(" ");
  return <button ref={ref} className={classes || undefined} {...props} />;
});
