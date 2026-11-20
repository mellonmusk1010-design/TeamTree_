import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
export const buttonStyles = cva("btn", {
  variants: {
    variant: { default: "primary", outline: "outline", quiet: "quiet" },
  },
  defaultVariants: { variant: "default" },
});
export function Button({
  variant,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonStyles>) {
  return <button className={buttonStyles({ variant, className })} {...props} />;
}
