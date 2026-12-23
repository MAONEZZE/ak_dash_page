// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { buscarPaginaSdr } from "../src/lib/api";
import { AtualizacaoProvider } from "../src/lib/atualizacao";
import { SomProvider } from "../src/lib/som";
import { tocarArquivo } from "../src/lib/som-audio";
import type { RespostaPaginaSdr, SdrPaginaSdr } from "../src/lib/tipos-api";
import { Sdr } from "../src/paginas/Sdr";

function sdr(parcial: Pick<SdrPaginaSdr, "id_user" | "nome" | "posicao" | "inscricoes">): SdrPaginaSdr {
  return {
    imagem_url: null,
    meta_inscricoes: null,
    ligacoes: 0,
    pontuacao: 0,
    meta_diaria: null,
    previsao: null,
    serie_evento: [],
    ranking_mes: { inscricoes: parcial.inscricoes, inscricoes_hoje: 0, meta: 40 },
    ...parcial,
  };
}

const RESPOSTA: RespostaPaginaSdr = {
  periodo: { granularidade: "mes", inicio: "2026-11-01", fim: "2026-11-30" },
  avisos: [],
  ote_100: null,
  dias_uteis: { decorridos: 16, total: 22 },
  recordes: { dia: null, mes: null },
  evento: { id: "e1", titulo: "Imersão Alta Cadência", data: "2026-12-02T16:00:00+00:00", capacidade: 80 },
  janela: { inicio: "2026-11-01", fim: "2026-12-01" },
  mes_ranking: { inicio: "2026-11-01", fim: "2026-11-30" },
  janela_meta: { inicio: "2026-11-01", fim: "2026-11-30" },
  inscritos_sed_mes: 57,
  sdrs: [
    { ...sdr({ id_user: "7", nome: "Ana Lima", posicao: 1, inscricoes: 30 }), imagem_url: "juca.png" },
    sdr({ id_user: "11", nome: "Juca Silva", posicao: 2, inscricoes: 10 }),
    sdr({ id_user: "14", nome: "Jennifer Souza", posicao: 3, inscricoes: 9 }),
  ],
};

const AGORA = "2026-12-18T10:00:00-03:00";
const OPORTUNIDADES = {
  agora: AGORA,
  avisos: [],
  oportunidades: [
    { id: "91", nome: "Lead Novo", telefone: "+55 11 90000-0001", origem: "instagram" as const, criado_em: "2026-12-18T09:59:30-03:00" },
    { id: "90", nome: "Lead Antigo", telefone: null, origem: "linkedin" as const, criado_em: "2026-12-18T09:00:00-03:00" },
  ],
};

vi.mock("../src/lib/api", () => ({
  buscarPaginaSdr: vi.fn(async () => RESPOSTA),
  buscarOportunidadesSdr: vi.fn(async () => OPORTUNIDADES),
}));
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

function renderizar(url = "/sdr?granularidade=mes&periodo=2026-11") {
  render(
    <MemoryRouter initialEntries={[url]}>
      <AtualizacaoProvider>
        <SomProvider>
          <Sdr />
        </SomProvider>
      </AtualizacaoProvider>
    </MemoryRouter>,
  );
}

it("mostra só o card de ranking, com todos os SDRs e o total de inscritos do SED", async () => {
  renderizar();
  const ranking = await screen.findByRole("list", { name: "Ranking SDR" });
  expect(within(ranking).getAllByRole("listitem")).toHaveLength(3);
  expect(document.querySelector("[data-total-geral]")?.textContent).toBe("57 inscritos");
  expect(buscarPaginaSdr).toHaveBeenCalledWith({ granularidade: "mes", periodo: "2026-11", evento: null });

  expect(screen.queryByRole("region", { name: "Inscrições Realizadas" })).toBeNull();
  expect(screen.queryByText(/Ritmo de inscrições/)).toBeNull();
  const pagina = document.querySelector('[data-pagina="sdr"]') as HTMLElement;
  expect(pagina.querySelectorAll("article")).toHaveLength(1);
});

it("o card gira a cada 10s entre o ranking e as oportunidades novas de hoje", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(AGORA));
  renderizar();
  await screen.findByRole("list", { name: "Ranking SDR" });
  expect(screen.queryByRole("list", { name: "Oportunidades novas" })).toBeNull();

  await act(async () => {
    vi.advanceTimersByTime(10_000);
  });
  const lista = screen.getByRole("list", { name: "Oportunidades novas" });
  expect(screen.queryByRole("list", { name: "Ranking SDR" })).toBeNull();
  const [nova, antiga] = within(lista).getAllByRole("listitem");
  expect(nova.textContent).toContain("Lead Novo");
  expect(nova.textContent).toContain("+55 11 90000-0001");
  expect(nova.querySelector("[data-origem]")?.textContent).toBe("Instagram");
  expect(nova.getAttribute("data-fase")).toBe("verde");
  expect(antiga.textContent).toContain("Sem telefone");
  expect(antiga.getAttribute("data-fase")).toBe("estourado");
  expect(antiga.querySelector("[data-temporizador]")?.textContent).toBe("00:00");

  await act(async () => {
    vi.advanceTimersByTime(10_000);
  });
  expect(screen.getByRole("list", { name: "Ranking SDR" })).toBeTruthy();
});

