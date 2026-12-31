import { useRef, useState, type ReactNode } from 'react';
import { HelpCircle, RefreshCw, Target, TriangleAlert } from 'lucide-react';
import { GuidedTour, type TourStep } from '@/components/common/GuidedTour';
import { HeaderActions } from '@/components/common/HeaderActions';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { HealthOnboarding } from '@/components/health/onboarding/HealthOnboarding';
import { HealthSummaryBody, HealthSummarySkeleton } from '@/components/health/HealthSummaryBody';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { toast } from '@/components/ui/sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useDismissHealthInvite, useHealthProfile, useHealthSummary } from '@/hooks/useHealth';
import { isTourSeen, markTourSeen } from '@/lib/tour';

const TOUR_KEY = 'oriens.health.tour.v1';
/** One step for each tab that exists; #328, #329 and #330 add theirs. */
const TOUR_STEPS: readonly TourStep[] = [{
  id: 'summary',
  target: 'health-summary',
  title: 'Resumo: como está o seu dia',
  description: 'Comida, água, treino e peso de hoje em uma tela. É por aqui que você começa.',
}];

/** Resumo, the home of Saúde: today, the last 7 days and the recovery of the muscles. */
export default function HealthSummaryPage() {
  const profile = useHealthProfile();
  const summary = useHealthSummary();
  const dismissInvite = useDismissHealthInvite();
  /** Null until the profile arrives, which decides once whether the first steps open by themselves. */
  const [setupOpen, setSetupOpen] = useState<boolean | null>(null);
  const [tourOpen, setTourOpen] = useState(false);
  const helpRef = useRef<HTMLButtonElement>(null);
  if (setupOpen === null && profile.data) setSetupOpen(profile.data.status === 'NOT_STARTED');

  const dismissSetup = () => {
    setSetupOpen(false);
    if (profile.data?.status !== 'NOT_STARTED') return;
    dismissInvite.mutate(undefined, {
      onError: () => toast.error('Não foi possível guardar sua escolha. Os primeiros passos podem abrir de novo na próxima visita.'),
    });
  };
  const finishSetup = () => {
    setSetupOpen(false);
    toast.success('Metas salvas');
    if (!isTourSeen(TOUR_KEY)) setTourOpen(true);
  };
  const closeTour = () => {
    setTourOpen(false);
    markTourSeen(TOUR_KEY);
  };
  const reload = () => void Promise.all([profile.refetch(), summary.refetch()]);

  let body: ReactNode;
  if (summary.data && profile.data) body = (
    <>
      {(summary.isError || profile.isError) && (
        <div className="mb-6"><WorkFeedback error message="Não foi possível atualizar. Os dados abaixo podem estar desatualizados." retry={reload} retryLabel="Tentar de novo" /></div>
      )}
      {profile.data.status !== 'COMPLETE' && (
        <Alert role="status" className="mb-6">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>Sem suas metas, o Resumo mostra só o que você registrou.</span>
            <Button type="button" size="sm" onClick={() => setSetupOpen(true)}><Target aria-hidden />Definir metas</Button>
          </AlertDescription>
        </Alert>
      )}
      <HealthSummaryBody summary={summary.data} targetKg={profile.data.profile?.targetWeightKg ?? null} />
    </>
  );
  else if (summary.isError || profile.isError) body = (
    <Empty role="alert" className="border border-solid">
      <EmptyHeader>
        <EmptyMedia variant="icon"><TriangleAlert aria-hidden /></EmptyMedia>
        <EmptyTitle>Não foi possível carregar o resumo</EmptyTitle>
        <EmptyDescription>Seus registros estão salvos. Tente de novo em instantes.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button type="button" onClick={reload}><RefreshCw aria-hidden />Tentar de novo</Button></EmptyContent>
    </Empty>
  );
  else body = <HealthSummarySkeleton />;

  const today = summary.data?.date;
  const latest = summary.data?.latestWeight;
  return (
    <div className="mx-auto w-full max-w-7xl">
      <h1 className="sr-only">Resumo da Saúde</h1>
      <HeaderActions>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button ref={helpRef} type="button" variant="ghost" size="icon" aria-label="Abrir tour guiado" disabled={!summary.data} onClick={() => setTourOpen(true)}>
              <HelpCircle aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Como funciona</TooltipContent>
        </Tooltip>
      </HeaderActions>
      {body}
      {profile.data && today && (
        <HealthOnboarding
          open={setupOpen === true}
          version={profile.data.version}
          today={today}
          todayKg={latest?.weighedOn === today ? latest.weightKg : null}
          submitLabel={isTourSeen(TOUR_KEY) ? 'Salvar metas' : 'Salvar e ver o tour'}
          onDismiss={dismissSetup}
          onSaved={finishSetup}
        />
      )}
      <GuidedTour open={tourOpen} steps={TOUR_STEPS} onClose={closeTour} fallbackFocus={helpRef} />
    </div>
  );
}
