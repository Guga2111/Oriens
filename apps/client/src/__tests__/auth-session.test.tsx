import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { AxiosError, AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { toast } from 'sonner';
import api from '@/services/api';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { readCsrfToken } from '@/features/auth/csrf';
import { currentSessionGeneration } from '@/features/auth/session';
import SignLoginPage from '@/pages/SignLoginPage';

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const user = { id: 7, name: 'Conta de teste', email: 'fixture@example.invalid', profileImageUrl: null, phoneNumber: null,
  userPreferences: null, createdAt: '2026-11-01T12:00:00Z', role: 'USER' as const };
type Reply = { status: number; data?: unknown; headers?: Record<string, string> };
type Route = (config: InternalAxiosRequestConfig) => Reply;
const sent: InternalAxiosRequestConfig[] = [];
const claims = btoa(JSON.stringify({ sub: user.email, userId: 7, username: user.name, role: 'USER', exp: 4102444800 }));
/** Token an older version kept in localStorage; the cookie session never reads or sends it. */
const legacyJwt = `eyJhbGciOiJub25lIn0.${claims.replace(/=+$/, '')}.legado`;
const originalAdapter = api.defaults.adapter;
const originalLocation = window.location;

/** Answers each request from the table, like the API with the session flag on. */
function serve(routes: Record<string, Route>) {
  api.defaults.adapter = async (config) => {
    sent.push(config);
    const route = routes[`${config.method?.toUpperCase()} ${config.url}`];
    const reply: Reply = route ? route(config) : { status: 404 };
    // Status 0 stands for a network failure: no response at all.
    if (reply.status === 0) throw new AxiosError('Network Error', 'ERR_NETWORK', config);
    const headers = new AxiosHeaders(reply.headers);
    const response = { status: reply.status, data: reply.data, headers, statusText: '', config } as AxiosResponse;
    if (reply.status >= 400) throw new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, response);
    return response;
  };
}

function setCookie(value: string) {
  document.cookie = value;
}

function Probe() {
  const { isAuthenticated, isLoading, userEmail, logout, sessionGeneration } = useAuth();
  if (isLoading) return <p>carregando</p>;
  return (
    <div>
      <p>{isAuthenticated ? `conectado ${userEmail}` : 'desconectado'}</p>
      <p data-testid="generation">{sessionGeneration}</p>
      <button onClick={() => void logout()}>Sair</button>
      <button onClick={() => void api.get('/user/7').catch(() => undefined)}>Carregar</button>
    </div>
  );
}

const renderAuth = (ui = <Probe />) => render(<MemoryRouter><AuthProvider>{ui}</AuthProvider></MemoryRouter>);

beforeEach(() => {
  sent.length = 0;
  Object.defineProperty(window, 'location', { configurable: true, value: { ...originalLocation, href: 'http://localhost/tasks' } });
});

afterEach(() => {
  api.defaults.adapter = originalAdapter;
  Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
  for (const name of ['__Host-XSRF-TOKEN', 'XSRF-TOKEN']) setCookie(`${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT`);
});

describe('CSRF', () => {
  it('lê o cookie __Host- de produção antes do cookie de desenvolvimento e decodifica o valor', () => {
    expect(readCsrfToken('a=1; XSRF-TOKEN=dev; __Host-XSRF-TOKEN=prod%3D')).toBe('prod=');
    expect(readCsrfToken('XSRF-TOKEN=dev')).toBe('dev');
    expect(readCsrfToken('OTHER-XSRF-TOKEN=x')).toBeNull();
  });

  it('envia cookies e o cabeçalho X-XSRF-TOKEN só em mutações, sem Authorization', async () => {
    serve({ 'GET /a': () => ({ status: 200 }), 'POST /b': () => ({ status: 200 }) });
    setCookie('XSRF-TOKEN=token-csrf');
    window.localStorage.setItem('authToken', 'jwt-antigo');
    await api.get('/a');
    await api.post('/b', {});
    const [read, write] = sent;
    expect(read.withCredentials).toBe(true);
    expect(read.headers.get('X-XSRF-TOKEN')).toBeUndefined();
    expect(write.headers.get('X-XSRF-TOKEN')).toBe('token-csrf');
    expect(write.headers.get('Authorization')).toBeUndefined();
  });
});

