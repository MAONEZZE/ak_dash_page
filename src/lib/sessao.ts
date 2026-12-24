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
