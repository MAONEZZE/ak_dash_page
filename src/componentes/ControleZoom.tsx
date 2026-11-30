import { ZoomIn, ZoomOut } from "lucide-react";
import { useZoom, ZOOM_MAX, ZOOM_MIN } from "../lib/zoom";

/**
 * `− 100% +` no header. Serve pra TV com Fire TV, onde o navegador não tem
 * zoom: o controle remoto só clica, então os botões ficam sempre visíveis.
 * O número no meio volta a 100%.
 */
export function ControleZoom() {
  const { nivel, aumentar, diminuir, restaurar } = useZoom();
  const porcento = `${Math.round(nivel * 100)}%`;

  return (
    <div className="glass-pill hidden shrink-0 items-center gap-1 p-1 md:flex" role="group" aria-label="Zoom">
      <button
        type="button"
        onClick={diminuir}
        disabled={nivel <= ZOOM_MIN}
        aria-label="Diminuir zoom"
        title="Diminuir zoom"
        className="pill !px-0 disabled:pointer-events-none disabled:opacity-40"
      >
        <ZoomOut className="size-5" aria-hidden />
      </button>
      <button
        type="button"
        onClick={restaurar}
        aria-label={`Restaurar zoom (agora ${porcento})`}
        title="Voltar a 100%"
        className="pill !px-2 tabular-nums"
      >
        {porcento}
      </button>
      <button
        type="button"
        onClick={aumentar}
        disabled={nivel >= ZOOM_MAX}
        aria-label="Aumentar zoom"
        title="Aumentar zoom"
        className="pill !px-0 disabled:pointer-events-none disabled:opacity-40"
      >
        <ZoomIn className="size-5" aria-hidden />
      </button>
    </div>
  );
}
