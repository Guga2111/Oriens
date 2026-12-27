import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { INITIAL_MUSCLES, type ExerciseItem, type MuscleId } from "../data/healthFixtures";
import { MovementPhotos, type MovementFrames } from "./MovementPhotos";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, ModalActions, useViewportModal } from "./ResponsiveModal";
import { dialogTitleFocusCls, dialogTitleProps, focusDialogTitle } from "./dialogFocus";

const EQUIPMENT = ["Máquina", "Halter", "Barra", "Cabo", "Peso corporal"].map((name) => ({ id: name, name }));

export interface CustomExerciseSeed {
  name: string;
  muscle: MuscleId;
}

interface CustomExerciseDialogProps {
  open: boolean;
  /** O que já foi buscado ou filtrado na Biblioteca */
  seed: CustomExerciseSeed;
  onOpenChange: (open: boolean) => void;
  onCreate: (ex: ExerciseItem) => void;
}

function SelectField({ label, value, options, onChange }: { label: string; value: string; options: { id: string; name: string }[]; onChange: (value: string) => void }) {
  const { isMobile } = useViewportModal();
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className={cn(isMobile && "h-10")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.id} value={o.id}>
              {o.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function CustomExerciseForm({ seed, onOpenChange, onCreate }: Omit<CustomExerciseDialogProps, "open">) {
  const { isMobile } = useViewportModal();
  const id = useId();
  const [name, setName] = useState(seed.name);
  const [muscle, setMuscle] = useState<MuscleId>(seed.muscle);
  const [equip, setEquip] = useState("Máquina");
  const [cue, setCue] = useState("");
  const [frames, setFrames] = useState<MovementFrames>([]);
  const [loadingPhoto, setLoadingPhoto] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const note = cue.trim();
    onCreate({
      id: `ex-${Date.now()}`,
      name: name.trim(),
      primary: muscle,
      secondary: [],
      equip,
      pr: "Sem registro",
      rm1: 0,
      cue: note || "Exercício customizado da conta.",
      steps: [note || "Execute o movimento com amplitude controlada e postura firme."],
      frames: frames.filter((frame): frame is string => Boolean(frame)),
    });
    onOpenChange(false);
  };

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-5 py-5">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-name`}>Nome do exercício</Label>
          <Input id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Remada cavalinho" pattern=".*\S.*" required className={cn(isMobile && "h-10")} />
        </div>
        <MovementPhotos value={frames} onChange={setFrames} loading={loadingPhoto} onLoading={setLoadingPhoto} />
        <div className="grid grid-cols-2 gap-3">
          <SelectField label="Músculo primário" value={muscle} options={Object.values(INITIAL_MUSCLES)} onChange={(v) => setMuscle(v as MuscleId)} />
          <SelectField label="Equipamento" value={equip} options={EQUIPMENT} onChange={setEquip} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-cue`}>Nota de execução</Label>
          <Input id={`${id}-cue`} value={cue} onChange={(e) => setCue(e.target.value)} placeholder="Ex.: banco no 2º pino" className={cn(isMobile && "h-10")} />
        </div>
      </div>
      <ModalActions onCancel={() => onOpenChange(false)}>
        <Button type="submit" size="sm" disabled={loadingPhoto}>
          Criar exercício
        </Button>
      </ModalActions>
    </form>
  );
}

export function CustomExerciseDialog({ open, ...form }: CustomExerciseDialogProps) {
  return (
    <Dialog open={open} onOpenChange={form.onOpenChange}>
      <DialogContent
        onOpenAutoFocus={focusDialogTitle}
        className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-2xl border-border/80 bg-card p-0 focus:outline-none"
      >
        <DialogHeader className="space-y-0 border-b border-border/60 py-4 pl-5 pr-14">
          <DialogTitle {...dialogTitleProps} className={cn("text-base font-semibold leading-5", dialogTitleFocusCls)}>
            Novo exercício
          </DialogTitle>
          <DialogDescription className="mt-1 text-xs">Só você vê. O músculo primário conta para a fadiga.</DialogDescription>
        </DialogHeader>
        <CustomExerciseForm {...form} />
      </DialogContent>
    </Dialog>
  );
}
