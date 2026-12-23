import { useEffect, useState, type ReactNode } from "react";

/** Tempo de cada página em tela. A barrinha da página atual leva exatamente isso pra encher. */
export const INTERVALO_CARROSSEL_MS = 10_000;

/**
 * Gira entre páginas do mesmo card, uma a cada 10s (página 1 primeiro), com uma barrinha
 * por página no rodapé esquerdo (cheia = já passou, enchendo = em tela, vazia = ainda vem).
 * Usado no card do ranking da /sdr: ranking ↔ oportunidades novas do dia.
 */
export function CarrosselCard({ paginas, rotulos }: { paginas: ReactNode[]; rotulos: string[] }) {
  const [indice, setIndice] = useState(0);

  useEffect(() => {
    if (paginas.length < 2) return;
    const id = setInterval(() => setIndice((atual) => atual + 1), INTERVALO_CARROSSEL_MS);
    return () => clearInterval(id);
  }, [paginas.length]);

  const atual = indice % Math.max(paginas.length, 1);

  return (
    <div data-carrossel data-pagina-atual={atual + 1} className="relative flex h-full min-h-0 flex-col">
      <div className="flex min-h-0 flex-1 flex-col" aria-label={rotulos[atual]}>
        {paginas[atual]}
      </div>
      {paginas.length > 1 && (
        <div className="pointer-events-none absolute bottom-3 left-6 flex w-[160px] gap-2" aria-hidden="true">
          {paginas.map((_, i) => (
            <div key={rotulos[i]} className="h-2 flex-1 overflow-hidden rounded-full bg-track">
              {i === atual ? (
                // `key` muda a cada volta: remonta a div e reinicia a animação do zero.
                <div key={indice} className="h-full rounded-full bg-fogo barra-carrossel-preenchendo" />
              ) : (
                <div className={`h-full rounded-full bg-fogo ${i < atual ? "w-full" : "w-0"}`} />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
