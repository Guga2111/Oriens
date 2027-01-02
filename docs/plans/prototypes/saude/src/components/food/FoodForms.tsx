import type { FormEvent, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TabsContent } from "@/components/ui/tabs";
import type { FoodCatalogItem, MealEntry } from "../../data/healthFixtures";
import { NutritionFields, type NutritionValues } from "../NutritionFields";
import { ModalActions, useViewportModal } from "../ResponsiveModal";
import { fieldCls, fieldLabelCls, macrosFrom } from "./shared";

const QUICK_KCAL_PRESETS = [300, 500, 700, 900] as const;

export interface QuickDraft {
  name: string;
  values: NutritionValues;
}
export interface FoodDraft extends QuickDraft {
  qty: string;
}

function FormTab({ value, submitLabel, onSubmit, onCancel, children }: { value: string; submitLabel: string; onSubmit: () => void; onCancel: () => void; children: ReactNode }) {
  return (
    <TabsContent value={value} className="mt-0 flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden">
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">{children}</div>
        <ModalActions onCancel={onCancel}>
          <Button type="submit" size="sm">
            {submitLabel}
          </Button>
        </ModalActions>
      </form>
    </TabsContent>
  );
}

/** Só as calorias, para não perder o registro quando não dá para procurar */
export function QuickTab({ draft, slotLabel, onDraft, onAdd, onCancel }: { draft: QuickDraft; slotLabel: string; onDraft: (draft: QuickDraft) => void; onAdd: (entry: MealEntry) => void; onCancel: () => void }) {
  const { isMobile } = useViewportModal();
  return (
    <FormTab
      value="quick"
      submitLabel={`Salvar em ${slotLabel}`}
      onCancel={onCancel}
      onSubmit={() =>
        onAdd({ id: crypto.randomUUID(), name: draft.name.trim() || "Lançamento rápido", qty: "lançamento rápido", src: "QUICK", ...macrosFrom(draft.values) })
      }
    >
      <NutritionFields values={draft.values} onChange={(values) => onDraft({ ...draft, values })} kcalHint="Pode ser uma estimativa" presets={QUICK_KCAL_PRESETS} />
      <Label className={fieldLabelCls}>
        <span>
          Descrição <span className="font-normal text-muted-foreground">(opcional)</span>
        </span>
        <Input value={draft.name} onChange={(e) => onDraft({ ...draft, name: e.target.value })} placeholder="Ex.: Almoço fora de casa" className={fieldCls(isMobile)} />
      </Label>
    </FormTab>
  );
}

/** Cadastra um alimento da pessoa e já lança uma porção */
export function CreateFoodTab({ draft, onDraft, onCreate, onCancel }: { draft: FoodDraft; onDraft: (draft: FoodDraft) => void; onCreate: (item: FoodCatalogItem, entry: MealEntry) => void; onCancel: () => void }) {
  const { isMobile } = useViewportModal();
  return (
    <FormTab
      value="custom"
      submitLabel="Cadastrar e adicionar"
      onCancel={onCancel}
      onSubmit={() => {
        const name = draft.name.trim();
        if (!name) return;
        const portion = draft.qty.trim() || "1 porção";
        const base = { id: crypto.randomUUID(), name, ...macrosFrom(draft.values) };
        onCreate({ ...base, source: "MEUS", fav: true, recent: true, unitLabel: portion, mult: 1 }, { ...base, qty: portion, src: "MEUS" });
      }}
    >
      <Label className={fieldLabelCls}>
        Nome do alimento
        <Input value={draft.name} onChange={(e) => onDraft({ ...draft, name: e.target.value })} placeholder="Ex.: Panqueca de banana" className={fieldCls(isMobile)} required />
      </Label>
      <Label className={fieldLabelCls}>
        Porção caseira
        <Input value={draft.qty} onChange={(e) => onDraft({ ...draft, qty: e.target.value })} placeholder="Ex.: 1 unidade (120 g)" className={fieldCls(isMobile)} required />
      </Label>
      <NutritionFields values={draft.values} onChange={(values) => onDraft({ ...draft, values })} kcalHint="Por porção" />
      <p className="text-xs text-muted-foreground">Fica salvo em “Meus alimentos”, só para você.</p>
    </FormTab>
  );
}
