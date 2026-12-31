import { Droplet, Plus } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { NO_RECORD, formatLiters } from '@/lib/health';
import type { WaterAmount } from '@/hooks/useHealth';
import type { PulseDay } from '@/types/health';

/** What went wrong with an amount, and the button that sends the same one again. */
export function WaterErrors({ amounts }: { amounts: WaterAmount[] }) {
  return amounts.map(amount => amount.error && (
    <Alert key={amount.amountMl} role="alert">
      <AlertDescription className="flex flex-wrap items-center gap-2">
        <span>{amount.error}</span>
        <Button type="button" variant="outline" size="sm" disabled={amount.pending} onClick={amount.retry}>
          Tentar de novo {amount.amountMl} ml
        </Button>
      </AlertDescription>
    </Alert>
  ));
}

/** The water of today and one button for each usual amount. */
export function WaterCard({ day, amounts }: { day: PulseDay; amounts: WaterAmount[] }) {
  const goal = day.goal?.waterMl;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold tracking-tight">
            <Droplet aria-hidden className="size-4 text-chart-4" />Água
          </h2>
          <p role="status" className="mt-1 text-xs tabular-nums text-muted-foreground">
            <strong className="text-sm font-semibold text-foreground">{day.waterMl === null ? NO_RECORD : formatLiters(day.waterMl)}</strong>
            {goal && ` · meta de ${formatLiters(goal)}`}
          </p>
        </div>
        <div className="flex gap-2">
          {amounts.map(amount => (
            <Button key={amount.amountMl} type="button" variant="outline" size="sm" disabled={amount.pending}
              aria-label={`Adicionar ${amount.amountMl} ml de água`} onClick={event => amount.add(event.timeStamp)}>
              <Plus aria-hidden />{amount.amountMl} ml
            </Button>
          ))}
        </div>
      </div>
      {day.progress.waterPercent !== null && (
        <Progress value={Math.min(100, day.progress.waterPercent)} aria-label={`Água: ${day.progress.waterPercent}% da meta`}
          className="h-2 bg-muted [&>*]:bg-chart-4" />
      )}
    </div>
  );
}
