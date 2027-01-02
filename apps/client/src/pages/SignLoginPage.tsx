import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Loader2, Eye, EyeOff } from "lucide-react";
import { OriensLogo } from "@/components/common/OriensLogo";
import { Link, useLocation, useNavigate } from "react-router";
import { apiError } from '@/lib/api-error';
import { mcpResume } from '@/lib/mcp';
import { useAuth } from "@/context/AuthContext";
import { authService, loginErrorMessage } from "@/features/auth/authService";
import { Checkbox } from "@/components/ui/checkbox";

const SignLoginPage = () => {
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState('');
  
  const [isLoginPasswordVisible, setLoginPasswordVisible] = useState(false);

  const [isLoading, setIsLoading] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { login, registrationEnabled } = useAuth();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setLoginError('');

    try {
      await login(loginEmail, loginPassword);
      navigate(mcpResume(location.search));
    } catch (error) {
      setLoginError(loginErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-page py-4 bg-background">
      <div className="w-full max-w-md">
        {/* Logo e Título */}
        <div className="flex flex-col items-center mb-8">
          <div className="flex flex-col items-center gap-3">
            <OriensLogo className="h-12 w-12" title="Oriens" />
            <h1 className="text-3xl font-bold tracking-tight text-primary">
              Entrar no Oriens
            </h1>
          </div>
          <p className="mt-3 text-muted-foreground text-center">
            Organize seu dia com eficiência
          </p>
        </div>

        {/* Auth Card */}
        <Card className="border-border/50">
          <CardHeader className="flex flex-col gap-1 pb-4">
            <CardTitle className="text-2xl text-center">Bem-vindo</CardTitle>
            <CardDescription className="text-center">
              {registrationEnabled ? "Faça login ou crie sua conta para começar" : "Faça login para começar"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="login" className="w-full">
              {registrationEnabled && (
                <TabsList className="grid w-full grid-cols-2 mb-6">
                  <TabsTrigger value="login">Login</TabsTrigger>
                  <TabsTrigger value="register">Registrar</TabsTrigger>
                </TabsList>
              )}

              {/* Login Tab */}
              <TabsContent value="login">
                <form onSubmit={handleLogin} className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="login-email">E-mail</Label>
                    <Input
                      id="login-email"
                      type="email"
                      placeholder="seu@email.com"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      required
                      aria-invalid={Boolean(loginError)}
                      aria-describedby={loginError ? "login-error" : undefined}
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="login-password">Senha</Label>
                    <div className="relative">
                    <Input
                      id="login-password"
                      type={isLoginPasswordVisible ? "text" : "password"}
                      placeholder="••••••••"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      required
                      className="pr-10"
                      aria-invalid={Boolean(loginError)}
                      aria-describedby={loginError ? "login-error" : undefined}
                    />
                    <Button
                      type="button" 
                      variant="ghost"
                      size="icon"
                      className="absolute top-1/2 right-2 -translate-y-1/2 h-7 w-7"
                      aria-label={isLoginPasswordVisible ? "Ocultar senha" : "Mostrar senha"}
                      onClick={() => setLoginPasswordVisible(!isLoginPasswordVisible)}
                    >
                      {isLoginPasswordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                    </div>
                  </div>
                  {loginError && (
                    <p
                      id="login-error"
                      role="alert"
                      className="text-sm text-destructive"
                    >
                      {loginError}
                    </p>
                  )}

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={isLoading}
                  >
                   {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Entrar"}
                  </Button>
                </form>
              </TabsContent>

              {registrationEnabled && (
                <TabsContent value="register">
                  <RegisterForm />
                </TabsContent>
              )}
            </Tabs>
          </CardContent>
        </Card>
        <footer className="text-center text-sm text-muted-foreground mt-8">
          Organize seu dia • Alcance suas metas • Encontre seu fluxo
        </footer>
      </div>
    </div>
  );
};

/** Cadastro público: só aparece quando a API aceita novas contas (D17). */
function RegisterForm() {
  const [registerName, setRegisterName] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [registerError, setRegisterError] = useState('');
  const [isRegisterPasswordVisible, setRegisterPasswordVisible] = useState(false);
  const [isConfirmPasswordVisible, setConfirmPasswordVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegisterError('');

    if (registerPassword !== registerConfirmPassword) {
      setRegisterError("As senhas não coincidem.");
      return;
    }

    setIsLoading(true);

    try {
      await authService.register(registerName, registerEmail, registerPassword);
    } catch (error) {
      const { code, message } = apiError(error);
      setRegisterError(code === 'INVALID_REQUEST' && message
        ? message
        : "Não foi possível criar a conta. O e-mail já pode estar em uso.");
      setIsLoading(false);
      return;
    }

    try {
      await login(registerEmail, registerPassword);
      navigate(mcpResume(location.search));
    } catch (error) {
      setRegisterError(`Conta criada. ${loginErrorMessage(error)}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleRegister} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="register-name">Nome completo</Label>
        <Input
          id="register-name"
          aria-invalid={Boolean(registerError)}
          aria-describedby={registerError ? "register-error" : undefined}
          type="text"
          placeholder="Seu nome"
          value={registerName}
          onChange={(e) => setRegisterName(e.target.value)}
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="register-email">E-mail</Label>
        <Input
          id="register-email"
          aria-invalid={Boolean(registerError)}
          aria-describedby={registerError ? "register-error" : undefined}
          type="email"
          placeholder="seu@email.com"
          value={registerEmail}
          onChange={(e) => setRegisterEmail(e.target.value)}
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="register-password">Senha</Label>
        <div className="relative">
          <Input
          id="register-password"
          aria-invalid={Boolean(registerError)}
          aria-describedby={registerError ? "register-error" : undefined}
          type={isRegisterPasswordVisible ? "text" : "password"}
          placeholder="••••••••"
          value={registerPassword}
          onChange={(e) => setRegisterPassword(e.target.value)}
          required
          className="pr-10"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute top-1/2 right-2 -translate-y-1/2 h-7 w-7"
          aria-label={isRegisterPasswordVisible ? "Ocultar senha" : "Mostrar senha"}
          onClick={() => setRegisterPasswordVisible(!isRegisterPasswordVisible)}
        >
          {isRegisterPasswordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </Button>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="register-confirm-password">Confirmar senha</Label>
        <div className="relative">
          <Input
          id="register-confirm-password"
          aria-invalid={Boolean(registerError)}
          aria-describedby={registerError ? "register-error" : undefined}
          type={isConfirmPasswordVisible ? "text" : "password"}
          placeholder="••••••••"
          value={registerConfirmPassword}
          onChange={(e) => setRegisterConfirmPassword(e.target.value)}
          required
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute top-1/2 right-2 -translate-y-1/2 h-7 w-7"
          aria-label={isConfirmPasswordVisible ? "Ocultar confirmação da senha" : "Mostrar confirmação da senha"}
          onClick={() => setConfirmPasswordVisible(!isConfirmPasswordVisible)}
        >
          {isConfirmPasswordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </Button>
        </div>
      </div>
      <div className="flex items-center space-x-2">
        <Checkbox 
          id="terms" 
          checked={termsAccepted}
          onCheckedChange={(checked) => setTermsAccepted(checked as boolean)}
        />
        <Label htmlFor="terms" className="text-xs text-muted-foreground">
          Eu li e concordo com os{" "}
          <Link to="/terms" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">
            Termos de Serviço
          </Link>
          .
        </Label>
      </div>

      {registerError && (
        <p
          id="register-error"
          role="alert"
          className="text-sm text-destructive"
        >
          {registerError}
        </p>
      )}

      <Button
        type="submit"
        className="w-full"
        disabled={isLoading || !termsAccepted}
      >
        {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Criar conta"}
      </Button>
    </form>
  );
}

export default SignLoginPage;
