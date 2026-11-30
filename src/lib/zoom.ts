/**
 * Zoom da página pelo próprio dashboard. O navegador do Fire TV (Silk) não tem
 * zoom pelo controle remoto, então os botões do header aplicam CSS `zoom` no
 * <html> e o nível fica salvo neste navegador.
 *
 * Com `zoom` no <html>, o Chromium também escala `vh`/`vw`: `100vh` com zoom
 * 0,5 ocupa só meia tela. Por isso o nível vai junto em `--zoom`, e quem
 * precisa da altura da tela usa `calc(100vh / var(--zoom, 1))`.
 */
import { useEffect, useState } from "react";

const CHAVE_ZOOM = "ak_dash_zoom";
export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 2;
const PASSO = 0.1;

/** Nível salvo; qualquer valor fora de 50%–200% volta a 100%. */
export function lerZoom(): number {
  try {
    const salvo = Number(localStorage.getItem(CHAVE_ZOOM));
    return salvo >= ZOOM_MIN && salvo <= ZOOM_MAX ? salvo : 1;
  } catch {
    return 1;
  }
}

/**
 * Larguras mínimas dos breakpoints (as do Tailwind, mais 761 e 1201 da página
 * Time). Viram classes `bp-*` no <html>, que as variantes `sm:`, `md:`… do
 * globals.css usam no lugar de @media.
 */
const BREAKPOINTS: [string, number][] = [
  ["sm", 640],
  ["761", 761],
  ["md", 768],
  ["lg", 1024],
  ["1201", 1201],
  ["xl", 1280],
  ["2xl", 1536],
];

let nivelAtual = 1;

/**
 * Marca no <html> os breakpoints que a largura efetiva (tela ÷ zoom) atinge.
 * Com zoom 0,7 numa tela de 960px o layout é o de 1371px, como no zoom do
 * navegador. Roda de novo a cada resize (ver `acompanharLargura`).
 */
function aplicarBreakpoints(): void {
  const efetiva = window.innerWidth / nivelAtual;
  const classes = document.documentElement.classList;
  for (const [nome, minimo] of BREAKPOINTS) classes.toggle(`bp-${nome}`, efetiva >= minimo);
}

/** Escala a página. Em 100% tira o `zoom` em vez de escrever `zoom: 1`. */
export function aplicarZoom(nivel: number): void {
  nivelAtual = nivel;
  const estilo = document.documentElement.style;
  estilo.zoom = nivel === 1 ? "" : String(nivel);
  estilo.setProperty("--zoom", String(nivel));
  aplicarBreakpoints();
}

/** Recalcula os breakpoints quando a janela muda de tamanho. Chamado uma vez no boot. */
export function acompanharLargura(): void {
  window.addEventListener("resize", aplicarBreakpoints);
}

export function useZoom() {
  const [nivel, setNivel] = useState(lerZoom);

  useEffect(() => {
    aplicarZoom(nivel);
    try {
      localStorage.setItem(CHAVE_ZOOM, String(nivel));
    } catch {
      // Sem storage (aba anônima/bloqueado): só não lembra o nível.
    }
  }, [nivel]);

  // Arredonda em décimos: 0.1 + 0.2 em ponto flutuante não dá 0.3.
  const mudar = (delta: number) =>
    setNivel((n) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round((n + delta) * 10) / 10)));

  return {
    nivel,
    aumentar: () => mudar(PASSO),
    diminuir: () => mudar(-PASSO),
    restaurar: () => setNivel(1),
  };
}
