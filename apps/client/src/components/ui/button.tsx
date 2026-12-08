import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex max-md:min-h-10 max-md:min-w-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium ring-offset-background transition-[color,background-color,border-color,transform] duration-[120ms] ease-out active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
        "sidebar-action": "border border-sidebar-border bg-sidebar text-sidebar-foreground shadow-sm transition-none active:scale-100 hover:bg-sidebar-hover hover:text-sidebar-accent-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        // No hover fill: a label takes the text colour and a 1px underline 4px below it, and an open menu or popover
        // (aria-haspopup with aria-expanded) looks the same; a disclosure does not. Icon-only ghost buttons (size
        // "icon") go from muted to the text colour instead.
        ghost: "hover:text-foreground hover:underline hover:decoration-1 hover:underline-offset-4 [&[aria-haspopup][aria-expanded=true]]:text-foreground [&[aria-haspopup][aria-expanded=true]]:underline [&[aria-haspopup][aria-expanded=true]]:decoration-1 [&[aria-haspopup][aria-expanded=true]]:underline-offset-4",
        // Icon button over a cover or banner: translucent black with an 8px blur, white icon; pressed takes the
        // primary colour with a filled icon.
        overlay: "size-8 rounded-md bg-black/50 text-white backdrop-blur-[8px] hover:bg-black/70 aria-pressed:text-primary [&[aria-pressed=true]_svg]:fill-current",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-8 px-3 py-1",
        sm: "h-7 px-2.5 text-xs",
        lg: "h-9 px-4",
        icon: "size-8",
      },
    },
    compoundVariants: [
      { variant: "ghost", size: "icon", className: "text-muted-foreground hover:no-underline [&[aria-haspopup][aria-expanded=true]]:no-underline" },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
