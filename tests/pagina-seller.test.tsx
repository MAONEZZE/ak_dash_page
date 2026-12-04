// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { buscarPaginaSeller } from "../src/lib/api";
import { AtualizacaoProvider } from "../src/lib/atualizacao";
import { SomProvider } from "../src/lib/som";
import { plin } from "../src/lib/som-audio";
import type { RespostaPaginaSeller } from "../src/lib/tipos-api";
import { Seller } from "../src/paginas/Seller";

const RESPOSTA: RespostaPaginaSeller = {
  periodo: { granularidade: "mes", inicio: "2026-11-01", fim: "2026-11-30" },
  avisos: [],
  ote_100: null,
  dias_uteis: { decorridos: 1, total: 22 },
  recordes: { dia: null, mes: null },
  sellers: [
    { id_user: "13", nome: "Lucas", imagem_url: "lucas.png", numeros_captados: 7, numeros_captados_hoje: 1, meta: null },
    { id_user: "4", nome: "Duda", imagem_url: null, numeros_captados: 8, numeros_captados_hoje: 2, meta: 88 },
  ],
};

vi.mock("../src/lib/api", () => ({ buscarPaginaSeller: vi.fn(async () => RESPOSTA) }));
vi.mock("../src/lib/som-audio", () => ({
  plin: vi.fn(),
  liberar: vi.fn(async () => true),
  estaLiberado: vi.fn(() => true),
  tocarArquivo: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderizar(url = "/seller?granularidade=mes&periodo=2026-11") {
  render(
    <MemoryRouter initialEntries={[url]}>
      <AtualizacaoProvider>
        <SomProvider>
          <Seller />
        </SomProvider>
      </AtualizacaoProvider>
    </MemoryRouter>,
  );
}

it("mostra o ranking de números captados dos sellers do mês corrente, sem negócios e sem badge", async () => {
  renderizar();
  const ranking = await screen.findByRole("list", { name: "Ranking Seller" });
  const itens = within(ranking).getAllByRole("listitem");
  expect(itens.map((li) => li.getAttribute("data-item"))).toEqual(["4", "13"]);
  expect(screen.getByRole("heading", { name: "Ranking Seller — Números captados" })).toBeTruthy();
  expect(document.querySelector("[data-negocios]")).toBeNull();
  expect(document.querySelector("[data-total-geral]")).toBeNull();
  expect(screen.getByRole("progressbar", { name: "Números de Duda" })).toBeTruthy();
  expect(ranking.closest("article")?.textContent).toContain("Meta:");
  expect(buscarPaginaSeller).toHaveBeenCalledWith({ granularidade: "mes", periodo: "2026-11" });

  const pagina = document.querySelector('[data-pagina="seller"]') as HTMLElement;
  expect(pagina.classList.contains("md:h-full")).toBe(true);
  expect(pagina.classList.contains("md:min-h-0")).toBe(true);
  expect(pagina.classList.contains("md:overflow-hidden")).toBe(true);
});

it("ranking mostra a foto de cada seller antes do nome", async () => {
  renderizar();
  const ranking = await screen.findByRole("list", { name: "Ranking Seller" });
  const linhaLucas = within(ranking).getByText("Lucas").closest("[data-item]") as HTMLElement;
  const img = linhaLucas.querySelector("img");
  expect(img?.getAttribute("src")).toMatch(/lucas\.png$/);
});

it("sem sellers, mostra a mensagem de vazio", async () => {
  vi.mocked(buscarPaginaSeller).mockResolvedValueOnce({ ...RESPOSTA, sellers: [] });
  renderizar();
  expect(await screen.findByText("Nenhum seller ativo.")).toBeTruthy();
});

it("número captado de um seller sobe no refresh → toca o plin de seller", async () => {
  vi.useFakeTimers();
  renderizar();
  await vi.advanceTimersByTimeAsync(0);

  vi.mocked(buscarPaginaSeller).mockResolvedValueOnce({
    ...RESPOSTA,
    sellers: [RESPOSTA.sellers[0], { ...RESPOSTA.sellers[1], numeros_captados: 9 }],
  });
  expect(plin).not.toHaveBeenCalled();

  await vi.advanceTimersByTimeAsync(60_000);
  await vi.advanceTimersByTimeAsync(500);

  expect(plin).toHaveBeenCalledTimes(1);
  expect(plin).toHaveBeenCalledWith("seller");
});

it("previsão de fechamento usa os dias úteis da API: hoje inteiro e total DIAS_MES (12 no 1º dia → 264)", async () => {
  vi.mocked(buscarPaginaSeller).mockResolvedValueOnce({
    ...RESPOSTA,
    sellers: [{ id_user: "13", nome: "Lucas", imagem_url: null, numeros_captados: 12, numeros_captados_hoje: 12, meta: 440 }],
  });
  renderizar();
  await screen.findByRole("list", { name: "Ranking Seller" });
  expect(document.querySelector("[data-run-rate] span")?.textContent).toBe("264 números (60% da meta)");
});

it("o run rate do ranking mostra a OTE 100% vinda da API", async () => {
  vi.mocked(buscarPaginaSeller).mockResolvedValueOnce({ ...RESPOSTA, ote_100: 2000 });
  renderizar();
  await screen.findByRole("list", { name: "Ranking Seller" });
  const otes = document.querySelectorAll("[data-ote]");
  expect(otes.length).toBeGreaterThan(0);
  otes.forEach((el) => {
    expect(el.textContent?.replace(/ /g, " ")).toBe("R$ 2.000,00");
  });
});

it("pede o ranking com o período do filtro da URL", async () => {
  renderizar("/seller?granularidade=mes&periodo=2026-09");
  await screen.findByRole("list", { name: "Ranking Seller" });
  expect(buscarPaginaSeller).toHaveBeenCalledWith({ granularidade: "mes", periodo: "2026-09" });
});

it("mostra só o recorde do dia, com o nome do seller da lista; o do mês não aparece", async () => {
  vi.mocked(buscarPaginaSeller).mockResolvedValueOnce({
    ...RESPOSTA,
    recordes: {
      dia: { id_user: "13", valor: 7, data: "2026-11-02" },
      mes: { id_user: "4", valor: 80, mes: "2026-10" },
    },
  });
  renderizar();
  await screen.findByRole("list", { name: "Ranking Seller" });
  const recordes = document.querySelectorAll("[data-recorde]");
  expect(recordes).toHaveLength(1);
  expect(recordes[0].textContent).toContain("Lucas: 7");
});

it("recorde do dia de id fora da lista não aparece", async () => {
  vi.mocked(buscarPaginaSeller).mockResolvedValueOnce({
    ...RESPOSTA,
    recordes: { dia: { id_user: "999", valor: 7, data: "2026-11-02" }, mes: null },
  });
  renderizar();
  await screen.findByRole("list", { name: "Ranking Seller" });
  expect(document.querySelector("[data-recorde]")).toBeNull();
});

it("backend sem recordes e sem dias_uteis (deploy atrasado): mostra o ranking em vez de tela branca", async () => {
  const { recordes: _r, dias_uteis: _d, ...antigo } = RESPOSTA;
  vi.mocked(buscarPaginaSeller).mockResolvedValueOnce(antigo as RespostaPaginaSeller);
  renderizar();
  const ranking = await screen.findByRole("list", { name: "Ranking Seller" });
  expect(ranking.textContent).toContain("Lucas");
  expect(document.body.textContent).not.toContain("NaN");
});
