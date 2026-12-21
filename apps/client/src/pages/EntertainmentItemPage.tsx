import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { BookOpen, Calendar, ImageOff, RefreshCw, Search, TriangleAlert } from 'lucide-react';
import { HeaderActions } from '@/components/common/HeaderActions';
import { EntertainmentPage } from '@/components/entertainment/EntertainmentPage';
import { FreshCycleAlert } from '@/components/entertainment/item/FreshCycleAlert';
import { CycleSection } from '@/components/entertainment/item/CycleSection';
import { EpisodeChecklist } from '@/components/entertainment/item/EpisodeChecklist';
import { ItemFacts, NotesCard } from '@/components/entertainment/item/ItemCards';
import { ItemHeaderActions } from '@/components/entertainment/item/ItemHeaderActions';
import { BookProgress, GameProgress, MovieProgress } from '@/components/entertainment/item/ItemProgress';
import { MediaCover } from '@/components/entertainment/MediaCover';
import { MEDIA_TYPE_ICON } from '@/components/entertainment/mediaTypeIcons';
import { StatusMenu } from '@/components/entertainment/StatusMenu';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { isNotFound, useEpisodeGuide, useLibraryEntry } from '@/hooks/useEntertainment';
import { useProductToday } from '@/hooks/useProductToday';
import { MEDIA_TYPE_LABEL, isEpisodic, shortDate } from '@/lib/entertainment';
import { checklist, decimal, ratingSource, watchedEpisodes } from '@/lib/entertainment-item';
import type { LibraryEntryDetail } from '@/types/entertainment';

const PROGRESS_TITLE = { SERIES: 'Episódios', ANIME: 'Episódios', GAME: 'Sessões de jogo', BOOK: 'Leitura', MOVIE: 'Assistir' } as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 first:mt-0">
      <h2 className="mb-3 text-base font-semibold leading-6 tracking-[-0.01em]">{title}</h2>
      {children}
    </section>
  );
}

function Chip({ icon: Icon, label, children }: { icon?: typeof Calendar; label?: string; children: ReactNode }) {
  return (
    <li>
      <Badge variant="chip" aria-label={label} className="max-w-full">
        {Icon && <Icon aria-hidden className="size-3 shrink-0 text-muted-foreground" />}
        <span className="truncate">{children}</span>
      </Badge>
    </li>
  );
}

function ItemLoading() {
  return (
    <div role="status">
      <span className="sr-only">Carregando o item…</span>
      <div aria-hidden className="grid grid-cols-[10rem_minmax(0,1fr)] gap-x-6 max-md:grid-cols-[6.5rem_minmax(0,1fr)] max-md:gap-x-4">
        <Skeleton className="aspect-[2/3] w-full motion-reduce:animate-none" />
        <div className="flex flex-col gap-2.5">
          <Skeleton className="h-7 w-1/2 motion-reduce:animate-none" />
          <Skeleton className="h-6 w-[30%] motion-reduce:animate-none" />
          <Skeleton className="h-3.5 w-[90%] motion-reduce:animate-none" />
          <Skeleton className="h-3.5 w-4/5 motion-reduce:animate-none" />
        </div>
      </div>
    </div>
  );
}

