// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { FunilBarras, type EtapaFunil } from "../src/componentes/FunilBarras";

afterEach(() => cleanup());

it("mostra etapas em ordem no formato de funil, taxa de passagem e nota no rodapé", () => {
  const etapas: EtapaFunil[] = [
    { rotulo: "Conexões Enviadas", valor: 1621, passagem: { taxa: 0.58, texto: "aceitaram" } },
    { rotulo: "Conexões Aceitas", valor: 940, passagem: { taxa: null, texto: "abordados" } },
    { rotulo: "Números Captados", valor: 89 },
  ];
  const lateral = { rotulo: "Follow de abordagem", texto: "713 (0,8 por abordagem)", aoLadoDe: 1 };

  render(<FunilBarras titulo="Funil LinkedIn" etapas={etapas} lateral={lateral} conversaoTotal={null} />);

  const lista = screen.getByRole("list", { name: "Funil LinkedIn" });
  const itens = within(lista).getAllByRole("listitem");
  expect(itens).toHaveLength(3);

  expect(itens[0].textContent).toContain("Conexões Enviadas");
  expect(itens[0].textContent).toContain("1.621");
  expect(itens[0].textContent).toContain("↓ 58,0% aceitaram");

  expect(itens[1].textContent).toContain("940");
  expect(itens[1].textContent).toContain("↓ — abordados");
  expect(itens[1].textContent).not.toContain("Follow de abordagem");
  expect(document.querySelector("[data-nota-rodape]")?.textContent).toBe("* Follow de abordagem: 713 (0,8 por abordagem)");

  expect(itens[2].textContent).toContain("89");
  expect(itens[2].textContent).not.toContain("↓");

  const segmentos = itens.map((item) => item.querySelector<HTMLElement>("[data-segmento]"));
  expect(segmentos.map((s) => [s?.dataset.larguraTopo, s?.dataset.larguraBase])).toEqual([
    ["100", "78"],
    ["78", "56"],
    ["56", "34"],
  ]);

  expect(itens[0].textContent).not.toContain("Follow de abordagem");
  expect(itens[2].textContent).not.toContain("Follow de abordagem");
});

it("não escreve a perda em cada passagem e marca a de menor taxa como maior perda", () => {
  const etapas: EtapaFunil[] = [
    { rotulo: "Enviadas", valor: 1621, passagem: { taxa: 0.58, texto: "aceitaram" } },
    { rotulo: "Aceitas", valor: 940, passagem: { taxa: 0.185, texto: "viraram número" } },
    { rotulo: "Números", valor: 174, passagem: { taxa: 1.2, texto: "indicaram" } },
    { rotulo: "Indicações", valor: 200 },
  ];

  const { rerender } = render(<FunilBarras titulo="Funil" etapas={etapas} conversaoTotal={null} />);

  const lista = screen.getByRole("list", { name: "Funil" });
  const itens = within(lista).getAllByRole("listitem");

  expect(itens[0].textContent).not.toContain("−681");
  expect(itens[0].textContent).not.toContain("maior perda");

  expect(itens[1].textContent).not.toContain("−766");
  expect(itens[1].textContent).toContain("maior perda");
  expect(itens[1].querySelector("[data-passagem]")?.getAttribute("data-gargalo")).toBe("true");

  expect(itens[2].textContent).not.toContain("não indicaram");

  expect(document.querySelectorAll("[data-gargalo]")).toHaveLength(1);

  rerender(<FunilBarras titulo="Funil" etapas={[etapas[0], { rotulo: "Aceitas", valor: 940 }]} conversaoTotal={null} />);

  expect(document.querySelectorAll("[data-gargalo]")).toHaveLength(0);
  expect(screen.queryByText("maior perda")).toBeNull();
});

it("mostra o título e a conversão total do funil no cabeçalho", () => {
  const etapas: EtapaFunil[] = [{ rotulo: "Abordagens", valor: 200 }];

  const { rerender } = render(<FunilBarras titulo="Funil Instagram" etapas={etapas} conversaoTotal={0.05} />);

  expect(screen.getByRole("heading", { level: 2, name: "Funil Instagram" })).toBeTruthy();
  expect(screen.getByRole("group", { name: "Conversão total do funil" }).textContent).toContain("5,0%");

  rerender(<FunilBarras titulo="Funil Instagram" etapas={etapas} conversaoTotal={null} />);

  expect(screen.getByRole("group", { name: "Conversão total do funil" }).textContent).toContain("—");
});