describe('AuthProvider', () => {
  it('pede o CSRF sem Authorization, apaga o token residual e restaura o usuário por /auth/me', async () => {
    serve({ 'GET /auth/csrf': () => ({ status: 200, data: { registrationEnabled: false } }), 'GET /auth/me': () => ({ status: 200, data: user }) });
    window.localStorage.setItem('authToken', legacyJwt);
    renderAuth();
    expect(await screen.findByText('conectado fixture@example.invalid')).toBeInTheDocument();
    expect(sent.map((config) => config.url)).toEqual(['/auth/csrf', '/auth/me']);
    expect(sent.every((config) => config.headers.get('Authorization') === undefined)).toBe(true);
    expect(Object.keys(window.localStorage)).toEqual([]);
  });

  it('entra só pela sessão, sem o /authenticate antigo, mesmo quando /auth/csrf falhou antes', async () => {
    serve({
      'GET /auth/csrf': () => ({ status: 404 }),
      'POST /auth/login': () => ({ status: 401 }),
    });
    window.localStorage.setItem('authToken', legacyJwt);
    renderAuth(<SignLoginPage />);
    await userEvent.type(await screen.findByLabelText('E-mail'), 'fixture@example.invalid');
    await userEvent.type(screen.getByLabelText('Senha'), 'certa');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível entrar agora');
    expect(sent.map((config) => config.url)).toEqual(['/auth/csrf', '/auth/csrf']);
    expect(sent.every((config) => config.headers.get('Authorization') === undefined)).toBe(true);
    expect(window.localStorage.getItem('authToken')).toBeNull();
  });

  it.each([500, 503, 'rede'] as const)('falha fechado quando /auth/csrf recebe %s, sem enviar o token antigo', async (failure) => {
    serve({ 'GET /auth/csrf': () => (failure === 'rede' ? { status: 0 } : { status: failure }) });
    window.localStorage.setItem('authToken', legacyJwt);
    renderAuth();
    expect(await screen.findByText('desconectado')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Carregar' }));
    expect(sent.map((config) => config.url)).toEqual(['/auth/csrf', '/user/7']);
    expect(sent.every((config) => config.headers.get('Authorization') === undefined)).toBe(true);
  });

  it('esconde o cadastro quando a API fecha o registro e entra pelo cookie de sessão', async () => {
    serve({
      'GET /auth/csrf': () => ({ status: 200, data: { registrationEnabled: false } }),
      'GET /auth/me': () => ({ status: 401 }),
      'POST /auth/login': (config) => JSON.parse(config.data).password === 'certa' ? { status: 200, data: user } : { status: 401 },
    });
    renderAuth(<SignLoginPage />);
    const email = await screen.findByLabelText('E-mail');
    expect(screen.queryByRole('tab', { name: 'Registrar' })).not.toBeInTheDocument();
    expect(screen.getByText('Faça login para começar')).toBeInTheDocument();

    await userEvent.type(email, 'fixture@example.invalid');
    await userEvent.type(screen.getByLabelText('Senha'), 'errada');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha inválidos');

    const generation = currentSessionGeneration();
    await userEvent.clear(screen.getByLabelText('Senha'));
    await userEvent.type(screen.getByLabelText('Senha'), 'certa');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(currentSessionGeneration()).toBe(generation + 1));
    expect(Object.keys(window.localStorage)).toEqual([]);
  });

  it('mostra o cadastro quando a API aceita novas contas', async () => {
    serve({ 'GET /auth/csrf': () => ({ status: 200, data: { registrationEnabled: true } }), 'GET /auth/me': () => ({ status: 401 }) });
    renderAuth(<SignLoginPage />);
    expect(await screen.findByRole('tab', { name: 'Registrar' })).toBeInTheDocument();
  });

  it.each([
    ['a mensagem do campo recusado', { status: 400, data: { code: 'INVALID_REQUEST', detail: 'Informe um e-mail válido, como nome@exemplo.com.' } },
      'Informe um e-mail válido, como nome@exemplo.com.'],
    ['o aviso geral nas outras falhas', { status: 500, data: { code: 'INTERNAL_ERROR', detail: 'Não foi possível concluir a operação.' } },
      'Não foi possível criar a conta. O e-mail já pode estar em uso.'],
  ])('mostra no cadastro %s', async (_, reply, message) => {
    serve({
      'GET /auth/csrf': () => ({ status: 200, data: { registrationEnabled: true } }),
      'GET /auth/me': () => ({ status: 401 }),
      'POST /user/register': () => reply,
    });
    renderAuth(<SignLoginPage />);
    await userEvent.click(await screen.findByRole('tab', { name: 'Registrar' }));
    await userEvent.type(screen.getByLabelText('Nome completo'), 'Conta de teste');
    await userEvent.type(screen.getByLabelText('E-mail'), 'a..b@example.invalid');
    await userEvent.type(screen.getByLabelText('Senha'), 'synthetic');
    await userEvent.type(screen.getByLabelText('Confirmar senha'), 'synthetic');
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('avisa o limite de tentativas quando a API responde 429', async () => {
    serve({
      'GET /auth/csrf': () => ({ status: 200, data: { registrationEnabled: false } }),
      'GET /auth/me': () => ({ status: 401 }),
      'POST /auth/login': () => ({ status: 429 }),
    });
    renderAuth(<SignLoginPage />);
    await userEvent.type(await screen.findByLabelText('E-mail'), 'fixture@example.invalid');
    await userEvent.type(screen.getByLabelText('Senha'), 'qualquer');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Muitas tentativas');
  });

  it('desconecta a aba quando outra rota responde 401 e troca a geração da sessão', async () => {
    serve({
      'GET /auth/csrf': () => ({ status: 200, data: { registrationEnabled: false } }),
      'GET /auth/me': () => ({ status: 200, data: user }),
      'GET /user/7': () => ({ status: 401 }),
    });
    renderAuth();
    await screen.findByText('conectado fixture@example.invalid');
    const before = Number(screen.getByTestId('generation').textContent);
    await userEvent.click(screen.getByRole('button', { name: 'Carregar' }));
    expect(await screen.findByText('desconectado')).toBeInTheDocument();
    expect(Number(screen.getByTestId('generation').textContent)).toBeGreaterThan(before);
  });

  it('mantém a sessão e avisa quando o servidor não confirma a saída', async () => {
    serve({
      'GET /auth/csrf': () => ({ status: 200, data: { registrationEnabled: false } }),
      'GET /auth/me': () => ({ status: 200, data: user }),
      'POST /auth/logout': () => ({ status: 503 }),
    });
    renderAuth();
    await userEvent.click(await screen.findByRole('button', { name: 'Sair' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Não foi possível sair agora. Tente de novo.'));
    expect(screen.getByText('conectado fixture@example.invalid')).toBeInTheDocument();
    expect(window.location.href).toBe('http://localhost/tasks');
  });

  it('encerra a sessão no servidor com CSRF antes de voltar para /auth', async () => {
    serve({
      'GET /auth/csrf': () => ({ status: 200, data: { registrationEnabled: false } }),
      'GET /auth/me': () => ({ status: 200, data: user }),
      'POST /auth/logout': () => ({ status: 204 }),
    });
    setCookie('XSRF-TOKEN=token-csrf');
    renderAuth();
    await userEvent.click(await screen.findByRole('button', { name: 'Sair' }));
    await waitFor(() => expect(window.location.href).toBe('/auth'));
    const logout = sent.find((config) => config.url === '/auth/logout');
    expect(logout?.headers.get('X-XSRF-TOKEN')).toBe('token-csrf');
    expect(screen.getByText('desconectado')).toBeInTheDocument();
  });
});
