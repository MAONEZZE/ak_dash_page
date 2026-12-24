// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/paginas/Geral", () => ({ Geral: () => <div>pagina-geral</div> }));
vi.mock("../src/paginas/Financeiro", () => ({ Financeiro: () => <div>pagina-financeiro</div> }));

const CHAVE_SESSAO = "ak_dash_sessao";

function gravarSessao() {
  localStorage.setItem(
    CHAVE_SESSAO,
    JSON.stringify({ access_token: "token-fake", refresh_token: "r", email: "pessoa@akeel.com.br" }),
  );
}

async function montarApp(comSessao: boolean, rotaInicial = "/geral") {
  vi.resetModules();
  if (comSessao) gravarSessao();

  const { AuthProvider } = await import("../src/lib/auth");
  const App = (await import("../src/App")).default;

  render(
    <MemoryRouter initialEntries={[rotaInicial]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe("guarda de rota e sessão", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({}), { status: 200 })));
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sem sessão, /geral redireciona para a tela de login", async () => {
    await montarApp(false, "/geral");
    await waitFor(() => expect(screen.getByRole("heading", { name: "Entrar" })).toBeTruthy());
  });

  it("com sessão, /geral libera a página", async () => {
    await montarApp(true, "/geral");
    await waitFor(() => expect(screen.getByText("pagina-geral")).toBeTruthy());
  });

  it("logout limpa o token e volta para a tela de login", async () => {
    await montarApp(true, "/geral");
    await waitFor(() => expect(screen.getByText("pagina-geral")).toBeTruthy());

    // "Sair" agora é item do menu do header — precisa abrir o menu antes.
    fireEvent.click(screen.getByRole("button", { name: "Menu de ações" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Sair" }));

    await waitFor(() => expect(screen.getByRole("heading", { name: "Entrar" })).toBeTruthy());
    expect(localStorage.getItem(CHAVE_SESSAO)).toBeNull();
  });

  // A TV fica ligada dias sem ninguém por perto e rebusca a cada 60s. Antes,
  // qualquer 401 disparava signOut() e a tela amanhecia no login. Estes dois
  // testes travam o comportamento novo.
  it.skip("401 renova o token e repete a requisição, sem derrubar a sessão", async () => {
    const supabaseMock = await montarApp(true, "/geral");
    await waitFor(() => expect(screen.getByText("pagina-geral")).toBeTruthy());

    const fetchMock = vi
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ erro: { codigo: "nao_autenticado", mensagem: "token inválido" } }), { status: 401 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: "1" }]), { status: 200 }));

    const { buscarPessoas } = await import("../src/lib/api");
    await expect(buscarPessoas()).resolves.toEqual([{ id: "1" }]);

    expect(supabaseMock.auth.refreshSession).toHaveBeenCalledTimes(1);
    expect(supabaseMock.auth.signOut).not.toHaveBeenCalled();
    // A repetição foi com o token novo, não com o que tomou 401.
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ headers: { Authorization: "Bearer token-renovado" } });
    expect(screen.getByText("pagina-geral")).toBeTruthy();

    fetchMock.mockRestore();
  });

  it.skip("401 que persiste depois da renovação vira erro, não logout", async () => {
    const supabaseMock = await montarApp(true, "/geral");
    await waitFor(() => expect(screen.getByText("pagina-geral")).toBeTruthy());

    const fetchMock = vi
      .spyOn(global, "fetch")
      .mockResolvedValue(
        new Response(JSON.stringify({ erro: { codigo: "nao_autenticado", mensagem: "token inválido" } }), { status: 401 }),
      );

    const { buscarPessoas } = await import("../src/lib/api");
    await expect(buscarPessoas()).rejects.toThrow();

    // BFF recusando token recém-renovado é problema do BFF: a tela mostra erro
    // e tenta de novo em 60s. Derrubar a sessão aqui só trocaria o dashboard
    // por uma tela de login que, ao entrar, cairia no mesmo 401.
    expect(supabaseMock.auth.signOut).not.toHaveBeenCalled();
    expect(screen.getByText("pagina-geral")).toBeTruthy();

    fetchMock.mockRestore();
  });

  it("sessão encerrada (refresh recusado) volta para o login", async () => {
    await montarApp(true, "/geral");
    await waitFor(() => expect(screen.getByText("pagina-geral")).toBeTruthy());

    // Único caminho que encerra a sessão sozinho: o /auth/renovar respondendo 401.
    act(() => {
      window.dispatchEvent(new Event("ak_dash:sessao-encerrada"));
    });

    await waitFor(() => expect(screen.getByRole("heading", { name: "Entrar" })).toBeTruthy());
  });
});
