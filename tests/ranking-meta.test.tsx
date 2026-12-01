// @vitest-environment jsdom
//
// Card de ranking contra a meta: valor acumulado do mês (Pipedrive) contra a meta do mês, com o dia
// em verde claro e o acumulado em verde escuro, marcadores 70/80/90/100/120%, tick de ritmo, run rate
// e o badge opcional.
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { diasUteisDecorridos, faixaOte, type ItemRanking, RankingMeta } from "../src/componentes/RankingMeta";

afterEach(() => cleanup());

function item(nome: string, valor: number, valorHoje = 0, meta: number | null = 40): ItemRanking {
  return { id: nome.toLowerCase(), nome, valor, valorHoje, meta };
}

const NOVEMBRO = { inicio: "2026-11-01", fim: "2026-11-30" };
// Quarta, 25/11, meio-dia: 17 dias úteis antes + meio dia de 21.
const AGORA = new Date(2026, 10, 25, 12, 0);

function renderizar(itens: ItemRanking[], badge: string | null = "57 inscritos", ote100: number | null = null) {
  render(
    <RankingMeta
      titulo="Ranking SDR — Inscritos gerados"
      rotuloLista="Ranking SDR"
      itens={itens}
      janela={NOVEMBRO}
      unidade={{ singular: "inscrição", plural: "inscrições" }}
      legendaHoje="Inscrições de hoje"
      badge={badge}
      vazio="Nenhum SDR ativo."
      agora={AGORA}
      ote100={ote100}
    />,
  );
}