function ItemDetail({ detail }: { detail: LibraryEntryDetail }) {
  const { entry, media, records, cycles } = detail;
  const today = useProductToday();
  const episodic = isEpisodic(media.type);
  const guide = useEpisodeGuide(entry.id, episodic);
  const seasons = episodic ? checklist(media, guide.data, watchedEpisodes(records), today) : [];
  const TypeIcon = MEDIA_TYPE_ICON[media.type];
  const source = ratingSource(media.type);
  const banner = media.images?.banner && (media.images.coverLarge || media.images.cover) ? media.images.banner : null;

  let progress: ReactNode;
  if (episodic) progress = <EpisodeChecklist entry={entry} seasons={seasons} averageRuntime={media.runtimeMinutes ?? null} />;
  else if (media.type === 'GAME') progress = <GameProgress entry={entry} records={records} />;
  else if (media.type === 'BOOK') progress = <BookProgress entry={entry} records={records} />;
  else progress = <MovieProgress entry={entry} />;

  return (
    <>
      <HeaderActions><ItemHeaderActions entry={entry} cycles={cycles} records={records} /></HeaderActions>
      <div className="grid grid-cols-[10rem_minmax(0,1fr)] grid-rows-[auto_1fr] gap-x-6 max-md:grid-cols-[6.5rem_minmax(0,1fr)] max-md:gap-x-4">
        <MediaCover item={media} large className="row-span-2 self-start max-md:row-span-1" />
        <div className="min-w-0">
          <h2 className="text-2xl font-semibold leading-8 tracking-[-0.025em] [overflow-wrap:break-word] max-md:text-xl max-md:leading-7">{media.title}</h2>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            <Chip icon={TypeIcon} label={`Tipo: ${MEDIA_TYPE_LABEL[media.type].label}`}>{MEDIA_TYPE_LABEL[media.type].label}</Chip>
            <li className="max-w-full"><StatusMenu entry={entry} chip /></li>
            {media.releaseYear != null && <Chip icon={Calendar} label={`Lançamento: ${media.releaseYear}`}>{media.releaseYear}</Chip>}
            {media.type === 'BOOK' && media.authors?.length > 0 && (
              <Chip icon={BookOpen} label={`Autoria: ${media.authors.join(', ')}`}>{media.authors.join(', ')}</Chip>
            )}
            {media.externalRating != null && (
              <li>
                <Badge variant="chip" aria-label={`Nota ${decimal(media.externalRating)} de 10 no ${source}, não a sua`}
                  className="gap-[0.3125rem] border-primary/35 bg-primary/[0.08]">
                  <span aria-hidden className="text-muted-foreground">{source}</span>
                  <span aria-hidden className="font-semibold tabular-nums text-primary">
                    {decimal(media.externalRating)}<span className="font-normal text-muted-foreground">/10</span>
                  </span>
                </Badge>
              </li>
            )}
          </ul>
        </div>
        {media.description && (
          <div className="mt-5 max-md:col-span-2">
            <p className="max-w-[65ch] whitespace-pre-line text-sm leading-relaxed">{media.description}</p>
          </div>
        )}
      </div>
      {guide.isError && (
        <Alert variant="destructive" className="my-4">
          <TriangleAlert aria-hidden />
          <AlertTitle>Dados da fonte desatualizados</AlertTitle>
          <AlertDescription>
            <p className="text-muted-foreground">
              O {source} não respondeu. Mostrando a cópia salva em {shortDate(media.fetchedAt)}; seu progresso está em dia.
            </p>
            <Button type="button" variant="outline" size="sm" className="mt-3" disabled={guide.isFetching} onClick={() => void guide.refetch()}>
              <RefreshCw aria-hidden />Tentar de novo
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <div className="mt-8 grid grid-cols-[minmax(0,1fr)_20rem] items-start gap-6 max-md:grid-cols-1">
        <div className="min-w-0">
          <Section title={PROGRESS_TITLE[media.type]}><FreshCycleAlert entry={entry} records={records} />{progress}</Section>
          <Section title="Ciclos de consumo"><CycleSection entry={entry} cycles={cycles} records={records} /></Section>
        </div>
        <aside aria-label="Sobre o item" className="flex min-w-0 flex-col gap-3">
          {banner && (
            <div className="aspect-video w-full overflow-hidden rounded-lg bg-muted">
              <img src={banner} alt={`Banner de ${media.title}`} decoding="async" className="size-full object-cover" />
            </div>
          )}
          <ItemFacts media={media} />
          <NotesCard key={entry.cycle?.id ?? 'none'} entry={entry} />
        </aside>
      </div>
    </>
  );
}

/** The item page of a library entry (`/entertainment/library/:entryId`): progress, cycle, facts and notes. */
export default function EntertainmentItemPage() {
  const { entryId } = useParams();
  const id = Number(entryId);
  const query = useLibraryEntry(id);
  const title = query.data?.media.title ?? 'Item';

  let body;
  if (!Number.isSafeInteger(id) || id <= 0 || (query.isError && isNotFound(query.error))) body = (
    <Empty className="border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon"><ImageOff aria-hidden /></EmptyMedia>
        <EmptyTitle>Item não encontrado</EmptyTitle>
        <EmptyDescription>Ele pode ter sido removido da sua lista.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button asChild><Link to="/entertainment/search"><Search aria-hidden />Buscar títulos</Link></Button></EmptyContent>
    </Empty>
  );
  else if (query.isPending) body = <ItemLoading />;
  else if (query.isError) body = (
    <Empty role="alert" className="border border-solid">
      <EmptyHeader>
        <EmptyMedia variant="icon"><TriangleAlert aria-hidden /></EmptyMedia>
        <EmptyTitle>Não foi possível carregar este item</EmptyTitle>
        <EmptyDescription>As fontes externas não responderam. Seus registros estão salvos e voltam assim que a conexão for restabelecida.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button type="button" onClick={() => void query.refetch()}><RefreshCw aria-hidden />Tentar de novo</Button></EmptyContent>
    </Empty>
  );
  else body = <ItemDetail detail={query.data} />;

  return <EntertainmentPage title={title}>{body}</EntertainmentPage>;
}
