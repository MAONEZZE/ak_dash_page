import { useEffect, useState } from "react";
import type { OportunidadeSdr } from "../lib/tipos-api";
import { PRAZO_LEAD_MS, faseDoLead, formatarRestante, type FaseLead } from "../lib/temporizador-lead";
import { FonteDado } from "./FonteDado";
import { LogoInstagram, LogoLinkedin } from "./IconesMarca";

const TIQUE_MS = 250;

const COR_TEXTO: Record<FaseLead, string> = {
  verde: "text-ok",
  amarelo: "text-[var(--color-warn-barra)]",
  vermelho: "text-[var(--color-bad-claro)]",
  estourado: "text-[var(--color-bad-claro)]",
};

function Origem({ origem }: { origem: OportunidadeSdr["origem"] }) {
  const Logo = origem === "linkedin" ? LogoLinkedin : LogoInstagram;
  return (
    <span data-origem={origem} className="flex shrink-0 items-center gap-2 rounded-full bg-track px-4 py-1 text-[24px] font-semibold text-muted">
      <Logo width={26} height={26} />
      {origem === "linkedin" ? "LinkedIn" : "Instagram"}
    </span>
  );
}

/**
 * 2ª página do card do ranking da /sdr: oportunidades novas de hoje (LinkedIn e Instagram) no Pipedrive,
 * cada uma com o temporizador de 5 minutos. `diferencaRelogioMs` = relógio do servidor − relógio local
 * (a TV pode estar com a hora errada).
 */
export function OportunidadesDoDia({
  oportunidades,
  diferencaRelogioMs,
}: {
  oportunidades: OportunidadeSdr[] | null;
  diferencaRelogioMs: number;
}) {
  const [agora, setAgora] = useState(() => Date.now() + diferencaRelogioMs);

  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now() + diferencaRelogioMs), TIQUE_MS);
    return () => clearInterval(id);
  }, [diferencaRelogioMs]);

  const lista = oportunidades ?? [];
  const correndo = lista.filter((o) => Date.parse(o.criado_em) + PRAZO_LEAD_MS > agora).length;

  return (
    <article className="flex h-full min-h-0 flex-col gap-8 overflow-hidden rounded-[16px] bg-surface p-6 shadow-sm" aria-label="Oportunidades novas de hoje">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-[40px] font-semibold">Oportunidades novas de hoje</h2>
        <div className="flex items-center gap-3 text-[24px] text-muted">
          <span data-total-oportunidades className="rounded-full bg-track px-3 py-0.5 font-bold">
            {lista.length} {lista.length === 1 ? "oportunidade" : "oportunidades"}
          </span>
          {correndo > 0 && (
            <span data-correndo className="rounded-full bg-track px-3 py-0.5 font-bold text-[var(--color-bad-claro)]">
              {correndo} no prazo de 5 min
            </span>
          )}
        </div>
      </header>

      {oportunidades === null ? (
        <p className="text-[28px] text-muted">Carregando oportunidades…</p>
      ) : lista.length === 0 ? (
        <p className="text-[28px] text-muted">Nenhuma oportunidade nova do LinkedIn ou do Instagram hoje.</p>
      ) : (
        <ol aria-label="Oportunidades novas" className="flex min-h-0 flex-col gap-4 overflow-hidden">
          {lista.map((o) => {
            const restante = Date.parse(o.criado_em) + PRAZO_LEAD_MS - agora;
            const fase = faseDoLead(restante);
            return (
              <li
                key={o.id}
                data-oportunidade={o.id}
                data-fase={fase}
                className={`lead-${fase} flex shrink-0 items-center justify-between gap-6 rounded-[14px] px-6 py-4`}
              >
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-[36px] font-semibold leading-tight">{o.nome}</span>
                  <span data-telefone className="text-[28px] text-muted">
                    {o.telefone ?? "Sem telefone"}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-6">
                  <Origem origem={o.origem} />
                  <span
                    data-temporizador
                    className={`w-[150px] text-right font-display text-[48px] font-extrabold tabular-nums leading-none ${COR_TEXTO[fase]}`}
                  >
                    {formatarRestante(restante)}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <FonteDado fonte="Pipedrive · negócios criados hoje com PROSP_LINKEDIN ou PROSP_INSTA" noFluxo />
    </article>
  );
}