it("mantém o formato de funil e mostra 0 nas etapas sem registro", () => {
  const etapas: EtapaFunil[] = [
    { rotulo: "Abordagens feitas", valor: 0, passagem: { taxa: null, texto: "responderam" } },
    { rotulo: "Respondidos", valor: 0, passagem: { taxa: null, texto: "viraram número" } },
    { rotulo: "Números Captados", valor: 31 },
  ];

  render(<FunilBarras titulo="Funil Instagram" etapas={etapas} conversaoTotal={null} />);

  const itens = within(screen.getByRole("list", { name: "Funil Instagram" })).getAllByRole("listitem");
  const segmentos = itens.map((item) => item.querySelector<HTMLElement>("[data-segmento]") as HTMLElement);
  expect(segmentos.map((s) => Number(s.dataset.larguraTopo))).toEqual([100, 78, 56]);
  expect(segmentos.map((s) => s.textContent)).toEqual(["Abordagens feitas0", "Respondidos0", "Números Captados31"]);
  expect(document.body.textContent).not.toContain("sem registro");
});

it("o texto da passagem fica entre o bloco da etapa e o da próxima", () => {
  const etapas: EtapaFunil[] = [
    { rotulo: "Enviadas", valor: 100, passagem: { taxa: 0.5, texto: "aceitaram" } },
    { rotulo: "Aceitas", valor: 50 },
  ];

  render(<FunilBarras titulo="Funil" etapas={etapas} conversaoTotal={0.5} />);

  const [primeiro, segundo] = within(screen.getByRole("list", { name: "Funil" })).getAllByRole("listitem");
  const linha = primeiro.querySelector<HTMLElement>("[data-linha-etapa]") as HTMLElement;
  const entre = linha.nextElementSibling as HTMLElement;

  expect(linha.querySelector("[data-segmento]")).not.toBeNull();
  expect(entre.hasAttribute("data-entre-etapas")).toBe(true);
  expect(entre.querySelector("[data-passagem]")?.textContent).toContain("↓ 50,0% aceitaram");
  expect(entre.nextElementSibling).toBeNull();
  expect(segundo.querySelector("[data-entre-etapas]")).toBeNull();
});

it("a nota vai no rodapé do card e a etapa dela ganha um asterisco", () => {
  const etapas: EtapaFunil[] = [
    { rotulo: "Enviadas", valor: 100, passagem: { taxa: 0.5, texto: "aceitaram" } },
    { rotulo: "Mensagem", valor: 50 },
  ];
  const lateral = { rotulo: "Follow de abordagem", texto: "756 (0,9 por abordagem)", aoLadoDe: 1 };

  render(<FunilBarras titulo="Funil" etapas={etapas} lateral={lateral} conversaoTotal={0.5} />);

  const lista = screen.getByRole("list", { name: "Funil" });
  const [primeiro, segundo] = within(lista).getAllByRole("listitem");
  expect(segundo.querySelector("[data-marca-nota]")?.textContent).toBe("*");
  expect(primeiro.querySelector("[data-marca-nota]")).toBeNull();
  expect(lista.textContent).not.toContain("Follow de abordagem");

  const rodape = document.querySelector("[data-nota-rodape]") as HTMLElement;
  expect(rodape.textContent).toBe("* Follow de abordagem: 756 (0,9 por abordagem)");
  // Rodapé = último elemento do card, depois do funil.
  expect(rodape.previousElementSibling).toBe(lista);
  expect(rodape.nextElementSibling).toBeNull();
});

it("sem nota, nem rodapé nem asterisco", () => {
  render(<FunilBarras titulo="Funil" etapas={[{ rotulo: "Abordagens", valor: 1 }]} conversaoTotal={null} />);
  expect(document.querySelector("[data-nota-rodape]")).toBeNull();
  expect(document.querySelector("[data-marca-nota]")).toBeNull();
});

