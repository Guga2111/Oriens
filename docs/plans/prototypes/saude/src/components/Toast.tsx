import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SuccessCheck } from "@/components/ui/success-check";
import { cn } from "@/lib/utils";

export interface ToastMessage {
  msg: string;
  undo?: () => void;
}

export function Toast({ toast, isMobile, onClose }: { toast: ToastMessage; isMobile: boolean; onClose: () => void }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "absolute z-50 flex items-center gap-2 rounded-lg border border-border bg-popover px-3.5 py-2 text-xs text-popover-foreground shadow-lg",
        // No celular, acima da barra de navegação e do timer de descanso
        isMobile
          ? "inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] [&>button]:ml-auto"
          : "bottom-4 right-4 max-w-[calc(100%-2rem)]",
      )}
    >
      <SuccessCheck key={toast.msg} className="text-positive" />
      <span className="py-1">{toast.msg}</span>
      {toast.undo && (
        <Button
          type="button"
          onClick={() => {
            toast.undo?.();
            onClose();
          }}
          variant="ghost" size="sm" className="-mr-1.5 ml-1 h-9 shrink-0 font-semibold text-primary hover:text-primary"
        >
          <Undo2 aria-hidden />
          Desfazer
        </Button>
      )}
    </div>
  );
}
