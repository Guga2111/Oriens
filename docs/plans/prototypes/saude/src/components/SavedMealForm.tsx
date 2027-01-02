import { useRef, useState, type FormEvent } from "react";
import { Camera, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { FoodItemsEditor } from "./FoodItemsEditor";
import { MealPhoto } from "./MealPhoto";
import { ModalActions, useViewportModal } from "./ResponsiveModal";
import { fmtInt, type FoodCatalogItem } from "../data/healthFixtures";
import { sumEntries } from "../data/mealPlans";
import { PHOTO_ACCEPT, preparePhoto } from "../data/photo";
import type { SavedMeal } from "../data/savedMeals";

interface SavedMealFormProps {
  initial: SavedMeal;
  foodCatalog: FoodCatalogItem[];
  onCancel: () => void;
  onSubmit: (meal: SavedMeal) => void;
  onDelete?: () => void;
}

export function SavedMealForm({ initial, foodCatalog, onCancel, onSubmit, onDelete }: SavedMealFormProps) {
  const { isMobile } = useViewportModal();
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<"photo" | "items" | null>(null);
  const [loadingPhoto, setLoadingPhoto] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const total = sumEntries(draft.items);

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    setError(null);
    setLoadingPhoto(true);
    try {
      const photo = await preparePhoto(file);
      setDraft((prev) => ({ ...prev, photo }));
    } catch {
      setError("photo");
    } finally {
      setLoadingPhoto(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.items.length) {
      setError("items");
      return;
    }
    onSubmit({ ...draft, name: draft.name.trim() });
  };

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
        <div className="flex items-center gap-4">
          <MealPhoto src={draft.photo} className="size-24" />
          <div className="flex min-w-0 flex-col items-start gap-1">
            <Input
              ref={fileInput}
              type="file"
              accept={PHOTO_ACCEPT}
              aria-label="Foto da refeição"
              tabIndex={-1}
              className="sr-only"
              onChange={(e) => {
                void pickPhoto(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loadingPhoto}
              onClick={() => fileInput.current?.click()}
              className={cn(isMobile && "h-10")}
            >
              <Camera aria-hidden /> {draft.photo ? "Trocar foto" : "Adicionar foto"}
            </Button>
            {draft.photo && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setDraft({ ...draft, photo: undefined })}
                className={cn("text-muted-foreground", isMobile && "h-10")}
              >
                Remover foto
              </Button>
            )}
          </div>
        </div>
        {error === "photo" && (
          <p role="alert" className="mt-2 text-xs text-now">
            Não foi possível abrir essa foto. Use JPG, PNG ou WebP.
          </p>
        )}

        <Label className="mt-5 flex flex-col gap-2 text-sm font-medium">
          Nome da refeição
          <Input
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            placeholder="Ex.: Marmita de frango"
            className={cn("font-normal", isMobile && "h-10")}
            pattern=".*\S.*"
            required
          />
        </Label>

        <section aria-label="Alimentos da refeição" className="mt-5 border-t border-border pt-3">
          <FoodItemsEditor
            title="Alimentos"
            target="Refeição"
            items={draft.items}
            foodCatalog={foodCatalog}
            onChange={(items) => {
              setError(null);
              setDraft({ ...draft, items });
            }}
          />
          {error === "items" ? (
            <p role="alert" className="mt-2 text-xs text-now">
              Adicione pelo menos um alimento.
            </p>
          ) : (
            draft.items.length > 0 && (
              <p className="mt-3 border-t border-border/60 pt-3 text-xs tabular-nums text-muted-foreground">
                <strong className="text-sm font-semibold text-foreground">{fmtInt(total.kcal)} kcal</strong> · Proteína{" "}
                {Math.round(total.p)} g · Carbo {Math.round(total.c)} g · Gordura {Math.round(total.g)} g
              </p>
            )
          )}
        </section>
      </div>
      <ModalActions
        onCancel={onCancel}
        secondary={
          onDelete && (
            <Button type="button" variant="ghost" size="sm" onClick={onDelete}>
              <Trash2 aria-hidden /> Excluir
            </Button>
          )
        }
      >
        <Button type="submit" size="sm" disabled={loadingPhoto}>
          Salvar refeição
        </Button>
      </ModalActions>
    </form>
  );
}
