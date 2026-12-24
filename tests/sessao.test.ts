// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EVENTO_SESSAO_ENCERRADA, encerrarSessao, entrarComSenha, lerSessao, renovarSessao } from "../src/lib/sessao";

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

describe("renovarSessao", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renovarSessao troca o par, divide a renovação e só encerra a sessão com 401", async () => {
    const ouvinte = vi.fn();
    window.addEventListener(EVENTO_SESSAO_ENCERRADA, ouvinte);

    try {
      localStorage.setItem("ak_dash_sessao", JSON.stringify({ access_token: "a1", refresh_token: "r1", email: "pessoa@akeel.com.br" }));
      const fetchRenovacao = vi
        .fn()
        .mockResolvedValueOnce(respostaJson(200, { access_token: "a2", refresh_token: "r2", email: "pessoa@akeel.com.br" }));
      vi.stubGlobal("fetch", fetchRenovacao);

      const [primeiro, segundo] = await Promise.all([renovarSessao(), renovarSessao()]);
      expect(fetchRenovacao).toHaveBeenCalledTimes(1);
      const init = fetchRenovacao.mock.calls[0][1] as RequestInit;
      expect(JSON.parse(init.body as string)).toEqual({ refresh_token: "r1" });
      expect([primeiro, segundo]).toEqual(["a2", "a2"]);
      expect(lerSessao()?.refresh_token).toBe("r2");

      vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(respostaJson(401, { erro: "expirada" })));
      expect(await renovarSessao()).toBeNull();
      expect(lerSessao()).toBeNull();
      expect(ouvinte).toHaveBeenCalledTimes(1);

      localStorage.setItem("ak_dash_sessao", JSON.stringify({ access_token: "a2", refresh_token: "r2", email: "pessoa@akeel.com.br" }));
      vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch")));
      expect(await renovarSessao()).toBeNull();
      expect(lerSessao()).toEqual({ access_token: "a2", refresh_token: "r2", email: "pessoa@akeel.com.br" });
      expect(ouvinte).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener(EVENTO_SESSAO_ENCERRADA, ouvinte);
    }
  });
});

describe("encerrarSessao", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("encerrarSessao avisa o BFF, limpa a sessão e dispara o evento mesmo sem rede", async () => {
    const ouvinte = vi.fn();
    window.addEventListener(EVENTO_SESSAO_ENCERRADA, ouvinte);

    try {
      localStorage.setItem("ak_dash_sessao", JSON.stringify({ access_token: "a1", refresh_token: "r1", email: "pessoa@akeel.com.br" }));
      const fetchMock = vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch"));
      vi.stubGlobal("fetch", fetchMock);

      await expect(encerrarSessao()).resolves.toBeUndefined();

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const url = fetchMock.mock.calls[0][0] as string;
      expect(url).toMatch(/\/auth\/sair$/);
      const init = fetchMock.mock.calls[0][1] as RequestInit;
      expect(init.method).toBe("POST");
      expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
      expect(JSON.parse(init.body as string)).toEqual({ refresh_token: "r1" });
      expect(lerSessao()).toBeNull();
      expect(ouvinte).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener(EVENTO_SESSAO_ENCERRADA, ouvinte);
    }
  });
});