it("rotuloNoCanto: rótulo de cada etapa no canto inferior direito do trapézio, número maior", () => {
  const etapas: EtapaFunil[] = [
    { rotulo: "Oportunidades", valor: 200, passagem: { taxa: 0.5, texto: "abordados" } },
    { rotulo: "Abordados", valor: 100 },
  ];
  render(<FunilBarras titulo="Funil" etapas={etapas} conversaoTotal={0.5} rotuloNoCanto />);
  const rotulos = [...document.querySelectorAll<HTMLElement>("[data-rotulo-etapa]")];
  expect(rotulos.map((r) => r.textContent)).toEqual(["Oportunidades", "Abordados"]);
  expect(rotulos.every((r) => r.classList.contains("absolute") && r.classList.contains("bottom-2"))).toBe(true);
  // Caixa entre as duas bordas inclinadas na base: recuo igual dos dois lados, maior na etapa mais estreita (base 34) que na 1ª (base 67).
  expect(rotulos.every((r) => r.style.left !== "" && r.style.left === r.style.right)).toBe(true);
  expect(rotulos[0].style.right).toContain("16.5%");
  expect(rotulos[1].style.right).toContain("33%");
  expect(rotulos.every((r) => !r.style.right.includes("cqi"))).toBe(true);
  expect(document.querySelector("[data-segmento]")?.className).not.toContain("container-type");
});

it("rotuloNoCanto: rótulo sem fonte dependente de container, quebra linha alinhado à direita", () => {
  const etapas: EtapaFunil[] = [
    { rotulo: "Respondidos", valor: 10, passagem: { taxa: 0.5, texto: "viraram número" } },
    { rotulo: "Números Captados", valor: 5 },
  ];
  render(<FunilBarras titulo="Funil" etapas={etapas} conversaoTotal={0.5} rotuloNoCanto />);
  const rotulos = [...document.querySelectorAll<HTMLElement>("[data-rotulo-etapa]")];
  expect(rotulos.every((r) => r.style.fontSize === "")).toBe(true);
  expect(rotulos.every((r) => r.classList.contains("text-[11px]") && r.classList.contains("text-right") && r.classList.contains("leading-tight"))).toBe(true);
});

it("sem rotuloNoCanto o rótulo fica centralizado acima do número", () => {
  render(<FunilBarras titulo="Funil" etapas={[{ rotulo: "Abordagens", valor: 1 }]} conversaoTotal={null} />);
  const rotulo = document.querySelector<HTMLElement>("[data-rotulo-etapa]") as HTMLElement;
  expect(rotulo.classList.contains("absolute")).toBe(false);
  expect(rotulo.style.right).toBe("");
});

it("mostra o conteúdo de `aoLado` em um card separado, à direita do funil", () => {
  render(
    <FunilBarras titulo="Funil" etapas={[{ rotulo: "Abordagens", valor: 1 }]} conversaoTotal={null} aoLado={<p>velocimetro</p>} />,
  );

  const cardFunil = screen.getByRole("list", { name: "Funil" }).closest(".glass-panel") as HTMLElement;
  expect(cardFunil.contains(screen.getByText("velocimetro"))).toBe(false);
  expect(cardFunil.nextElementSibling?.contains(screen.getByText("velocimetro"))).toBe(true);
  expect(cardFunil.parentElement?.className).toContain("lg:grid-cols-2");
});

it("nota em formato card fica ao lado da etapa, ligada por linha pontilhada, sem rodapé nem asterisco", () => {
  const etapas: EtapaFunil[] = [
    { rotulo: "A", valor: 100, passagem: { taxa: 0.5, texto: "aceitaram" } },
    { rotulo: "B", valor: 50, passagem: { taxa: 0.2, texto: "abordados" } },
    { rotulo: "C", valor: 10 },
  ];
  const lateral = { rotulo: "Follow de abordagem", texto: "12 (1,5 por abordagem)", aoLadoDe: 1, formato: "card" as const };

  render(<FunilBarras titulo="Funil" etapas={etapas} lateral={lateral} conversaoTotal={null} rotuloNoCanto />);

  const [primeiro, segundo, terceiro] = within(screen.getByRole("list", { name: "Funil" })).getAllByRole("listitem");
  const nota = segundo.querySelector<HTMLElement>("[data-nota-lateral]") as HTMLElement;
  expect(nota.textContent).toContain("Follow de abordagem");
  expect(nota.textContent).toContain("12 (1,5 por abordagem)");
  expect(segundo.querySelector("[data-conector]")?.classList.contains("border-dashed")).toBe(true);
  expect(primeiro.querySelector("[data-nota-lateral]")).toBeNull();
  expect(terceiro.querySelector("[data-nota-lateral]")).toBeNull();
  expect(document.querySelector("[data-nota-rodape]")).toBeNull();
  expect(document.querySelector("[data-marca-nota]")).toBeNull();
});

