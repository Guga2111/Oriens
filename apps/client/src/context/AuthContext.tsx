import { createContext, useState, useEffect, useContext, useCallback, ReactNode } from 'react';
import { toast } from 'sonner';
import { clearUndoHistory } from '@/components/ui/sonner';
import { clearDietWriter } from '@/lib/diet-writer';
import { clearLiveSessions } from '@/lib/live-session';
import { queryClient } from '@/lib/query-client';
import { applyTheme } from '@/lib/theme';
import { authService, currentUser, loadCsrf, watchSessionExpiry, type AuthUser } from '@/features/auth/authService';
import { nextSessionGeneration } from '@/features/auth/session';

interface AuthContextType {
  isAuthenticated: boolean;
  userEmail: string | null;
  username: string | null;
  userId: number | null;
  profileImageUrl: string | null;
  /** Telefone do WhatsApp (BE1 ainda não expõe a edição). */
  phoneNumber: string | null;
  role: string | null;
  isLoading: boolean;
  /** Cadastro público aberto na API (D17: fechado em produção). */
  registrationEnabled: boolean;
  /** Muda a cada entrada ou saída nesta aba (ver `features/auth/session.ts`). */
  sessionGeneration: number;
  login: (email: string, password: string) => Promise<void>;
  /** Encerra a sessão no servidor; se falhar, avisa e mantém o usuário conectado. */
  logout: () => Promise<void>;
  /** Limpa esta aba depois que o servidor já encerrou a sessão (exclusão de conta). */
  leave: () => void;
  updateProfileImage: (newUrl: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [registrationEnabled, setRegistrationEnabled] = useState(false);
  const [sessionGeneration, setSessionGeneration] = useState(0);
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);

  const enter = useCallback((next: AuthUser | null) => {
    queryClient.clear();
    clearUndoHistory();
    clearLiveSessions();
    clearDietWriter();
    setUser(next);
    setProfileImageUrl(next?.profileImageUrl ?? null);
    setSessionGeneration(nextSessionGeneration());
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        // Sets the CSRF cookie before the first mutation, the login included.
        const { registrationEnabled } = await loadCsrf();
        const signedIn = await currentUser();
        if (!active) return;
        setRegistrationEnabled(registrationEnabled);
        if (signedIn) enter(signedIn);
      } catch {
        // Fail closed: with the API out of reach no one is signed in, and the login asks for the CSRF cookie again.
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, [enter]);

  // A 401 means the server already ended this session: forget the user, and the route guard sends to /auth.
  useEffect(() => watchSessionExpiry(() => enter(null)), [enter]);

  const login = useCallback(async (email: string, password: string) => {
    enter(await authService.login(email, password));
  }, [enter]);

  const leave = useCallback(() => {
    enter(null);
    localStorage.removeItem('oriens-user-preferences');
    localStorage.setItem('oriens-theme', 'light');
    applyTheme('light');
    window.location.href = '/auth';
  }, [enter]);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // The session cookie is HttpOnly: only the server ends it, so the user stays signed in.
      toast.error('Não foi possível sair agora. Tente de novo.');
      return;
    }
    leave();
  }, [leave]);

  const value: AuthContextType = {
    isAuthenticated: user !== null,
    userEmail: user?.email ?? null,
    username: user?.name ?? null,
    userId: user?.id ?? null,
    profileImageUrl,
    phoneNumber: user?.phoneNumber ?? null,
    role: user?.role ?? null,
    isLoading,
    registrationEnabled,
    sessionGeneration,
    login,
    logout,
    leave,
    updateProfileImage: setProfileImageUrl,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return context;
}
