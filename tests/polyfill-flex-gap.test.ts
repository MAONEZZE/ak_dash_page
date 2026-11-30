// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { aplicarGapNosFilhos, instalarPolyfillFlexGap, type EstiloLido, type LeitorEstilo } from "../src/lib/polyfill-flex-gap";

afterEach(() => {
  document.body.innerHTML = "";
});

function leitorFalso(mapa: Map<Element, Partial<EstiloLido>>): LeitorEstilo {
  return (el) => ({
    display: "block",
    flexDirection: "row",
    rowGap: "normal",
    columnGap: "normal",
    position: "static",
    marginLeft: "0px",
    marginTop: "0px",
    ...mapa.get(el),
  });
}

describe("polyfill-flex-gap", () => {
  it("flex row: filhos depois do primeiro ganham margin-left do column-gap", () => {
    const container = document.createElement("div");
    for (let i = 0; i < 3; i++) container.appendChild(document.createElement("div"));
    document.body.appendChild(container);
    const filhos = Array.from(container.children) as HTMLElement[];

    const ler = leitorFalso(
      new Map<Element, Partial<EstiloLido>>([[container, { display: "flex", flexDirection: "row", columnGap: "12px" }]]),
    );

    aplicarGapNosFilhos(container, ler);

    expect(filhos[0].style.marginLeft).toBe("");
    expect(filhos[1].style.marginLeft).toBe("12px");
    expect(filhos[2].style.marginLeft).toBe("12px");
    expect(filhos[1].getAttribute("data-flex-gap")).toBe("marginLeft");
  });

  it("flex column: filhos depois do primeiro ganham margin-top do row-gap", () => {
    const container = document.createElement("div");
    for (let i = 0; i < 3; i++) container.appendChild(document.createElement("div"));
    document.body.appendChild(container);
    const filhos = Array.from(container.children) as HTMLElement[];

    const ler = leitorFalso(
      new Map<Element, Partial<EstiloLido>>([
        [container, { display: "flex", flexDirection: "column", rowGap: "8px", columnGap: "20px" }],
      ]),
    );

    aplicarGapNosFilhos(container, ler);

    expect(filhos[0].style.marginTop).toBe("");
    expect(filhos[1].style.marginTop).toBe("8px");
    expect(filhos[2].style.marginTop).toBe("8px");
    for (const filho of filhos) expect(filho.style.marginLeft).toBe("");
  });

  it("não sobrescreve margem do autor no lado do gap", () => {
    const container = document.createElement("div");
    for (let i = 0; i < 3; i++) container.appendChild(document.createElement("div"));
    document.body.appendChild(container);
    const filhos = Array.from(container.children) as HTMLElement[];

    const ler = leitorFalso(
      new Map<Element, Partial<EstiloLido>>([
        [container, { display: "flex", flexDirection: "row", columnGap: "12px" }],
        [filhos[2], { marginLeft: "16px" }],
      ]),
    );

    aplicarGapNosFilhos(container, ler);

    expect(filhos[1].style.marginLeft).toBe("12px");
    expect(filhos[2].style.marginLeft).toBe("");
    expect(filhos[2].hasAttribute("data-flex-gap")).toBe(false);
  });

  it("ignora filhos com display none ou position absolute/fixed", () => {
    const container = document.createElement("div");
    for (let i = 0; i < 4; i++) container.appendChild(document.createElement("div"));
    document.body.appendChild(container);
    const filhos = Array.from(container.children) as HTMLElement[];

    const ler = leitorFalso(
      new Map<Element, Partial<EstiloLido>>([
        [container, { display: "flex", flexDirection: "row", columnGap: "10px" }],
        [filhos[0], { display: "none" }],
        [filhos[2], { position: "absolute" }],
      ]),
    );

    aplicarGapNosFilhos(container, ler);

    expect(filhos[0].style.marginLeft).toBe("");
    expect(filhos[1].style.marginLeft).toBe("");
    expect(filhos[2].style.marginLeft).toBe("");
    expect(filhos[3].style.marginLeft).toBe("10px");
  });

  it("reaplicar troca a margem quando a direção muda e limpa quando deixa de ser flex", () => {
    const container = document.createElement("div");
    for (let i = 0; i < 2; i++) container.appendChild(document.createElement("div"));
    document.body.appendChild(container);
    const filhos = Array.from(container.children) as HTMLElement[];

    const mapa = new Map<Element, Partial<EstiloLido>>([
      [container, { display: "flex", flexDirection: "row", columnGap: "12px", rowGap: "6px" }],
    ]);
    const ler = leitorFalso(mapa);

    aplicarGapNosFilhos(container, ler);

    mapa.set(container, { display: "flex", flexDirection: "column", columnGap: "12px", rowGap: "6px" });
    aplicarGapNosFilhos(container, ler);

    expect(filhos[1].style.marginLeft).toBe("");
    expect(filhos[1].style.marginTop).toBe("6px");
    expect(filhos[1].getAttribute("data-flex-gap")).toBe("marginTop");

    mapa.set(container, { display: "block", flexDirection: "column", columnGap: "12px", rowGap: "6px" });
    aplicarGapNosFilhos(container, ler);

    expect(filhos[1].style.marginTop).toBe("");
    expect(filhos[1].hasAttribute("data-flex-gap")).toBe(false);
  });

  it("instalarPolyfillFlexGap não toca em nada quando o browser suporta gap em flex", async () => {
    const raiz = document.createElement("div");
    document.body.appendChild(raiz);
    const container = document.createElement("div");
    container.className = "flex gap-3";
    raiz.appendChild(container);
    for (let i = 0; i < 2; i++) container.appendChild(document.createElement("div"));

    const ler = leitorFalso(
      new Map<Element, Partial<EstiloLido>>([[container, { display: "flex", flexDirection: "row", columnGap: "12px" }]]),
    );

    const parar = instalarPolyfillFlexGap(raiz, { suporta: true, ler, agendar: (fn) => fn() });
    const novo = document.createElement("div");
    container.appendChild(novo);
    await new Promise((r) => setTimeout(r, 0));

    for (const filho of Array.from(container.children) as HTMLElement[]) {
      expect(filho.style.marginLeft).toBe("");
    }
    expect(typeof parar).toBe("function");
    expect(() => parar()).not.toThrow();
  });

  it("instalarPolyfillFlexGap sem suporte aplica na instalação e de novo quando o DOM muda", async () => {
    const raiz = document.createElement("div");
    document.body.appendChild(raiz);
    const container = document.createElement("div");
    container.className = "flex gap-3";
    raiz.appendChild(container);
    for (let i = 0; i < 2; i++) container.appendChild(document.createElement("div"));

    const ler: LeitorEstilo = (el) => ({
      display: "block",
      flexDirection: "row",
      rowGap: "normal",
      columnGap: "normal",
      position: "static",
      marginLeft: "0px",
      marginTop: "0px",
      ...(el.classList.contains("gap-3") ? { display: "flex", flexDirection: "row", columnGap: "12px" } : {}),
    });

    const parar = instalarPolyfillFlexGap(raiz, { suporta: false, ler, agendar: (fn) => fn() });
    const filhos = Array.from(container.children) as HTMLElement[];
    expect(filhos[1].style.marginLeft).toBe("12px");

    container.appendChild(document.createElement("div"));
    await new Promise((r) => setTimeout(r, 0));
    const terceiro = container.children[2] as HTMLElement;
    expect(terceiro.style.marginLeft).toBe("12px");

    parar();
    container.appendChild(document.createElement("div"));
    await new Promise((r) => setTimeout(r, 0));
    const quarto = container.children[3] as HTMLElement;
    expect(quarto.style.marginLeft).toBe("");
  });
});
