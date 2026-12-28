import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { dialogTitleFocusCls, dialogTitleProps, focusDialogTitle } from "../dialogFocus";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ResponsiveModal";

interface FinishDialogProps {
  open: boolean;
  done: number;
  pending: number;
  onOpenChange: (open: boolean) => void;
  onFinish: () => void;
}

/** Encerrar com séries pendentes pede confirmação */
export function FinishDialog({ open, done, pending, onOpenChange, onFinish }: FinishDialogProps) {
  const nothingDone = done === 0;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onOpenAutoFocus={focusDialogTitle} className="w-[calc(100%-1.5rem)] max-w-sm rounded-2xl">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle {...dialogTitleProps} className={cn("leading-snug", dialogTitleFocusCls)}>
            {nothingDone ? "Descartar este treino?" : `Encerrar com ${pending} ${pending === 1 ? "série pendente" : "séries pendentes"}?`}
          </DialogTitle>
          <DialogDescription>
            {nothingDone
              ? "Nenhuma série foi concluída, então não há o que salvar."
              : `${done === 1 ? "A série concluída será salva." : `As ${done} séries concluídas serão salvas.`} As pendentes ficam fora do volume.`}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Button className="h-10" onClick={() => onOpenChange(false)}>
            Continuar treino
          </Button>
          <Button
            variant="outline"
            className="h-10"
            onClick={() => {
              onOpenChange(false);
              onFinish();
            }}
          >
            {nothingDone ? "Descartar treino" : "Encerrar agora"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
