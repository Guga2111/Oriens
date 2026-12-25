import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useSettings } from "@/context/SettingsContext";
import { useSound } from "@/hooks/useSound";
import { toast } from "sonner";
import { SettingsSection, SettingRow } from "./SettingsSection";
import { DEFAULT_TASK_VIEW, TASK_VIEWS } from "@/lib/task-view";
import { THEMES } from "@/lib/theme";
import type { TaskView } from "@/types/settings";

/**
 * Aparência (SPEC §11.8): o tema é um `ToggleGroup` Claro/Escuro/Sistema, com
 * todas as opções visíveis e rótulo em texto.
 */
export function AppearanceSection() {
  const { preferences, isUpdating, updatePreference } = useSettings();
  const playSwitchSound = useSound("/concluding-sound.wav");

  if (!preferences) {
    return null;
  }

  const handleThemeChange = async (value: string) => {
    const next = THEMES.find(theme => theme.value === value);
    if (!next || next.value === preferences.theme) return;
    try {
      await updatePreference("theme", next.value);
      if (preferences.sound) playSwitchSound();
      toast.success(
        next.value === "system"
          ? "O tema agora segue o aparelho"
          : `Tema alterado para ${next.label.toLowerCase()}`
      );
    } catch (error) {
      // erro já exibido como toast pelo SettingsContext
    }
  };

  const taskView = preferences.taskView ?? DEFAULT_TASK_VIEW;
  const handleTaskViewChange = async (value: string) => {
    const next = TASK_VIEWS.find(view => view.value === value);
    if (!next || next.value === taskView) return;
    try {
      await updatePreference("taskView", next.value as TaskView);
      toast.success(`Tarefas abrem em ${next.label.toLowerCase()}`);
    } catch (error) {
      // erro já exibido como toast pelo SettingsContext
    }
  };

  return (
    <SettingsSection
      title="Aparência"
      description="Escolha o tema e como as tarefas abrem no Oriens."
    >
      <SettingRow
        label="Tema"
        description="Claro, escuro ou o mesmo do aparelho, com transição imediata."
      >
        <ToggleGroup
          type="single"
          value={preferences.theme}
          onValueChange={handleThemeChange}
          disabled={isUpdating}
          aria-label="Tema"
        >
          {THEMES.map(theme => (
            <ToggleGroupItem key={theme.value} value={theme.value} aria-label={theme.label}>
              {theme.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </SettingRow>
      <SettingRow
        label="Abrir tarefas em"
        description="Painel ao lado da lista, modal ou tela cheia. Também dá para trocar no próprio painel da tarefa."
      >
        <ToggleGroup
          type="single"
          value={taskView}
          onValueChange={handleTaskViewChange}
          disabled={isUpdating}
          aria-label="Abrir tarefas em"
        >
          {TASK_VIEWS.map(view => (
            <ToggleGroupItem key={view.value} value={view.value} aria-label={view.label}>
              <view.icon aria-hidden />
              {view.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </SettingRow>
    </SettingsSection>
  );
}
