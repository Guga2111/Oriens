import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { ptBR } from "react-day-picker/locale/pt-BR";

import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export type CalendarProps = React.ComponentProps<typeof DayPicker>;

const navButton = cn(buttonVariants({ variant: "outline" }), "size-8 max-md:size-11 bg-transparent p-0");

/** Month calendar in pt-BR. The state of a day lives on its cell, so its classes reach the button from there. */
function Calendar({ className, classNames, labels, showOutsideDays = true, ...props }: CalendarProps) {
  return (
    <DayPicker
      locale={ptBR}
      labels={{ labelPrevious: () => "Mês anterior", labelNext: () => "Próximo mês", ...labels }}
      showOutsideDays={showOutsideDays}
      className={cn("p-3", className)}
      classNames={{
        months: "relative flex flex-col gap-4 sm:flex-row",
        month: "flex flex-col gap-4",
        month_caption: "max-md:min-h-10 flex justify-center pt-1 items-center",
        caption_label: "text-sm font-medium",
        nav: "absolute inset-x-0 top-0 flex h-6 max-md:h-10 items-center justify-between px-1 pt-1",
        button_previous: navButton,
        button_next: navButton,
        month_grid: "w-full border-collapse",
        weekdays: "flex",
        weekday: "text-muted-foreground rounded-md w-9 max-md:w-11 font-normal text-[0.8rem]",
        week: "flex w-full mt-2",
        day: "size-9 max-md:size-11 text-center text-sm p-0 relative aria-selected:bg-accent first:aria-selected:rounded-l-lg last:aria-selected:rounded-r-lg focus-within:relative focus-within:z-20",
        day_button: cn(buttonVariants({ variant: "ghost" }), "size-9 max-md:size-11 p-0 font-normal"),
        range_end: "rounded-r-lg",
        selected:
          "[&>button]:bg-primary [&>button]:text-primary-foreground [&>button:hover]:bg-primary [&>button:hover]:text-primary-foreground [&>button:focus]:bg-primary [&>button:focus]:text-primary-foreground",
        today: "[&>button]:bg-accent [&>button]:text-accent-foreground [&[aria-selected]>button]:bg-primary [&[aria-selected]>button]:text-primary-foreground",
        outside:
          "aria-selected:bg-accent/50 [&>button]:text-muted-foreground [&>button]:opacity-50 [&[aria-selected]>button]:bg-accent/50 [&[aria-selected]>button]:text-muted-foreground [&[aria-selected]>button]:opacity-30",
        disabled: "[&>button]:text-muted-foreground [&>button]:opacity-50 [&[aria-selected]:not([data-outside])>button]:opacity-100",
        range_middle: "[&[aria-selected]>button]:bg-accent [&[aria-selected]>button]:text-accent-foreground",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === "left" ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />,
      }}
      {...props}
    />
  );
}
Calendar.displayName = "Calendar";

export { Calendar };
