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

/** Escala a página. Em 100% tira o `zoom` em vez de escrever `zoom: 1`. */
export function aplicarZoom(nivel: number): void {
  const estilo = document.documentElement.style;
  estilo.zoom = nivel === 1 ? "" : String(nivel);
  estilo.setProperty("--zoom", String(nivel));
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
