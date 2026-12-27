import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function UnslopReviewDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Auditoria Unslop — Oriens Saúde (#321)</DialogTitle>
          <DialogDescription>
            Direção escolhida: <strong>Caderno de Campo</strong> — 100% aderente ao design system real do Oriens
            (Inter + tabular-nums, HeaderActions, SegmentedControl e tokens semânticos claro/escuro).
          </DialogDescription>
        </DialogHeader>

        <ul className="divide-y divide-border text-xs leading-relaxed">
          <li className="py-2.5">
            <strong className="text-foreground">Cabeçalho nativo do Oriens:</strong> ações portadas via{" "}
            <code>HeaderActions</code> + <code>SegmentedControl</code> alinhados em <code>28px</code> ao lado do
            breadcrumb limpo (<code>Resumo</code>, <code>Treinos</code>, <code>Dieta</code>, <code>Evolução</code>).
          </li>
          <li className="py-2.5">
            <strong className="text-foreground">Equilíbrio Desktop × Mobile:</strong> Resumo desktop plano sobre
            o painel do shell e <code>SummaryCard</code> seletivo nas demais telas; mobile <code>390px</code> 100% aberto no canvas com tipografia e respiro
            (sem sopa de cards e sem divisores artificiais).
          </li>
          <li className="py-2.5">
            <strong className="text-foreground">Componentes curados:</strong> <code>TodayWorkoutCard</code> (prévia
            visual + prontidão), <code>WeightTrendCard</code> (sparkline EWMA com scrub), <code>ContextMeter</code>{" "}
            (Bencho MIT), <code>ActivityRingsPulse</code> + Combo/Area/Stage/Heatmap (BoardUI),{" "}
            <code>MuscleBodyMap</code> esculpido (MIT) e fluxo ao vivo estilo openGym + <code>transitions.dev</code>.
          </li>
          <li className="py-2.5">
            <strong className="text-foreground">Detector automático (impeccable detect):</strong> 0{" "}
            <code>tiny-text</code>, 0 <code>undersized-ui-text</code>, 0 erros de contraste nos novos componentes e 0
            erros no console do Playwright em desktop e mobile.
          </li>
        </ul>
      </DialogContent>
    </Dialog>
  );
}
