import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { DraftDialog } from '@/components/common/DraftDialog';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { MovementPhotos, type DraftPhoto, type DraftPhotos } from '@/components/health/library/MovementPhotos';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/components/ui/sonner';
import { useReadCustomExercise, useSaveExercise } from '@/hooks/useExercises';
import { writeError } from '@/hooks/useHealth';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { isConflict } from '@/hooks/useWorkoutSession';
import { MUSCLES } from '@/lib/health';
import { shake } from '@/lib/motion';
import { EQUIPMENT } from '@/lib/workout';
import { mediaUrl } from '@/services/workoutService';
import type { CustomExercise, CustomExerciseInput, Equipment, ExercisePhoto, MuscleGroup, PhotoPosition } from '@/types/health';

/** What was already searched or filtered in the library. */
export type ExerciseSeed = { name: string; muscle: MuscleGroup };
type Fields = { name: string; primaryMuscle: MuscleGroup; equipment: Equipment; note: string };

const POSITIONS: { position: PhotoPosition; of: string }[] = [{ position: 'START', of: 'do início' }, { position: 'END', of: 'do fim' }];
const photoOf = (photo: ExercisePhoto | null | undefined): DraftPhoto | null => (photo ? { url: mediaUrl(photo.url), file: null } : null);
const photosOf = (exercise: CustomExercise | null): DraftPhotos => ({ START: photoOf(exercise?.startPhoto), END: photoOf(exercise?.endPhoto) });
const fieldsOf = (exercise: CustomExercise | null, seed: ExerciseSeed): Fields => (exercise
  ? { name: exercise.name, primaryMuscle: exercise.primaryMuscle, equipment: exercise.equipment, note: exercise.note ?? '' }
  : { name: seed.name, primaryMuscle: seed.muscle, equipment: 'MACHINE', note: '' });
const same = (a: Fields, b: Fields) => JSON.stringify({ ...a, name: a.name.trim(), note: a.note.trim() }) === JSON.stringify(b);
/** Nginx refuses a big file before the API can say why. */
const photoError = (error: unknown) => (isAxiosError(error) && error.response?.status === 413 ? 'Envie uma imagem de até 2 MB.' : writeError(error, 'A conexão falhou.'));

function SelectField<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Record<T, string>; onChange: (value: T) => void }) {
  const id = useId();
  return (
    <Field className="min-w-0">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select value={value} onValueChange={next => onChange(next as T)}>
        <SelectTrigger id={id} className="max-md:h-11"><SelectValue /></SelectTrigger>
        <SelectContent>{Object.entries<string>(options).map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}</SelectContent>
      </Select>
    </Field>
  );
}

/**
 * Creates or edits an exercise of the person. The exercise is saved first and the photos after it: when one fails, the
 * exercise stays, and sending again only sends what is missing.
 */
