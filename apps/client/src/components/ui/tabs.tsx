import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";

import { cn } from "@/lib/utils";
import { SlidingIndicator } from "@/components/ui/sliding-indicator";

const Tabs = TabsPrimitive.Root;

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List> & {
    variant?: "default" | "line";
    /** Ajusta o fundo que desliza até a aba escolhida */
    indicatorClassName?: string;
  }
>(({ className, variant = "default", indicatorClassName, children, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    data-variant={variant}
    className={cn(
      "group/tabs relative inline-flex items-center text-muted-foreground",
      variant === "line"
        ? "h-8 max-md:h-10 justify-start gap-4 border-b"
        : "h-8 max-md:h-11 justify-center rounded-lg bg-muted p-1",
      className,
    )}
    {...props}
  >
    <SlidingIndicator
      className={cn(variant === "line" ? "border-b-2 border-foreground" : "rounded-lg bg-background shadow-sm", indicatorClassName)}
    />
    {children}
  </TabsPrimitive.List>
));
TabsList.displayName = TabsPrimitive.List.displayName;

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      "inline-flex max-md:h-10 max-md:py-0 items-center justify-center whitespace-nowrap rounded-lg px-3 py-0.5 text-sm font-medium ring-offset-background transition-colors duration-[120ms] ease-out hover:bg-muted motion-reduce:transition-none data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
      "group-data-[variant=line]/tabs:h-8 max-md:group-data-[variant=line]/tabs:h-10 group-data-[variant=line]/tabs:rounded-none group-data-[variant=line]/tabs:border-b-2 group-data-[variant=line]/tabs:border-transparent group-data-[variant=line]/tabs:bg-transparent group-data-[variant=line]/tabs:px-1 group-data-[variant=line]/tabs:shadow-none group-data-[variant=line]/tabs:hover:text-foreground group-data-[variant=line]/tabs:data-[state=active]:border-foreground",
      className,
    )}
    {...props}
  />
));
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      "mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      className,
    )}
    {...props}
  />
));
TabsContent.displayName = TabsPrimitive.Content.displayName;

export { Tabs, TabsList, TabsTrigger, TabsContent };
