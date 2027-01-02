import { useState, type ReactNode } from 'react';
import { HelpCircle, RefreshCw, Target, TriangleAlert } from 'lucide-react';
import { HeaderActions } from '@/components/common/HeaderActions';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { StartFromSummary } from '@/components/health/workouts/StartFromSummary';
import { HealthOnboarding } from '@/components/health/onboarding/HealthOnboarding';
import { HealthSummaryBody, HealthSummarySkeleton } from '@/components/health/HealthSummaryBody';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { toast } from '@/components/ui/sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useDismissHealthInvite, useHealthProfile, useHealthSummary } from '@/hooks/useHealth';
import { useHealthTour } from '@/hooks/useHealthTour';
import { HEALTH_TOUR_KEY, isTourSeen } from '@/lib/tour';

/** Resumo, the home of Saúde: today, the last 7 days and the recovery of the muscles. */
export default function HealthSummaryPage() {
  const profile = useHealthProfile();
  const summary = useHealthSummary();
  const dismissInvite = useDismissHealthInvite();
  /** Null until the profile arrives, which decides once whether the first steps open by themselves. */
  const [setupOpen, setSetupOpen] = useState<boolean | null>(null);
  const tour = useHealthTour();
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
    if (!isTourSeen(HEALTH_TOUR_KEY)) tour.start();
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
      <HealthSummaryBody summary={summary.data} profile={profile.data.profile} />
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
            <Button ref={tour.helpRef} type="button" variant="ghost" size="icon" aria-label="Abrir tour guiado" disabled={!summary.data} onClick={tour.start}>
              <HelpCircle aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Como funciona</TooltipContent>
        </Tooltip>
        {summary.data && <StartFromSummary summary={summary.data} />}
      </HeaderActions>
      {body}
      {profile.data && today && (
        <HealthOnboarding
          open={setupOpen === true}
          version={profile.data.version}
          today={today}
          todayKg={latest?.weighedOn === today ? latest.weightKg : null}
          submitLabel={isTourSeen(HEALTH_TOUR_KEY) ? 'Salvar metas' : 'Salvar e ver o tour'}
          onDismiss={dismissSetup}
          onSaved={finishSetup}
        />
      )}
    </div>
  );
}