export function CustomExerciseDialog({ open, exercise, seed, onOpenChange }: {
  open: boolean;
  /** Null to create one, from `seed`. */
  exercise: CustomExercise | null;
  seed: ExerciseSeed;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const [known, setKnown] = useState(exercise);
  const [start] = useState(() => fieldsOf(exercise, seed));
  const [fields, setFields] = useState(start);
  const [photos, setPhotos] = useState(() => photosOf(exercise));
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [unnamed, setUnnamed] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const { save, photo, refresh, change: forget, uncertain } = useSaveExercise();
  const reread = useReadCustomExercise();
  const returnFocus = useReturnFocus(open);

  // The browser keeps each photo in memory until its address is given back.
  const urls = useRef(new Set<string>());
  useEffect(() => { const made = urls.current; return () => made.forEach(url => URL.revokeObjectURL(url)); }, []);
  const setPhoto = (position: PhotoPosition, next: DraftPhoto | null) => {
    if (next?.file) urls.current.add(next.url);
    setNotice(null);
    setPhotos(before => ({ ...before, [position]: next }));
  };
  const change = (next: Partial<Fields>) => {
    forget();
    setNotice(null);
    setUnnamed(false);
    setFields(before => ({ ...before, ...next }));
  };

  const savedPhoto = (of: CustomExercise, position: PhotoPosition) => (position === 'START' ? of.startPhoto : of.endPhoto);
  const isPending = (of: CustomExercise, position: PhotoPosition) => photos[position]?.file != null || (photos[position] === null && savedPhoto(of, position) !== null);
  /** With the version of another place, the photo goes over what is there now: it is the one the person chose. */
  const sendPhoto = async (of: CustomExercise, position: PhotoPosition) => {
    const change = { position, photo: photos[position]?.file ?? null };
    try {
      return await photo.mutateAsync({ exercise: of, change });
    } catch (error) {
      if (!isConflict(error)) throw error;
      return photo.mutateAsync({ exercise: await reread(of.id), change });
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!fields.name.trim()) {
      setUnnamed(true);
      nameRef.current?.focus();
      if (nameRef.current) shake(nameRef.current);
      return;
    }
    setNotice(null);
    setSending(true);
    try {
      let current = known;
      if (!current || !same(fields, fieldsOf(current, seed))) {
        const input: CustomExerciseInput = {
          name: fields.name.trim(), primaryMuscle: fields.primaryMuscle, equipment: fields.equipment, note: fields.note.trim(),
          // What this form does not show stays as it is.
          ...(current && { secondaryMuscles: current.secondaryMuscles.filter(muscle => muscle !== fields.primaryMuscle), link: current.link ?? undefined }),
        };
        current = await save.mutateAsync({ known: current, input });
        setKnown(current);
      }
      const failures: string[] = [];
      for (const { position, of } of POSITIONS) {
        if (!isPending(current, position)) continue;
        try {
          current = await sendPhoto(current, position);
          setKnown(current);
          setPhotos(before => ({ ...before, [position]: before[position] && { ...before[position], file: null } }));
        } catch (error) {
          failures.push(`a foto ${of} não foi enviada. ${photoError(error)}`);
        }
      }
      void refresh();
      if (failures.length) {
        setNotice(`O exercício está salvo, mas ${failures.join(' E ')} Tente de novo, ou feche e adicione depois.`);
        return;
      }
      toast.success(exercise ? 'Exercício salvo' : 'Exercício criado');
      onOpenChange(false);
    } catch (error) {
      if (known && isConflict(error)) {
        const latest = await reread(known.id).catch(() => null);
        if (latest) setKnown(latest);
        setNotice('Este exercício mudou em outro lugar. O que você digitou continua aqui: salve de novo para valer o que está na tela.');
      } else setNotice(writeError(error, 'Não foi possível salvar o exercício. Tente de novo: ele não é criado duas vezes.'));
    } finally {
      setSending(false);
    }
  };

  const dirty = known ? !same(fields, fieldsOf(known, seed)) || POSITIONS.some(({ position }) => isPending(known, position)) : !same(fields, start) || photos.START !== null || photos.END !== null;
  return (
    <DraftDialog open={open} onOpenChange={onOpenChange} dirty={dirty} busy={sending} uncertain={uncertain} className="sm:max-w-md"
      title={exercise ? 'Editar exercício' : 'Novo exercício'} description="Só você vê. O músculo primário conta para a fadiga."
      contentProps={{ onCloseAutoFocus: returnFocus }}
      footer={<Button type="submit" form={formId} disabled={sending || loading}>{sending ? 'Salvando…' : uncertain ? 'Repetir tentativa' : known ? 'Salvar exercício' : 'Criar exercício'}</Button>}>
      <form id={formId} onSubmit={event => void submit(event)} noValidate>
        <fieldset disabled={sending || uncertain} className="flex min-w-0 flex-col gap-5">
          <Field data-invalid={unnamed}>
            <FieldLabel htmlFor={`${formId}-name`}>Nome do exercício</FieldLabel>
            <Input ref={nameRef} id={`${formId}-name`} value={fields.name} maxLength={80} placeholder="Ex.: Remada cavalinho" onChange={event => change({ name: event.target.value })}
              aria-invalid={unnamed} aria-describedby={unnamed ? `${formId}-error` : undefined} />
            {unnamed && <FieldError id={`${formId}-error`} className="text-xs text-now">Dê um nome para o exercício.</FieldError>}
          </Field>
          <MovementPhotos photos={photos} onPhoto={setPhoto} loading={loading} onLoading={setLoading} />
          <div className="grid grid-cols-2 gap-3">
            <SelectField label="Músculo primário" value={fields.primaryMuscle} options={MUSCLES} onChange={primaryMuscle => change({ primaryMuscle })} />
            <SelectField label="Equipamento" value={fields.equipment} options={EQUIPMENT} onChange={equipment => change({ equipment })} />
          </div>
          <Field>
            <FieldLabel htmlFor={`${formId}-note`}>Nota de execução</FieldLabel>
            <Input id={`${formId}-note`} value={fields.note} maxLength={500} placeholder="Ex.: banco no 2º pino" onChange={event => change({ note: event.target.value })} />
          </Field>
        </fieldset>
        {notice && <div className="mt-4"><WorkFeedback error message={notice} /></div>}
      </form>
    </DraftDialog>
  );
}
