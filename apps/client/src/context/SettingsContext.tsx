import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  ReactNode,
  useCallback,
} from "react";
import { UserPreferences, ResolvedTheme, Theme, TaskView } from "@/types/settings";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { applyTheme, DARK_DEVICE, resolveTheme } from "@/lib/theme";
import settingsService from "@/services/settingsService";
import { useAuth } from "./AuthContext";
import { toast } from "sonner";

interface SettingsContextType {
  preferences: UserPreferences | null;
  /** The theme on screen: compare with this one, never with `preferences.theme`, which may be "system". */
  resolvedTheme: ResolvedTheme;
  isLoading: boolean;
  isUpdating: boolean;
  updatePreference: (key: keyof UserPreferences, value: boolean | Theme | TaskView) => Promise<void>;
  refreshPreferences: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextType | undefined>(
  undefined
);

const STORAGE_KEY = "oriens-user-preferences";

interface SettingsProviderProps {
  children: ReactNode;
}

export function SettingsProvider({ children }: SettingsProviderProps) {
  const { userId, isAuthenticated } = useAuth();
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const deviceIsDark = useMediaQuery(DARK_DEVICE);
  const resolvedTheme = resolveTheme(preferences?.theme, deviceIsDark);

  // Before the preferences arrive, the class that index.html chose stays.
  const hasPreferences = preferences !== null;
  useLayoutEffect(() => {
    if (hasPreferences) applyTheme(resolvedTheme);
  }, [hasPreferences, resolvedTheme]);

  const loadFromLocalStorage = useCallback((): UserPreferences | null => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (error) {
      console.error("Erro ao carregar preferências do localStorage:", error);
    }
    return null;
  }, []);

  const saveToLocalStorage = useCallback((prefs: UserPreferences) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      localStorage.setItem("oriens-theme", prefs.theme);
    } catch (error) {
      console.error("Erro ao salvar preferências no localStorage:", error);
    }
  }, []);

  const refreshPreferences = useCallback(async () => {
    if (!userId || !isAuthenticated) {
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const data = await settingsService.getPreferences(userId);
      setPreferences(data);
      saveToLocalStorage(data);
    } catch (error) {
      console.error("Erro ao buscar preferências:", error);
      const cached = loadFromLocalStorage();
      if (cached) {
        setPreferences(cached);
      } else {
        const defaultPrefs: UserPreferences = {
          notifications: true,
          sound: true,
          theme: "light",
        };
        setPreferences(defaultPrefs);
      }
    } finally {
      setIsLoading(false);
    }
  }, [userId, isAuthenticated, saveToLocalStorage, loadFromLocalStorage]);

  const updatePreference = useCallback(
    async (key: keyof UserPreferences, value: boolean | Theme | TaskView) => {
      if (!userId || !preferences) {
        toast.error("Usuário não autenticado");
        return;
      }

      const previousPreferences = { ...preferences };

      try {
        setIsUpdating(true);

        const updatedPreferences = { ...preferences, [key]: value };
        setPreferences(updatedPreferences);
        saveToLocalStorage(updatedPreferences);

        const result = await settingsService.updatePreference(
          userId,
          key,
          value
        );

        setPreferences(result);
        saveToLocalStorage(result);
      } catch (error) {
        console.error("Erro ao atualizar preferência:", error);

        setPreferences(previousPreferences);
        saveToLocalStorage(previousPreferences);

        toast.error("Erro ao atualizar preferência");
        throw error;
      } finally {
        setIsUpdating(false);
      }
    },
    [userId, preferences, saveToLocalStorage]
  );

  useEffect(() => {
    if (isAuthenticated && userId) {
      const cached = loadFromLocalStorage();
      if (cached) {
        setPreferences(cached);
      }
      refreshPreferences();
    } else {
      setPreferences(null);
      setIsLoading(false);
    }
  }, [userId, isAuthenticated, refreshPreferences, loadFromLocalStorage]);

  const value: SettingsContextType = {
    preferences,
    resolvedTheme,
    isLoading,
    isUpdating,
    updatePreference,
    refreshPreferences,
  };

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error("useSettings deve ser usado dentro de um SettingsProvider");
  }
  return context;
}
