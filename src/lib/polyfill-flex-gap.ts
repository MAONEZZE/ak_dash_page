// O Chrome < 84 não aplica `gap` em flexbox. Este módulo emula com margens e só é
// instalado quando a detecção falha (ver `main.tsx`).

export type EstiloLido = Pick<CSSStyleDeclaration, "display" | "flexDirection" | "rowGap" | "columnGap" | "position" | "marginLeft" | "marginTop">;

export type LeitorEstilo = (el: Element) => EstiloLido;

export function aplicarGapNosFilhos(container: HTMLElement, ler: LeitorEstilo = (el) => getComputedStyle(el)): void {
  Array.from(container.children).forEach((filho) => {
    if (!(filho instanceof HTMLElement) || !filho.hasAttribute("data-flex-gap")) return;
    filho.style[filho.getAttribute("data-flex-gap") as "marginLeft" | "marginTop"] = "";
    filho.removeAttribute("data-flex-gap");
  });

  const e = ler(container);
  if (e.display !== "flex" && e.display !== "inline-flex") return;

  let lado: "marginLeft" | "marginTop" = "marginLeft";
  let gap = 0;
  if (e.flexDirection === "row") {
    lado = "marginLeft";
    gap = parseFloat(e.columnGap);
  } else if (e.flexDirection === "column") {
    lado = "marginTop";
    gap = parseFloat(e.rowGap);
  }
  if (Number.isNaN(gap)) gap = 0;

  const participantes = Array.from(container.children).filter((filho): filho is HTMLElement => {
    if (!(filho instanceof HTMLElement)) return false;
    const estilo = ler(filho);
    return estilo.display !== "none" && !["absolute", "fixed"].includes(estilo.position);
  });

  participantes.slice(1).forEach((filho) => {
    if (gap <= 0) return;
    if (!filho.hasAttribute("data-flex-gap") && ler(filho)[lado] !== "0px") return;
    filho.style[lado] = `${gap}px`;
    filho.setAttribute("data-flex-gap", lado);
  });
}

// jsdom sempre devolve 0, por isso essa função não é testada em unidade, e o aceite fica no checklist do aparelho.
export function suportaFlexGap(doc: Document = document): boolean {
  const flex = doc.createElement("div");
  flex.style.display = "flex";
  flex.style.flexDirection = "column";
  flex.style.rowGap = "1px";
  flex.appendChild(doc.createElement("div"));
  flex.appendChild(doc.createElement("div"));
  doc.body.appendChild(flex);
  const ok = flex.scrollHeight === 1;
  flex.remove();
  return ok;
}

export function instalarPolyfillFlexGap(raiz: HTMLElement, opcoes: { suporta: boolean; ler?: LeitorEstilo; agendar?: (fn: () => void) => void }): () => void {
  if (opcoes.suporta) return () => {};

  const ler = opcoes.ler ?? ((el) => getComputedStyle(el));
  const agendar = opcoes.agendar ?? ((fn) => requestAnimationFrame(fn));

  const varrer = () => {
    raiz.querySelectorAll('[class*="gap-"]').forEach((el) => {
      if (el instanceof HTMLElement) aplicarGapNosFilhos(el, ler);
    });
  };

  let pendente = false;
  const pedir = () => {
    if (pendente) return;
    pendente = true;
    agendar(() => {
      pendente = false;
      varrer();
    });
  };

  varrer();
  const obs = new MutationObserver(pedir);
  obs.observe(raiz, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", pedir);

  return () => {
    obs.disconnect();
    window.removeEventListener("resize", pedir);
  };
}