it("nota lateral em card tem o texto 1,2× menor: rótulo 9,2px e valor 13,3px", () => {
  const etapas: EtapaFunil[] = [
    { rotulo: "A", valor: 100, passagem: { taxa: 0.5, texto: "aceitaram" } },
    { rotulo: "B", valor: 50, passagem: { taxa: 0.2, texto: "abordados" } },
    { rotulo: "C", valor: 10 },
  ];
  const lateral = { rotulo: "Follow de abordagem", texto: "12 (1,5 por abordagem)", aoLadoDe: 1, formato: "card" as const };

  render(<FunilBarras titulo="Funil" etapas={etapas} lateral={lateral} conversaoTotal={null} rotuloNoCanto />);

  const [, segundo] = within(screen.getByRole("list", { name: "Funil" })).getAllByRole("listitem");
  const [rotulo, texto] = Array.from(segundo.querySelector("[data-nota-lateral]")?.querySelectorAll("span") ?? []);
  expect(rotulo.classList.contains("text-[9.2px]")).toBe(true);
  expect(rotulo.classList.contains("text-[11px]")).toBe(false);
  expect(texto.classList.contains("text-[13.3px]")).toBe(true);
  expect(texto.classList.contains("text-[16px]")).toBe(false);
});

it("com nota em card, as etapas vão de 30% a 90% da largura e a nota usa a metade da largura da etapa, sem vazar do card", () => {
  const etapas: EtapaFunil[] = [
    { rotulo: "A", valor: 100, passagem: { taxa: 0.5, texto: "aceitaram" } },
    { rotulo: "B", valor: 50, passagem: { taxa: 0.2, texto: "abordados" } },
    { rotulo: "C", valor: 10 },
  ];
  const lateral = { rotulo: "Follow-ups", texto: "225 (14,1 por abordagem)", aoLadoDe: 1, formato: "card" as const };

  render(<FunilBarras titulo="Funil" etapas={etapas} lateral={lateral} conversaoTotal={null} rotuloNoCanto />);

  // A partir de `sm`, a etapa (60% da lista) começa em 30%: sobra à esquerda metade da largura dela para a nota.
  const linhas = Array.from(document.querySelectorAll<HTMLElement>("[data-linha-etapa]"));
  for (const linha of linhas) {
    expect(linha.classList.contains("sm:ml-[30%]")).toBe(true);
    expect(linha.classList.contains("sm:mr-[10%]")).toBe(true);
  }
  // O texto de passagem acompanha as etapas, para continuar centralizado embaixo delas.
  for (const entre of Array.from(document.querySelectorAll<HTMLElement>("[data-entre-etapas]"))) {
    expect(entre.classList.contains("sm:ml-[30%]")).toBe(true);
    expect(entre.classList.contains("sm:mr-[10%]")).toBe(true);
  }
  const nota = document.querySelector("[data-nota-lateral]") as HTMLElement;
  expect(nota.classList.contains("sm:max-w-[calc(50%-12px)]")).toBe(true);
  expect(nota.classList.contains("sm:max-w-[200px]")).toBe(false);
});

it("nota em card com manterCentro fica ao lado da etapa e as etapas continuam centralizadas", () => {
  const etapas: EtapaFunil[] = [
    { rotulo: "A", valor: 100, passagem: { taxa: 0.5, texto: "aceitaram" } },
    { rotulo: "B", valor: 50, passagem: { taxa: 0.2, texto: "abordados" } },
    { rotulo: "C", valor: 10 },
  ];
  const lateral = { rotulo: "Almoços pagos", texto: "Almoços: 12", aoLadoDe: 1, formato: "card" as const, manterCentro: true };

  render(<FunilBarras titulo="Funil" etapas={etapas} lateral={lateral} conversaoTotal={null} rotuloNoCanto />);

  const [, segundo] = within(screen.getByRole("list", { name: "Funil" })).getAllByRole("listitem");
  expect(segundo.querySelector("[data-nota-lateral]")?.textContent).toContain("Almoços: 12");
  expect(segundo.querySelector("[data-conector]")?.classList.contains("border-dashed")).toBe(true);
  for (const elemento of Array.from(document.querySelectorAll<HTMLElement>("[data-linha-etapa], [data-entre-etapas]"))) {
    expect(elemento.classList.contains("sm:ml-[30%]")).toBe(false);
    expect(elemento.classList.contains("sm:mr-[10%]")).toBe(false);
  }
  for (const linha of Array.from(document.querySelectorAll<HTMLElement>("[data-linha-etapa]"))) {
    expect(linha.classList.contains("mx-auto")).toBe(true);
  }
});

