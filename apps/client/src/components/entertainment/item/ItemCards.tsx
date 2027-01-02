import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, CloudAlert, ExternalLink, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useLatest } from '@/hooks/useLatest';
import { useSaveNotes } from '@/hooks/useEntertainment';
import { factRows } from '@/lib/entertainment-item';
import { cn } from '@/lib/utils';
import type { LibraryEntry, MediaDetail } from '@/types/entertainment';

/** A titled card of the item page's side column. */
export function ItemCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-lg border bg-card text-card-foreground">
      <h3 className="px-4 pb-3 pt-4 text-base font-semibold tracking-[-0.01em]">{title}</h3>
      <div className="px-4 pb-4">{children}</div>
    </section>
  );
}

/** Ficha: what the source says about the item. A book links to its page at Google Books. */
export function ItemFacts({ media }: { media: MediaDetail }) {
  const rows: [string, ReactNode][] = factRows(media);
  if (media.type === 'BOOK' && media.sourceUrl) rows.push(['Fonte', (
    <a href={media.sourceUrl} target="_blank" rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      Ver no Google Books<ExternalLink aria-hidden className="size-3.5" /><span className="sr-only"> (abre em nova aba)</span>
    </a>
  )]);
  return (
    <ItemCard title="Ficha">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
      </dl>
    </ItemCard>
  );
}

const NOTES_MAX = 10_000;
const SAVE_DELAY_MS = 1_000;
type NotesState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

const clock = (date: Date) => `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

/**
 * Anotações of the latest cycle: plain text that saves by itself a second after typing stops, on leaving the field
 * and with ⌘S or Ctrl+S, saying what happened. A failed save keeps the text and offers another try.
 */
export function NotesCard({ entry }: { entry: LibraryEntry }) {
  const save = useSaveNotes();
  const stored = entry.cycle?.notes ?? '';
  const [draft, setDraft] = useState(stored);
  const [state, setState] = useState<NotesState>('idle');
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const timer = useRef<number | null>(null);
  /** What the API keeps, as far as this card knows. */
  const [synced, setSynced] = useState(stored);
  const sent = useLatest(synced);
  const title = entry.item.title;
  const id = `notes-${entry.id}`;

  // Another session (or the conflict retry) changed the stored notes while this one has nothing pending: follow it.
  if (state !== 'dirty' && state !== 'saving' && state !== 'error' && stored !== synced) {
    setSynced(stored);
    setDraft(stored);
  }

  async function flush(text = draft) {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    if ((text.trim() ? text : '') === sent.current) { if (state === 'dirty') setState(savedAt ? 'saved' : 'idle'); return; }
    setState('saving');
    const result = await save(entry, text);
    if (result.ok) {
      // Blank notes are stored as none: compare with what the API keeps, so the draft is not replaced.
      setSynced(text.trim() ? text : '');
      setSavedAt(new Date());
      setState('saved');
    } else setState('error');
  }

  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  const change = (text: string) => {
    setDraft(text);
    setState('dirty');
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(text), SAVE_DELAY_MS);
  };

  let status: ReactNode;
  if (!entry.cycle) status = 'As anotações ficam no ciclo, que começa no primeiro registro de progresso.';
  else if (state === 'dirty') status = <><span aria-hidden className="size-1.5 rounded-full bg-primary" />Alterações não salvas</>;
  else if (state === 'saving') status = <><LoaderCircle aria-hidden className="size-3.5 animate-spin motion-reduce:animate-none" />Salvando…</>;
  else if (state === 'saved' && savedAt) status = <><Check aria-hidden className="size-3.5" />Salvo às {clock(savedAt)}</>;
  else if (state === 'error') status = (
    <>
      <span className="inline-flex items-center gap-1.5 text-destructive"><CloudAlert aria-hidden className="size-3.5" />Não foi possível salvar. O texto continua aqui.</span>
      <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={() => void flush()}>Tentar de novo</Button>
    </>
  );
  else if (stored) status = <><Check aria-hidden className="size-3.5" />Salvo</>;
  else status = 'Salva sozinha enquanto você escreve';

  return (
    <ItemCard title="Anotações">
      <Label className="sr-only" htmlFor={id}>Anotações sobre {title}</Label>
      <Textarea id={id} value={draft} maxLength={NOTES_MAX} disabled={!entry.cycle} aria-describedby={`${id}-status`}
        aria-keyshortcuts="Meta+S Control+S" placeholder={`O que você quer lembrar de ${title}? Cenas, citações, com quem viu…`}
        onChange={event => change(event.target.value)} onBlur={() => void flush()}
        onKeyDown={event => {
          if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') { event.preventDefault(); void flush(); }
        }}
        className="max-h-96 min-h-[7.5rem] [field-sizing:content]" />
      <div className="mt-2 flex min-h-6 items-center justify-between gap-3 text-xs text-muted-foreground">
        <span id={`${id}-status`} role="status" aria-live="polite" className="inline-flex flex-wrap items-center gap-1.5">{status}</span>
        {draft.length >= NOTES_MAX * 0.8 && (
          <span className={cn('tabular-nums', draft.length >= NOTES_MAX && 'text-destructive')}>{draft.length}/{NOTES_MAX}</span>
        )}
      </div>
    </ItemCard>
  );
}
