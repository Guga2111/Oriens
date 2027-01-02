import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import * as React from "react";
import { Drawer } from "vaul";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ViewportModalContextValue {
  isMobile: boolean;
  portalContainer: HTMLElement | null;
}

const ViewportModalContext = React.createContext<ViewportModalContextValue>({
  isMobile: false,
  portalContainer: null,
});

export function ViewportModalProvider({
  isMobile,
  portalContainer,
  children,
}: ViewportModalContextValue & { children: React.ReactNode }) {
  const value = React.useMemo(
    () => ({ isMobile, portalContainer }),
    [isMobile, portalContainer],
  );
  return <ViewportModalContext.Provider value={value}>{children}</ViewportModalContext.Provider>;
}

export function useViewportModal() {
  return React.useContext(ViewportModalContext);
}

/** Radix Dialog no desktop; Drawer (vaul, o mesmo de components/ui/drawer) no mobile, que fecha ao arrastar para baixo */
function Dialog(props: { open?: boolean; onOpenChange?: (open: boolean) => void; children: React.ReactNode }) {
  const { isMobile, portalContainer } = useViewportModal();
  return isMobile ? <Drawer.Root container={portalContainer} {...props} /> : <DialogPrimitive.Root {...props} />;
}
const DialogTrigger = DialogPrimitive.Trigger;
const DialogClose = DialogPrimitive.Close;

interface ResponsiveDialogContentProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  showClose?: boolean;
}

/**
 * Dialog no desktop; Bottom Sheet ancorado na base do app no mobile.
 * No preview "Celular 390", monta dentro do container do celular via Portal
 * para deslizar exatamente da borda inferior do app.
 */
const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  ResponsiveDialogContentProps
>(({ className, children, showClose = true, ...props }, ref) => {
  const { isMobile, portalContainer } = useViewportModal();
  const Overlay = isMobile ? Drawer.Overlay : DialogPrimitive.Overlay;
  const Content = isMobile ? Drawer.Content : DialogPrimitive.Content;

  return (
    <DialogPrimitive.Portal container={isMobile && portalContainer ? portalContainer : undefined}>
      <Overlay
        className={cn(
          // eslint-disable-next-line no-restricted-syntax -- shadcn-exception: véu preto, igual ao Dialog do shadcn
          "inset-0 z-50 bg-black/60",
          isMobile
            ? "absolute"
            : "fixed data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
        )}
      />
      <Content
        ref={ref}
        className={cn(
          isMobile
            ? "absolute inset-x-0 bottom-0 z-50 flex flex-col gap-4 border-t border-border/80 bg-card px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-0 shadow-[0_-18px_42px_-12px_hsl(0_0%_0%/0.28)] focus:outline-none dark:shadow-[0_-18px_46px_-10px_hsl(0_0%_0%/0.65)]"
            : "fixed left-1/2 top-1/2 z-50 grid w-full max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-border/80 bg-card p-6 shadow-2xl duration-200 focus:outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]",
          className,
          // No mobile, geometria de Bottom Sheet prevalece sobre max-w/rounded/width pensados para desktop
          isMobile &&
            "left-auto top-auto w-full max-w-none max-h-[88%] rounded-b-none rounded-t-2xl border-x-0 border-b-0",
        )}
        {...props}
      >
        {isMobile && (
          <div className="flex shrink-0 justify-center pb-1 pt-2.5" aria-hidden>
            <span className="h-1 w-10 rounded-full bg-muted-foreground/30" />
          </div>
        )}
        {children}
        {showClose && (
          <DialogPrimitive.Close
            className={cn(
              "absolute right-3.5 inline-flex size-8 items-center justify-center rounded-full text-muted-foreground opacity-80 transition-colors hover:bg-muted hover:text-foreground hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-card disabled:pointer-events-none",
              isMobile ? "right-2.5 top-2.5 size-11" : "top-4",
            )}
          >
            <X className="size-4" />
            <span className="sr-only">Fechar</span>
          </DialogPrimitive.Close>
        )}
      </Content>
    </DialogPrimitive.Portal>
  );
});
DialogContent.displayName = "ResponsiveDialogContent";

const DialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col space-y-1.5 text-left", className)} {...props} />
);
DialogHeader.displayName = "ResponsiveDialogHeader";

/**
 * Rodapé de ações. No desktop, botões compactos à direita com Cancelar. No mobile, a ação principal ocupa
 * a largura toda na zona do polegar; Cancelar some, porque o sheet já fecha no X, no fundo e ao arrastar.
 */
function ModalActions({
  info,
  onCancel,
  cancelLabel = "Cancelar",
  secondary,
  children,
}: {
  info?: React.ReactNode;
  onCancel?: () => void;
  cancelLabel?: string;
  secondary?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { isMobile } = useViewportModal();
  if (isMobile) {
    return (
      <div className="flex shrink-0 flex-col gap-2 border-t border-border/60 bg-card px-5 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3">
        {info && <div className="text-center text-xs tabular-nums text-muted-foreground">{info}</div>}
        <div className="flex gap-2 [&>button]:h-11 [&>button]:rounded-xl [&>button]:text-sm [&>button:last-child]:flex-1">
          {secondary}
          {children}
        </div>
      </div>
    );
  }
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border/60 bg-muted/25 px-5 py-3.5">
      <div className="min-w-0 text-xs tabular-nums text-muted-foreground">{info}</div>
      <div className="flex shrink-0 items-center gap-2">
        {secondary}
        {onCancel && (
          <Button
            type="button"
            onClick={onCancel}
            variant="ghost" size="sm"
          >
            {cancelLabel}
          </Button>
        )}
        {children}
      </div>
    </div>
  );
}

const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn("flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:space-x-2", className)}
    {...props}
  />
);
DialogFooter.displayName = "ResponsiveDialogFooter";

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("text-lg font-semibold leading-none tracking-tight text-foreground", className)}
    {...props}
  />
));
DialogTitle.displayName = "ResponsiveDialogTitle";

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
));
DialogDescription.displayName = "ResponsiveDialogDescription";

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  ModalActions,
};
