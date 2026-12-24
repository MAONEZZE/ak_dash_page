/**
 * Sessão do BFF guardada no localStorage. Ela fica ali porque a TV fica dias
 * ligada sem ninguém por perto: a sessão precisa sobreviver a recarregamentos
 * e a horas sem interação, e o localStorage é o que sobrevive a isso.
 */

export interface Sessao {
  access_token: string;
  refresh_token: string;
  email: string;
}

const CHAVE = "ak_dash_sessao";
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";

const MENSAGEM_CREDENCIAIS = "Email ou senha inválidos.";
const MENSAGEM_FALHA = "Não foi possível entrar. Tente novamente.";

export const EVENTO_SESSAO_ENCERRADA = "ak_dash:sessao-encerrada";

let emAndamento: Promise<string | null> | null = null;

export function lerSessao(): Sessao | null {
  const bruto = localStorage.getItem(CHAVE);
  if (bruto === null) return null;
  try {
    return JSON.parse(bruto) as Sessao;
  } catch {
    return null;
  }
}

function guardarSessao(sessao: Sessao): void {
  localStorage.setItem(CHAVE, JSON.stringify(sessao));
}

export async function entrarComSenha(email: string, senha: string): Promise<{ erro: string | null }> {
  let resposta: Response;
  try {
    resposta = await fetch(`${BASE_URL}/auth/entrar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, senha }),
    });
  } catch {
    return { erro: MENSAGEM_FALHA };
  }

  if (resposta.status === 401) return { erro: MENSAGEM_CREDENCIAIS };
  if (!resposta.ok) return { erro: MENSAGEM_FALHA };

  const corpo = (await resposta.json()) as Sessao;
  guardarSessao({ access_token: corpo.access_token, refresh_token: corpo.refresh_token, email: corpo.email });
  return { erro: null };
}

async function executarRenovacao(): Promise<string | null> {
  const sessao = lerSessao();
  if (!sessao) return null;

  let resposta: Response;
  try {
    resposta = await fetch(`${BASE_URL}/auth/renovar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: sessao.refresh_token }),
    });
  } catch {
    return null;
  }

  if (resposta.status === 401) {
    localStorage.removeItem(CHAVE);
    window.dispatchEvent(new Event(EVENTO_SESSAO_ENCERRADA));
    return null;
  }
  if (!resposta.ok) return null;

  const corpo = (await resposta.json()) as Sessao;
  guardarSessao({ access_token: corpo.access_token, refresh_token: corpo.refresh_token, email: corpo.email });
  return corpo.access_token;
}

export function renovarSessao(): Promise<string | null> {
  if (!emAndamento) {
    emAndamento = executarRenovacao().finally(() => {
      emAndamento = null;
    });
  }
  return emAndamento;
}

export async function encerrarSessao(): Promise<void> {
  const sessao = lerSessao();
  if (sessao) {
    try {
      await fetch(`${BASE_URL}/auth/sair`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: sessao.refresh_token }),
      });
    } catch {
      // sem rede o BFF não é avisado, mas a sessão local é encerrada mesmo assim
    }
  }
  localStorage.removeItem(CHAVE);
  window.dispatchEvent(new Event(EVENTO_SESSAO_ENCERRADA));
}
