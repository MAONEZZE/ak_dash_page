// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { entrarComSenha, lerSessao } from "../src/lib/sessao";

function respostaJson(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
}

describe("entrarComSenha", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("guarda a sessão quando o BFF aceita e devolve erro quando recusa", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(respostaJson(200, { access_token: "a1", refresh_token: "r1", email: "pessoa@akeel.com.br" }))
      .mockResolvedValueOnce(respostaJson(401, { erro: "credenciais" }))
      .mockRejectedValueOnce(new TypeError("Failed to fetch"));
    vi.stubGlobal("fetch", fetchMock);

    const sucesso = await entrarComSenha("pessoa@akeel.com.br", "certa");
    expect(sucesso).toEqual({ erro: null });
    expect(lerSessao()).toEqual({ access_token: "a1", refresh_token: "r1", email: "pessoa@akeel.com.br" });

    const url = fetchMock.mock.calls[0][0] as string;
    expect(url).toMatch(/\/auth\/entrar$/);
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(init.body as string)).toEqual({ email: "pessoa@akeel.com.br", senha: "certa" });
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");

    const senhaErrada = await entrarComSenha("pessoa@akeel.com.br", "errada");
    expect(senhaErrada).toEqual({ erro: "Email ou senha inválidos." });

    const redeCaiu = await entrarComSenha("pessoa@akeel.com.br", "qualquer");
    expect(redeCaiu).toEqual({ erro: "Não foi possível entrar. Tente novamente." });
  });

  it("devolve erro genérico e não guarda sessão quando o BFF responde 500", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(respostaJson(500, { erro: "boom" })));

    const resultado = await entrarComSenha("pessoa@akeel.com.br", "certa");
    expect(resultado).toEqual({ erro: "Não foi possível entrar. Tente novamente." });
    expect(lerSessao()).toBeNull();
  });
});

describe("lerSessao", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("devolve null quando o conteúdo guardado não é JSON válido", () => {
    localStorage.setItem("ak_dash_sessao", "{não é json");
    expect(lerSessao()).toBeNull();
  });
});