it("pede o ranking com o período do filtro da URL", async () => {
  renderizar("/sdr?granularidade=mes&periodo=2026-09");
  await screen.findByRole("list", { name: "Ranking SDR" });
  expect(buscarPaginaSdr).toHaveBeenCalledWith({ granularidade: "mes", periodo: "2026-09", evento: null });
});

it("o ranking usa a janela da meta (até a véspera do evento) e cai para o mês sem ela", async () => {
  vi.mocked(buscarPaginaSdr).mockResolvedValueOnce({
    ...RESPOSTA,
    janela_meta: { inicio: "2026-11-01", fim: "2026-11-25" },
  });
  renderizar();
  const ranking = await screen.findByRole("list", { name: "Ranking SDR" });
  expect(ranking.closest("article")?.textContent).toContain("Meta:");
  cleanup();

  vi.mocked(buscarPaginaSdr).mockResolvedValueOnce({ ...RESPOSTA, janela_meta: null });
  renderizar();
  const rankingSemJanela = await screen.findByRole("list", { name: "Ranking SDR" });
  expect(rankingSemJanela.closest("article")?.textContent).toContain("Meta:");
});

it("não mostra negócios embaixo do nome dos SDRs", async () => {
  renderizar();
  const ranking = await screen.findByRole("list", { name: "Ranking SDR" });
  expect(document.querySelector("[data-negocios]")).toBeNull();
  expect(ranking.textContent).not.toContain("negócio");
});

it("ranking mostra a foto de cada SDR antes do nome", async () => {
  renderizar();
  const ranking = await screen.findByRole("list", { name: "Ranking SDR" });
  const linha = within(ranking).getAllByRole("listitem")[0];
  const foto = linha.querySelector("img");
  expect(foto).not.toBeNull();
  expect(foto?.getAttribute("src")).toMatch(/juca\.png$/);
});

it("inscrição de um SDR sobe no refresh → toca o som de inscrito", async () => {
  vi.useFakeTimers();
  renderizar();
  await vi.advanceTimersByTimeAsync(0);

  vi.mocked(buscarPaginaSdr).mockResolvedValueOnce({
    ...RESPOSTA,
    sdrs: [
      sdr({ id_user: "7", nome: "Ana Lima", posicao: 1, inscricoes: 31 }),
      RESPOSTA.sdrs[1],
      RESPOSTA.sdrs[2],
    ],
  });
  expect(tocarArquivo).not.toHaveBeenCalled();

  await vi.advanceTimersByTimeAsync(60_000);
  await vi.advanceTimersByTimeAsync(500);

  expect(tocarArquivo).toHaveBeenCalledTimes(1);
  expect(tocarArquivo).toHaveBeenCalledWith("inscrito");
});

it("previsão de fechamento usa os dias úteis da API (30 em 16 de 22 dias → 41)", async () => {
  renderizar();
  await screen.findByRole("list", { name: "Ranking SDR" });
  expect(document.querySelector("[data-run-rate] span")?.textContent).toBe("41 inscrições (102% da meta)");
});

it("o run rate do ranking mostra a OTE 100% vinda da API", async () => {
  vi.mocked(buscarPaginaSdr).mockResolvedValueOnce({ ...RESPOSTA, ote_100: 2000 });
  renderizar();
  await screen.findByRole("list", { name: "Ranking SDR" });
  const otes = document.querySelectorAll("[data-ote]");
  expect(otes.length).toBeGreaterThan(0);
  expect(otes).toHaveLength(RESPOSTA.sdrs.length);
  otes.forEach((ote) => expect(ote.textContent?.replace(/ /g, " ")).toBe("R$ 2.000,00"));
});

it("mostra só o recorde do dia, com o nome do SDR da lista; o do mês não aparece", async () => {
  vi.mocked(buscarPaginaSdr).mockResolvedValueOnce({
    ...RESPOSTA,
    recordes: {
      dia: { id_user: "11", valor: 5, data: "2026-11-03" },
      mes: { id_user: "7", valor: 80, mes: "2026-10" },
    },
  });
  renderizar();
  await screen.findByRole("list", { name: "Ranking SDR" });
  const recordes = document.querySelectorAll("[data-recorde]");
  expect(recordes).toHaveLength(1);
  expect(recordes[0].textContent).toContain("Juca Silva: 5");
});

it("recorde do dia de id fora da lista não aparece", async () => {
  vi.mocked(buscarPaginaSdr).mockResolvedValueOnce({
    ...RESPOSTA,
    recordes: { dia: { id_user: "999", valor: 5, data: "2026-11-03" }, mes: null },
  });
  renderizar();
  await screen.findByRole("list", { name: "Ranking SDR" });
  expect(document.querySelector("[data-recorde]")).toBeNull();
});

it("backend sem recordes e sem dias_uteis (deploy atrasado): mostra o ranking em vez de tela branca", async () => {
  const { recordes: _r, dias_uteis: _d, ...antigo } = RESPOSTA;
  vi.mocked(buscarPaginaSdr).mockResolvedValueOnce(antigo as RespostaPaginaSdr);
  renderizar();
  const ranking = await screen.findByRole("list", { name: "Ranking SDR" });
  expect(within(ranking).getByText("Ana Lima")).toBeTruthy();
  expect(document.body.textContent).not.toContain("NaN");
});
