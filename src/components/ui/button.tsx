import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-(--radius-control) border border-transparent text-sm font-semibold motion-safe:transition-colors motion-safe:duration-(--motion-quick) focus-visible:hh-keyboard-focus disabled:pointer-events-none disabled:border-input disabled:bg-muted disabled:text-muted-foreground cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-pressed",
        secondary:
          "border-input bg-secondary text-secondary-foreground hover:bg-secondary-hover active:bg-secondary-pressed",
        outline:
          "border-input bg-card text-foreground hover:bg-muted active:bg-secondary",
        ghost:
          "text-foreground hover:bg-muted active:bg-secondary",
        accent:
          "border-input bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed",
        destructive:
          "bg-destructive text-primary-foreground hover:bg-destructive-hover active:bg-destructive-pressed",
      },
      size: {
        default: "h-11 px-4",
        sm: "h-9 px-3 text-xs",
        lg: "h-12 px-6 text-base",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
