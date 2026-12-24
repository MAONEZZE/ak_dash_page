import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { EVENTO_SESSAO_ENCERRADA, encerrarSessao, entrarComSenha, lerSessao } from "./sessao";

interface Usuario {
  email: string;
}

interface AuthContextValor {
  usuario: Usuario | null;
  carregando: boolean;
  entrar: (email: string, senha: string) => Promise<{ erro: string | null }>;
  sair: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValor | null>(null);

/**
 * Dono da sessão do dashboard. A sessão própria mora no localStorage (ver
 * `lib/sessao.ts`) e sobrevive a recarregamentos — a TV fica dias ligada sem
 * ninguém por perto.
 *
 * A sessão só acaba de duas formas: o clique em "Sair", ou o 401 do
 * `/auth/renovar` (o evento `ak_dash:sessao-encerrada` zera o usuário aqui). Um
 * 401 comum do BFF não derruba a sessão — um 401 passageiro não pode custar a
 * sessão da TV.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(() => {
    const sessao = lerSessao();
    return sessao ? { email: sessao.email } : null;
  });
  const [carregando] = useState(false);

  useEffect(() => {
    const encerrada = () => setUsuario(null);
    window.addEventListener(EVENTO_SESSAO_ENCERRADA, encerrada);
    return () => window.removeEventListener(EVENTO_SESSAO_ENCERRADA, encerrada);
  }, []);

  async function entrar(email: string, senha: string): Promise<{ erro: string | null }> {
    const { erro } = await entrarComSenha(email, senha);
    if (!erro) setUsuario({ email: lerSessao()?.email ?? email });
    return { erro };
  }

  async function sair(): Promise<void> {
    await encerrarSessao();
    setUsuario(null);
  }

  return <AuthContext.Provider value={{ usuario, carregando, entrar, sair }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValor {
  const contexto = useContext(AuthContext);
  if (!contexto) throw new Error("useAuth precisa estar dentro de <AuthProvider>");
  return contexto;
}
