import { useId, useState, type FormEvent } from 'react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { WorkSelect } from '@/components/common/WorkSelect';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useCreationAttempt } from '@/hooks/useCreationAttempt';
import { useLibraryActions } from '@/hooks/useEntertainment';
import { SESSION_MINUTES_MAX, pageError, sessionMinutesError } from '@/lib/entertainment';
import type { LibraryEntry } from '@/types/entertainment';

/** Registrar sessão: minutes played and, when the game lists them, the platform. */
export function SessionDialog({ entry, onClose }: { entry: LibraryEntry; onClose: () => void }) {
  const id = useId();
  const actions = useLibraryActions();
  const attempt = useCreationAttempt();
  const platforms = entry.item.platforms ?? [];
  const [minutes, setMinutes] = useState('60');
  const [platform, setPlatform] = useState(platforms[0] ?? '');
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const error = touched ? sessionMinutesError(minutes) : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (sessionMinutesError(minutes)) return;
    const { body, key } = attempt.prepare({ minutes: Number(minutes), platform: platform || undefined });
    setPending(true);
    const result = await actions.logSession(entry, body, key);
    setPending(false);
    if (result.ok) { attempt.reset(); onClose(); } else attempt.failed(result.error);
  }

  return (
    <ResponsiveDialog open onOpenChange={open => { if (!open) onClose(); }} title={`Registrar sessão de ${entry.item.title}`}
      footer={<>
        <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
        <Button type="submit" form={id} disabled={pending}>Salvar</Button>
      </>}>
      <form id={id} noValidate onSubmit={event => void submit(event)}>
        <fieldset disabled={pending}>
          <FieldGroup>
            <Field data-invalid={error ? true : undefined}>
              <FieldLabel htmlFor={`${id}-minutes`}>Minutos jogados</FieldLabel>
              <Input id={`${id}-minutes`} type="number" inputMode="numeric" min={1} max={SESSION_MINUTES_MAX} required autoFocus
                value={minutes} onChange={event => setMinutes(event.target.value)} aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-minutes-error` : undefined} />
              {error && <FieldError id={`${id}-minutes-error`}>{error}</FieldError>}
            </Field>
            {platforms.length > 0 && (
              <Field>
                <FieldLabel htmlFor={`${id}-platform`}>Plataforma</FieldLabel>
                <WorkSelect id={`${id}-platform`} label="Plataforma" value={platform} onChange={setPlatform}
                  options={platforms.map(value => ({ value, label: value }))} />
              </Field>
            )}
          </FieldGroup>
        </fieldset>
      </form>
    </ResponsiveDialog>
  );
}

/** Atualizar página: a reading session from the current page to the new one. */
export function PageDialog({ entry, onClose }: { entry: LibraryEntry; onClose: () => void }) {
  const id = useId();
  const actions = useLibraryActions();
  const attempt = useCreationAttempt();
  const current = entry.progress?.currentPage ?? 0;
  const total = entry.progress?.totalPages ?? null;
  const [page, setPage] = useState(String(total ? Math.min(current + 24, total) : current + 24));
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const error = touched ? pageError(page, current, total) : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (pageError(page, current, total)) return;
    const { key } = attempt.prepare({ entry: entry.id, page: Number(page) });
    setPending(true);
    const result = await actions.updatePage(entry, Number(page), key);
    setPending(false);
    if (result.ok) { attempt.reset(); onClose(); } else attempt.failed(result.error);
  }

  return (
    <ResponsiveDialog open onOpenChange={open => { if (!open) onClose(); }} title={`Atualizar página de ${entry.item.title}`}
      description={`Gera uma sessão de leitura da página ${current} até a nova.${total ? ` Chegar à página ${total} conclui o livro.` : ''}`}
      footer={<>
        <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
        <Button type="submit" form={id} disabled={pending}>Salvar</Button>
      </>}>
      <form id={id} noValidate onSubmit={event => void submit(event)}>
        <fieldset disabled={pending}>
          <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor={`${id}-page`}>Página atual</FieldLabel>
            <Input id={`${id}-page`} type="number" inputMode="numeric" min={current + 1} max={total ?? undefined} required autoFocus
              value={page} onChange={event => setPage(event.target.value)} aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-page-error` : undefined} />
            {error ? <FieldError id={`${id}-page-error`}>{error}</FieldError>
              : total == null && <FieldDescription>Informe o total de páginas da sua edição no item para ver o percentual.</FieldDescription>}
          </Field>
        </fieldset>
      </form>
    </ResponsiveDialog>
  );
}
