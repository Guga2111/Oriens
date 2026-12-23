import { Info, Undo2 } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { canDiscardCycle } from '@/lib/entertainment-item';
import type { ConsumptionRecord, LibraryEntry, MediaType } from '@/types/entertainment';
import { useCycleDiscard } from './useCycleDiscard';

const EPISODES = 'Os episódios foram desmarcados para você acompanhar de novo.';
const FRESH: Record<MediaType, string> = {
  SERIES: EPISODES, ANIME: EPISODES, MOVIE: 'Marque como assistido quando terminar.',
  GAME: 'As sessões novas contam neste ciclo.', BOOK: 'A leitura voltou para a página 0.',
};

/** Above the progress of a cycle just opened by Reassistir and without progress: it started from zero and can be discarded. */
export function FreshCycleAlert({ entry, records }: { entry: LibraryEntry; records: ConsumptionRecord[] }) {
  const discard = useCycleDiscard(entry, records);
  if (!canDiscardCycle(entry) || discard.progress) return null;
  return (
    <>
      <Alert role="status" className="mb-4 bg-card [&>svg]:text-primary">
        <Info aria-hidden className="size-4" />
        <AlertTitle className="text-sm leading-5">{discard.number}º ciclo começou do zero</AlertTitle>
        <AlertDescription>
          <p className="text-muted-foreground">
            {FRESH[entry.item.type]} O {discard.number - 1}º ciclo continua guardado em Ciclos de consumo.
          </p>
          <Button type="button" variant="outline" size="sm" className="mt-3" disabled={discard.busy} onClick={discard.request}>
            <Undo2 aria-hidden />Descartar {discard.number}º ciclo
          </Button>
        </AlertDescription>
      </Alert>
      {discard.dialog}
    </>
  );
}