it("sem nota em card, as etapas continuam centralizadas", () => {
  const etapas: EtapaFunil[] = [
    { rotulo: "A", valor: 100, passagem: { taxa: 0.5, texto: "aceitaram" } },
    { rotulo: "B", valor: 50 },
  ];

  render(<FunilBarras titulo="Funil" etapas={etapas} conversaoTotal={null} />);

  for (const linha of Array.from(document.querySelectorAll<HTMLElement>("[data-linha-etapa]"))) {
    expect(linha.classList.contains("mx-auto")).toBe(true);
    expect(linha.classList.contains("sm:ml-[30%]")).toBe(false);
  }
});

it("rodape fica no canto inferior direito do card do funil; sem rodape, nada", () => {
  const etapas: EtapaFunil[] = [{ rotulo: "A", valor: 1 }];

  render(<FunilBarras titulo="Funil" etapas={etapas} conversaoTotal={null} rodape="Inscritos: 340" />);

  const rodape = document.querySelector<HTMLElement>("[data-rodape-funil]") as HTMLElement;
  const cardFunil = document.querySelector<HTMLElement>("[data-funil-card]") as HTMLElement;
  expect(rodape.textContent).toBe("Inscritos: 340");
  expect(cardFunil.contains(rodape)).toBe(true);
  expect(cardFunil.lastElementChild).toBe(rodape);
  expect(rodape.classList.contains("text-right")).toBe(true);

  cleanup();

  render(<FunilBarras titulo="Funil" etapas={etapas} conversaoTotal={null} />);
  expect(document.querySelector("[data-rodape-funil]")).toBeNull();
});

it("preencherAltura: número, rótulo e passagem das etapas não encolhem com o zoom do header (divididos por --zoom)", () => {
  const etapas: EtapaFunil[] = [
    { rotulo: "Inscritos", valor: 10, passagem: { taxa: 0.5, texto: "agendaram onboarding" } },
    { rotulo: "Vendas", valor: 5 },
  ];
  render(<FunilBarras titulo="Funil" etapas={etapas} conversaoTotal={0.5} rotuloNoCanto preencherAltura />);
  const rotulo = document.querySelector<HTMLElement>("[data-rotulo-etapa]") as HTMLElement;
  const numero = within(document.querySelector("[data-segmento]") as HTMLElement).getByText("10");
  const passagem = document.querySelector<HTMLElement>("[data-passagem]") as HTMLElement;
  for (const el of [rotulo, numero, passagem]) {
    expect([...el.classList].some((c) => c.startsWith("md:text-[calc(") && c.includes("/var(--zoom,1))"))).toBe(true);
  }
});

it("sem preencherAltura, os textos das etapas não dependem do zoom", () => {
  render(<FunilBarras titulo="Funil" etapas={[{ rotulo: "Abordagens", valor: 1 }]} conversaoTotal={null} rotuloNoCanto />);
  expect(document.querySelector("[data-segmento]")?.innerHTML).not.toContain("--zoom");
});

it("preencherAltura: todo texto do card (título, conversão, etapas, nota lateral, maior perda e rodapé) é dividido pelo zoom do header", () => {
  const etapas: EtapaFunil[] = [
    { rotulo: "Inscritos", valor: 10, passagem: { taxa: 0.2, texto: "agendaram onboarding" } },
    { rotulo: "Onboarding", valor: 2, passagem: { taxa: 0.5, texto: "compraram" } },
    { rotulo: "Vendas", valor: 1 },
  ];
  render(
    <FunilBarras
      titulo="Funil do Evento"
      etapas={etapas}
      conversaoTotal={0.1}
      rotuloNoCanto
      preencherAltura
      lateral={{ rotulo: "Almoços pagos", texto: "Almoços: 3", aoLadoDe: 1, formato: "card", manterCentro: true }}
      rodape="Inscritos: 13"
    />,
  );
  const card = document.querySelector("[data-funil-card]") as HTMLElement;
  const comTamanho = [...card.querySelectorAll<HTMLElement>("*")].filter((el) =>
    [...el.classList].some((c) => /^text-\[(\d|clamp)/.test(c)),
  );
  expect(comTamanho.length).toBeGreaterThanOrEqual(10);
  for (const el of comTamanho) {
    expect([...el.classList].some((c) => c.startsWith("md:text-[calc(") && c.endsWith("/var(--zoom,1))]"))).toBe(true);
  }
});
