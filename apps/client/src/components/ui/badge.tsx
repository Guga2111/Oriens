import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
        secondary: "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive: "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
        outline: "text-foreground",
        // plane.so's read-only property chip: quiet border, regular weight, muted icon.
        property: "h-8 gap-1.5 whitespace-nowrap rounded-md border-border bg-card px-2.5 py-0 text-sm font-normal text-foreground [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground",
        // Compact property chip (h-6), as in TaskProperties; as a menu trigger it gains hover, open and focus states.
        chip: "h-6 gap-1 whitespace-nowrap rounded-md border-border bg-transparent px-2 py-0 text-xs font-normal text-foreground [&_svg]:size-3 [&_svg]:shrink-0",
        // A service with its mark (h-7): where a title can be watched, played or bought.
        service: "h-7 max-w-full gap-1.5 whitespace-nowrap rounded-md border-border bg-transparent py-0 pl-[0.4375rem] pr-2 text-[0.8125rem] font-normal leading-4 text-foreground",
        // Over a cover: translucent black pill with an 8px blur and white text, such as the personal rating.
        overlay: "h-6 gap-1 border-transparent bg-black/55 px-2 py-0 text-xs font-semibold tabular-nums text-white backdrop-blur-[8px] [&_svg]:size-[0.8125rem]",
        // Over a video's image: the round play mark, white on translucent black.
        play: "size-10 justify-center border-transparent bg-black/60 p-0 text-white [&_svg]:size-4",
        streak: "border-streak/20 bg-streak/10 text-streak",
        "label-red": "border-transparent bg-label-red text-label-red-foreground",
        "label-orange": "border-transparent bg-label-orange text-label-orange-foreground",
        "label-yellow": "border-transparent bg-label-yellow text-label-yellow-foreground",
        "label-green": "border-transparent bg-label-green text-label-green-foreground",
        "label-blue": "border-transparent bg-label-blue text-label-blue-foreground",
        "label-gray": "border-transparent bg-label-gray text-label-gray-foreground",

        // Tokens §9.1: texto em background (adaptativo) mantém ≥4.5 nos 2 temas.
        negative: "border-transparent bg-negative text-background hover:bg-negative/80",
        // §9.1 não define cor de warning: composto com --now (tinta + borda).
        warning: "border-now/50 bg-now/15 text-foreground",
        positive: "border-transparent bg-positive text-background hover:bg-positive/80",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