describe("RankingMeta", () => {
  it("ordena por inscrições do mês, com medalha até o 3º e badge do 4º em diante", () => {
    renderizar([item("Gustavo", 5), item("Ana", 30), item("Bia", 12), item("Caio", 1)]);

    const itens = within(screen.getByRole("list", { name: "Ranking SDR" })).getAllByRole("listitem");
    expect(itens.map((i) => i.getAttribute("data-item"))).toEqual(["ana", "bia", "gustavo", "caio"]);
    expect(itens.map((i) => i.querySelector("[data-posicao]")?.getAttribute("data-posicao"))).toEqual(["1º", "2º", "3º", "4º"]);
    expect(itens[3].querySelector("[data-posicao]")?.textContent).toBe("4º");
  });

  it("mostra inscrições de hoje, total, meta do mês e %", () => {
    renderizar([item("Ana", 30, 2), item("Bia", 10)]);

    const [ana, bia] = screen.getAllByRole("listitem");
    expect(ana.querySelector("[data-numeros]")?.textContent).toBe("+2 hoje30/ 4075%");
    expect(bia.querySelector("[data-hoje]")).toBeNull();
  });

  it("header traz a meta do mês do time e o badge informado", () => {
    renderizar([item("Ana", 30, 0, 47), item("Bia", 10, 0, 41)]);

    expect(screen.getByText("Meta:").textContent).toContain("88");
    expect(document.querySelector("[data-total-geral]")?.textContent).toBe("57 inscritos");
  });

  it("sem badge, não mostra o badge", () => {
    renderizar([item("Ana", 30)], null);

    expect(document.querySelector("[data-total-geral]")).toBeNull();
  });

  it("barra: acumulado do mês e o dia sobrepostos a partir do início, sobre 120% da meta, marcadores e tick de ritmo", () => {
    renderizar([item("Ana", 30, 6)]); // meta 40 → trilho de 48

    const linha = screen.getByRole("listitem");
    const segmento = (seg: string) => linha.querySelector(`[data-segmento="${seg}"]`) as HTMLElement;
    expect(parseFloat(segmento("acumulado").style.width)).toBeCloseTo(62.5, 5); // 30 / 48
    expect(parseFloat(segmento("hoje").style.width)).toBeCloseTo(12.5, 5); // 6 / 48
    for (const seg of ["acumulado", "hoje"]) expect(segmento(seg).classList.contains("left-0")).toBe(true);
    // o dia vem depois no DOM: pinta na frente do mês
    expect(segmento("acumulado").compareDocumentPosition(segmento("hoje")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("progressbar").getAttribute("aria-label")).toBe("Inscrições de Ana");

    // 30 de 40 (75%): passou 70%, não passou 80%, 90%, 100% nem 120%
    const atingidos = Array.from(linha.querySelectorAll("[data-marcador]")).map((m) => m.getAttribute("data-atingido"));
    expect(atingidos).toEqual(["true", "false", "false", "false", "false"]);

    const tick = parseFloat((linha.querySelector("[data-ritmo]") as HTMLElement).style.left);
    expect(tick).toBeCloseTo((17.5 / 21) * (100 / 1.2), 1); // 69,44
  });

  it("barra tem 5 marcadores: papelão 70%, bronze 80%, prata 90%, ouro 100% e troféu de diamante 120%", () => {
    renderizar([item("Ana", 37)]); // meta 40, ou seja 92,5%

    const marcadores = Array.from(screen.getByRole("listitem").querySelectorAll("[data-marcador]"));
    expect(marcadores.map((m) => m.getAttribute("data-marcador"))).toEqual(["0.7", "0.8", "0.9", "1", "1.2"]);
    expect(marcadores.map((m) => m.getAttribute("data-medalha"))).toEqual(["papelao", "bronze", "prata", "ouro", "diamante"]);
    expect(marcadores.map((m) => m.getAttribute("data-atingido"))).toEqual(["true", "true", "true", "false", "false"]);
    expect(marcadores.map((m) => m.getAttribute("title"))).toEqual([
      "70% da meta",
      "80% da meta",
      "90% da meta",
      "100% da meta",
      "120% da meta",
    ]);
    expect(marcadores.map((m) => m.querySelector('path[d^="M8 21h8"]') !== null)).toEqual([false, false, false, false, true]);
  });

  it("linha vertical corta a barra no valor da meta diária (meta ÷ dias úteis da janela)", () => {
    renderizar([item("Ana", 30, 6, 42)]); // meta 42 → trilho de 50,4; 21 dias úteis → 2 por dia

    const linha = screen.getByRole("listitem");
    const metaDiaria = linha.querySelector("[data-meta-diaria]") as HTMLElement;
    expect(parseFloat(metaDiaria.style.left)).toBeCloseTo((2 / 50.4) * 100, 5);
    expect(metaDiaria.getAttribute("title")).toBe("Meta diária: 2");
    // fora do trilho (que corta o que transborda), para passar acima e abaixo da barra
    expect(screen.getByRole("progressbar").contains(metaDiaria)).toBe(false);
  });

  it("sem meta, não há linha de meta diária", () => {
    renderizar([item("Ana", 30, 0, null)]);

    expect(screen.getByRole("listitem").querySelector("[data-meta-diaria]")).toBeNull();
  });

  it("run rate projeta o fechamento do mês: verde se ≥ 100% da meta, laranja se abaixo", () => {
    renderizar([item("Ana", 40), item("Bia", 10)]);

    const [ana, bia] = screen.getAllByRole("listitem");
    const valorAna = ana.querySelector("[data-run-rate] span") as HTMLElement;
    expect(valorAna.textContent).toBe("48 inscrições (120% da meta)"); // 40 / 17,5 × 21
    expect(valorAna.classList.contains("text-ok")).toBe(true);
    expect((bia.querySelector("[data-run-rate] span") as HTMLElement).classList.contains("text-fogo")).toBe(true);
  });

  it("run rate traz previsão de bonificação, comissão atual em % e OTE 100%; sem meta mostra —; sem OTE não mostra", () => {
    const textoRunRate = () => (document.querySelector("[data-run-rate]") as HTMLElement).textContent!.replace(/ /g, " ");

    renderizar([item("Ana", 30)], null, 2000); // meta 40, AGORA: projeção 36 = 90%; atual 75%
    expect(textoRunRate()).toBe(
      "previsão de fechamento: 36 inscrições (90% da meta) | previsão bonificação: R$ 1.800,00 | comissão atual: 70% | OTE 100%: R$ 2.000,00",
    );
    cleanup();

    renderizar([item("Ana", 30, 0, null)], null, 2000);
    expect(textoRunRate()).toBe("previsão de fechamento: 36 inscrições | previsão bonificação: — | comissão atual: — | OTE 100%: R$ 2.000,00");
    cleanup();

    renderizar([item("Ana", 30)], null, null);
    expect(textoRunRate()).toBe("previsão de fechamento: 36 inscrições (90% da meta)");
    expect(document.querySelector("[data-ote]")).toBeNull();
  });

  it("sem meta: sem marcadores, sem % e barra vazia", () => {
    renderizar([item("Ana", 30, 0, null)]);

    const linha = screen.getByRole("listitem");
    expect(linha.querySelectorAll("[data-marcador]")).toHaveLength(0);
    expect(linha.querySelector("[data-pct]")).toBeNull();
    expect(linha.querySelector("[data-run-rate] span")?.textContent).toBe("36 inscrições");
  });

  it("dias úteis decorridos contam só seg–sex, fracionam o dia de hoje pela hora e param no fim da janela", () => {
    expect(diasUteisDecorridos("2026-11-01", "2026-11-30", AGORA)).toEqual({ decorridos: 17.5, total: 21 });
    expect(diasUteisDecorridos("2026-11-01", "2026-11-30", new Date(2026, 10, 28, 10, 0))).toEqual({ decorridos: 20, total: 21 });
    expect(diasUteisDecorridos("2026-11-01", "2026-11-25", AGORA)).toEqual({ decorridos: 17.5, total: 18 });
    expect(diasUteisDecorridos("2026-10-01", "2026-10-31", AGORA)).toEqual({ decorridos: 22, total: 22 });
    expect(diasUteisDecorridos("2026-12-01", "2026-12-31", AGORA)).toEqual({ decorridos: 0, total: 23 });
  });

  it("faixaOte: abaixo de 70% é 0; depois 70, 80, 90, 100 e 120 por faixa de medalha", () => {
    const pares: [number, number][] = [[0, 0], [0.69, 0], [0.7, 70], [0.79, 70], [0.8, 80], [0.9, 90], [0.99, 90], [1, 100], [1.19, 100], [1.2, 120], [3, 120]];
    for (const [fracao, esperado] of pares) {
      expect(faixaOte(fracao)).toBe(esperado);
    }
  });

  it("cabeçalho mostra o início e o fim da janela e a meta sem data", () => {
    render(
      <RankingMeta
        titulo="Ranking Seller"
        rotuloLista="Ranking Seller"
        itens={[item("Ana", 30)]}
        janela={{ inicio: "2026-11-01", fim: "2026-11-25" }}
        unidade={{ singular: "venda", plural: "vendas" }}
        legendaHoje="Vendas de hoje"
        vazio="Nenhum seller ativo."
        agora={AGORA}
      />,
    );

    expect(document.querySelector("[data-periodo]")?.textContent).toBe("01/11 - 25/11");
    expect(screen.getByText("Meta:")).toBeTruthy();
    expect(screen.queryByText(/Meta até/)).toBeNull();
    cleanup();

    render(
      <RankingMeta
        titulo="Ranking Seller"
        rotuloLista="Ranking Seller"
        itens={[item("Ana", 30)]}
        janela={null}
        unidade={{ singular: "venda", plural: "vendas" }}
        legendaHoje="Vendas de hoje"
        vazio="Nenhum seller ativo."
        agora={AGORA}
      />,
    );

    expect(document.querySelector("[data-periodo]")).toBeNull();
  });

  it("mostra aviso quando não há SDR ativo", () => {
    renderizar([]);

    expect(screen.getByText("Nenhum SDR ativo.")).toBeTruthy();
  });

  it("textos e ícones do card ficam em dobro", () => {
    renderizar([item("Ana", 30, 2), item("Bia", 12), item("Caio", 5), item("Duda", 1)]);

    expect(screen.getByRole("heading", { level: 2 }).classList.contains("text-[40px]")).toBe(true);
    expect(screen.getByText("Meta:").parentElement?.classList.contains("text-[24px]")).toBe(true);
    expect(document.querySelector("header svg")?.getAttribute("width")).toBe("44");

    const [ana] = screen.getAllByRole("listitem");
    expect(ana.querySelector("span.truncate")?.classList.contains("text-[36px]")).toBe(true);
    expect(ana.querySelector("[data-hoje]")?.classList.contains("text-[32px]")).toBe(true);
    expect(ana.querySelector("[data-total]")?.classList.contains("text-[44px]")).toBe(true);
    expect(ana.querySelector("[data-pct]")?.classList.contains("text-[28px]")).toBe(true);
    expect(ana.querySelector("[data-run-rate]")?.classList.contains("text-[26px]")).toBe(true);
    expect(ana.querySelector("[data-posicao] svg")?.getAttribute("width")).toBe("52");
    for (const marcador of Array.from(ana.querySelectorAll("[data-marcador] svg"))) {
      expect(marcador.getAttribute("width")).toBe("40");
    }

    const quarto = screen.getAllByRole("listitem")[3].querySelector("[data-posicao]");
    expect(quarto?.classList.contains("h-[52px]")).toBe(true);
    expect(quarto?.classList.contains("w-[52px]")).toBe(true);
    expect(quarto?.classList.contains("text-[24px]")).toBe(true);

    const bolinhas = Array.from(document.querySelectorAll("header span.inline-block"));
    expect(bolinhas).toHaveLength(2);
    for (const bolinha of bolinhas) {
      expect(bolinha.classList.contains("h-4")).toBe(true);
      expect(bolinha.classList.contains("w-4")).toBe(true);
    }
  });
  it("até 2 pessoas o conteúdo fica no tamanho cheio; com mais, encolhe na proporção 2 ÷ pessoas", () => {
    const escala = () => Number(document.querySelector("[data-escala]")?.getAttribute("data-escala"));

    renderizar([item("Ana", 30), item("Bia", 12)]);
    expect(escala()).toBe(1);
    cleanup();

    renderizar([item("Ana", 30)]);
    expect(escala()).toBe(1);
    cleanup();

    renderizar([item("Ana", 30), item("Bia", 12), item("Caio", 5)]);
    expect(escala()).toBeCloseTo(2 / 3);
    cleanup();

    renderizar([item("Ana", 30), item("Bia", 12), item("Caio", 5), item("Duda", 1)]);
    expect(escala()).toBe(0.5);
    // O cabeçalho e a lista ficam dentro do bloco escalado.
    const bloco = document.querySelector("[data-escala]") as HTMLElement;
    expect(bloco.contains(screen.getByRole("heading", { level: 2 }))).toBe(true);
    expect(bloco.contains(screen.getByRole("list", { name: "Ranking SDR" }))).toBe(true);
  });

  it("legenda do acumulado fala em período, não em mês", () => {
    renderizar([item("Juca", 10)]);

    expect(screen.getByText("Acumulado do período")).toBeTruthy();
    expect(screen.queryByText("Acumulado do mês")).toBeNull();
  });

  it("cada linha mostra medalha, foto e nome, nessa ordem; sem foto, a inicial", () => {
    renderizar([{ ...item("Ana", 30), imagemUrl: "ana.png" }, item("Bia", 10)]);

    const ana = document.querySelector('[data-item="ana"]') as HTMLElement;
    const medalha = ana.querySelector("[data-posicao]") as HTMLElement;
    const foto = ana.querySelector("img") as HTMLImageElement;
    const nome = within(ana).getByText("Ana");
    expect(foto.getAttribute("src")).toBe("ana.png");
    expect(foto.style.width).toBe("78px");
    expect(medalha.compareDocumentPosition(foto) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(foto.compareDocumentPosition(nome) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const bia = document.querySelector('[data-item="bia"]') as HTMLElement;
    expect(bia.querySelector("img")).toBeNull();
    expect(within(bia).getByText("B")).toBeTruthy();
  });

  it("recordes: dia e mês no cabeçalho com foto, nome: valor, nas cores da barra; sem recorde, nada", () => {
    const { container } = render(
      <RankingMeta
        titulo="Ranking SDR — Inscritos gerados"
        rotuloLista="Ranking SDR"
        itens={[item("Ana", 30)]}
        janela={NOVEMBRO}
        unidade={{ singular: "inscrição", plural: "inscrições" }}
        legendaHoje="Inscrições de hoje"
        vazio="Nenhum SDR ativo."
        agora={AGORA}
        recordes={{
          dia: { nome: "Ana", imagemUrl: "ana.png", valor: 12 },
          mes: { nome: "Juca", imagemUrl: null, valor: 180 },
        }}
      />,
    );
    const header = container.querySelector("header") as HTMLElement;

    const dia = header.querySelector('[data-recorde="dia"]') as HTMLElement;
    expect(dia.textContent).toContain("Ana: 12");
    expect(dia.getAttribute("title")).toBe("Recorde no dia");
    expect(dia.querySelector("img")?.getAttribute("src")).toBe("ana.png");
    expect(dia.querySelector("[data-recorde-valor]")?.getAttribute("style")).toContain("var(--color-accent)");

    const mes = header.querySelector('[data-recorde="mes"]') as HTMLElement;
    expect(mes.textContent).toContain("Juca: 180");
    expect(mes.getAttribute("title")).toBe("Recorde no mês");
    expect(mes.querySelector("[data-recorde-valor]")?.getAttribute("style")).toContain("var(--color-ok-claro)");

    expect(header.querySelector("[data-recordes]")?.textContent).toContain("|");
    cleanup();

    render(
      <RankingMeta
        titulo="Ranking SDR — Inscritos gerados"
        rotuloLista="Ranking SDR"
        itens={[item("Ana", 30)]}
        janela={NOVEMBRO}
        unidade={{ singular: "inscrição", plural: "inscrições" }}
        legendaHoje="Inscrições de hoje"
        vazio="Nenhum SDR ativo."
        agora={AGORA}
        recordes={{ dia: null, mes: null }}
      />,
    );
    expect(document.querySelector("[data-recordes]")).toBeNull();
    cleanup();

    render(
      <RankingMeta
        titulo="Ranking SDR — Inscritos gerados"
        rotuloLista="Ranking SDR"
        itens={[item("Ana", 30)]}
        janela={NOVEMBRO}
        unidade={{ singular: "inscrição", plural: "inscrições" }}
        legendaHoje="Inscrições de hoje"
        vazio="Nenhum SDR ativo."
        agora={AGORA}
        recordes={{ dia: null, mes: { nome: "Juca", imagemUrl: null, valor: 180 } }}
      />,
    );
    expect(document.querySelector("[data-recordes]")?.textContent).not.toContain("|");
  });
});
