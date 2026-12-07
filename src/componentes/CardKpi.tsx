import {
  CARD_COMPACTO_BARRA,
  CARD_COMPACTO_CAIXA,
  CARD_COMPACTO_LABEL,
  CARD_COMPACTO_LEGENDA,
  CARD_COMPACTO_META,
  CARD_COMPACTO_NUMERO_NA_BASE,
  CARD_COMPACTO_RODAPE,
  CARD_COMPACTO_RODAPE_FIXO,
  CARD_COMPACTO_VAO,
  escalaValorCompacto,
  escalaValorCompactoDestaque,
} from "../lib/card-compacto";
import { statusDoAtingimento } from "../lib/atingimento";
import { formatarNumero } from "../lib/formato";
import { calcularRitmo } from "../lib/ritmo";
import type { DiasUteis, FaltaFolga } from "../lib/tipos-api";
import { FonteDado } from "./FonteDado";
import { ProgressBar } from "./ProgressBar";
import { RodapeAtingimento } from "./RodapeAtingimento";
import { StatusChip } from "./StatusChip";

interface CardKpiProps {
  label: string;
  /** Linha curta logo abaixo do título (ex.: "somatório fixo"). */
  subtitulo?: string;
  value: string;
  /** Denominador do card ("/ meta"). Omitido = card sem denominador (ex. Aprovados, que é número absoluto). */
  meta?: string;
  /** 0-100+ (sem cap na leitura, só a barra visual satura em 100). `null` = sem meta cadastrada, sem barra. Ignorado quando `indisponivel` ou com `ritmo`. */
  pct?: number | null;
  /** Métrica sem dado algum pro período/escopo (placeholder de página inteira) — sem barra, só a legenda. */
  indisponivel?: boolean;
  legenda?: string;
  /**
   * Card com ritmo da meta (Comercial e cards claros da Geral): chip de status,
   * barra com o marcador de "onde deveria estar hoje" e rodapé
   * "Esperado hoje N · Projeção N (P%)". Substitui `pct`/`legenda`.
   */
  ritmo?: { realizado: number; meta: number | null; dias: DiasUteis };
  /** Card da Comercial: barra na cor do terço da meta e rodapé "Falta X · Y% de atingimento" (RodapeAtingimento). Sem chip de ritmo. Não usar junto com `ritmo`. */
  atingimento?: {
    realizado: number;
    meta: number | null;
    pct: number | null;
    faltaFolga: FaltaFolga | null;
  };
  /** Variante escura (fundo `--color-bg-dark-2`). */
  variante?: "claro" | "escuro";
  /** Classe de tom pastel (`pastel-verde`, `pastel-verde-escuro`) — card pastel da Geral. O fundo é o do pastel; `variante` só decide se o texto é claro. */
  pastel?: string;
  /**
   * "compacto" — card fluido dos 8 KPIs da Geral. O número fica logo abaixo do
   * título (vão curto e limitado) e a barra+legenda descem pro pé do card; a
   * sobra de altura, quando existe, cai entre os dois.
   */
  tamanho?: "normal" | "compacto";
  /**
   * Os dois cards de destaque da Geral (Faturamento e Liquidado). Duas coisas:
   * o número sai de baixo do rótulo e encosta na base do card — é o que põe os
   * quatro números da faixa de cima na mesma linha, já que as escalas
   * tipográficas diferem entre eles —, e ganha a escala 1,3× (o card não tem
   * meta, barra nem legenda, então sobra altura pra isso). O rodapé vira um vão
   * da altura das barrinhas do card de evento, só pra base bater.
   * Exige `tamanho="compacto"`.
   */
  destaque?: boolean;
  /** Número centralizado no card (nos dois eixos) e 1,9× maior (50px → 95px). Só para o tamanho "normal". */
  valorCentral?: boolean;
  /** Classe de tamanho do número que substitui a escala padrão (ex.: grade de 5 cards do Funil Evento, onde 95px corta "20,0%"). */
  classeTamanhoValor?: string;
  /** Origem do dado, no canto inferior direito (ex.: "Pipedrive"). */
  fonteDado?: string;
}

/** Card de vidro do redesenho novo_template — usado nos grids de KPI de Comercial/Geral/Financeiro. */
/**
 * Moeda formatada pelo Intl leva espaço inquebrável depois do "R$", então o
 * número nunca quebra linha: valor longo encolhe com a largura do card (1, 2
 * ou 4 colunas) em vez de ser cortado pelo overflow. Valor curto fica em 50px.
 *
 * O teto em vw sai de "largura útil do card ÷ largura do texto" no ponto mais
 * estreito de cada grade (360px, 640px e 1280px) — "R$ 1.234.567,89" mede
 * 7,2em na Bricolage 800 —, por isso um passo por faixa de comprimento: um
 * único 3vw cortava moeda na casa do milhão no Financeiro.
 */
function escalaValorPadrao(value: string): string {
  if (value.length <= 8) return "text-[50px]";
  if (value.length <= 12)
    return "text-[clamp(20px,12vw,50px)] sm:text-[clamp(20px,5.8vw,50px)] xl:text-[clamp(20px,2.9vw,50px)]";
  if (value.length <= 15)
    return "text-[clamp(18px,10vw,50px)] sm:text-[clamp(18px,5vw,50px)] xl:text-[clamp(18px,2.6vw,50px)]";
  return "text-[clamp(16px,9vw,50px)] sm:text-[clamp(16px,4.5vw,50px)] xl:text-[clamp(16px,2.3vw,50px)]";
}

export function CardKpi({
  label,
  subtitulo,
  value,
  meta,
  pct = null,
  indisponivel,
  legenda = "",
  ritmo,
  atingimento,
  variante = "claro",
  tamanho = "normal",
  destaque = false,
  pastel,
  valorCentral = false,
  classeTamanhoValor,
  fonteDado,
}: CardKpiProps) {
  const largura = pct === null ? 0 : Math.min(Math.max(pct, 0), 100);
  const escuro = variante === "escuro";
  const compacto = tamanho === "compacto";
  const r = ritmo
    ? calcularRitmo(ritmo.realizado, ritmo.meta, ritmo.dias)
    : null;
  const semMeta =
    r?.status === "sem_meta" ||
    (atingimento !== undefined && !atingimento.meta);
  const textoRodape = compacto ? CARD_COMPACTO_LEGENDA : "text-[14px]";

  return (
    <article
      className={`relative flex flex-col overflow-hidden rounded-[24px] ${compacto ? CARD_COMPACTO_CAIXA : "min-h-[168px] gap-3.5 px-[18px] pb-[15px] pt-[17px]"} ${pastel ? `card-pastel ${pastel}` : escuro ? "glass-panel-escuro" : "glass-panel"}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={`font-semibold uppercase tracking-[0.13em] ${compacto ? CARD_COMPACTO_LABEL : "text-[17px] leading-snug"} ${escuro ? "text-offwhite/85" : "text-muted"}`}
        >
          {label}
          {subtitulo && (
            <span className="block text-[13px] font-semibold normal-case tracking-normal opacity-80">
              {subtitulo}
            </span>
          )}
        </span>
        {r && <StatusChip status={r.status} />}
      </div>
      <div
        className={`flex flex-wrap items-baseline gap-1.5 ${
          // Com ritmo, o StatusChip divide a linha do rótulo e ele quebra em duas:
          // o vão fixo fazia o card claro da Geral passar da altura na TV.
          destaque
            ? CARD_COMPACTO_NUMERO_NA_BASE
            : compacto
              ? r
                ? ""
                : CARD_COMPACTO_VAO
              : valorCentral
                ? "my-auto justify-center"
                : "mt-auto"
        }`}
      >
        <span
          className={`font-display font-extrabold leading-none tracking-tight ${
            classeTamanhoValor ??
            (compacto
              ? destaque
                ? escalaValorCompactoDestaque(value)
                : escalaValorCompacto(value)
              : valorCentral
                ? "text-[95px]"
                : escalaValorPadrao(value))
          } ${escuro ? "text-offwhite" : ""}`}
        >
          {value}
        </span>
        {(meta !== undefined || semMeta) && (
          <span
            className={`whitespace-nowrap font-semibold leading-none ${compacto ? CARD_COMPACTO_META : "text-[19px]"} ${escuro ? "text-offwhite/80" : "text-muted"}`}
          >
            / {semMeta ? "0" : meta}
          </span>
        )}
      </div>
      {atingimento ? (
        <div className="mt-auto flex flex-col gap-2">
          <ProgressBar
            valor={atingimento.realizado}
            meta={atingimento.meta ?? 0}
            status={
              atingimento.meta
                ? statusDoAtingimento(atingimento.pct)
                : "sem_meta"
            }
            altura="h-2"
          />
          <RodapeAtingimento
            meta={atingimento.meta}
            pct={atingimento.pct}
            faltaFolga={atingimento.faltaFolga}
          />
        </div>
      ) : r && ritmo ? (
        semMeta ? (
          // Meta 0/sem meta = métrica aberta: barra cheia azul, sem ritmo pra projetar.
          <div
            className={`flex flex-col ${compacto ? `${CARD_COMPACTO_RODAPE} gap-[clamp(4px,min(0.45vw,0.8vh),14px)]` : "mt-auto gap-2"}`}
          >
            <ProgressBar
              valor={ritmo.realizado}
              meta={0}
              status="sem_meta"
              altura={compacto ? CARD_COMPACTO_BARRA : "h-2"}
            />
            <span className={`font-semibold text-muted ${textoRodape}`}>
              Métrica aberta · sem meta no período
            </span>
          </div>
        ) : (
          <div
            className={`flex flex-col ${compacto ? `${CARD_COMPACTO_RODAPE} gap-[clamp(4px,min(0.45vw,0.8vh),14px)]` : "gap-2"}`}
          >
            <ProgressBar
              valor={ritmo.realizado}
              meta={ritmo.meta ?? 0}
              status={r.status}
              altura={compacto ? CARD_COMPACTO_BARRA : "h-2"}
            />
            {/* No compacto (Geral/TV, card de 1/5 da tela) o rodapé encurta pra caber numa linha. */}
            <span className={`font-semibold text-muted ${textoRodape}`}>
              {compacto ? "Esperado" : "Esperado hoje"}{" "}
              {formatarNumero(Math.round(r.esperadoHoje))} ·{" "}
              {compacto ? "Proj." : "Projeção"}{" "}
              {r.projecao === null
                ? "—"
                : compacto
                  ? `${Math.round((r.projecao / (ritmo.meta ?? 1)) * 100)}%`
                  : `${formatarNumero(Math.round(r.projecao))} (${Math.round((r.projecao / (ritmo.meta ?? 1)) * 100)}%)`}
            </span>
          </div>
        )
      ) : destaque ? (
        <div
          className={`${CARD_COMPACTO_RODAPE_FIXO} ${CARD_COMPACTO_BARRA}`}
          aria-hidden="true"
        />
      ) : indisponivel || pct === null ? (
        <span
          className={`font-semibold ${compacto ? `${CARD_COMPACTO_RODAPE} ${CARD_COMPACTO_LEGENDA}` : "text-[17px]"} ${escuro ? "text-offwhite/80" : "text-muted"}`}
        >
          {legenda}
        </span>
      ) : (
        <div
          className={`flex flex-col ${compacto ? `${CARD_COMPACTO_RODAPE} gap-[clamp(3px,min(0.36vw,0.65vh),12px)]` : "gap-1.5"}`}
        >
          <div
            className={`overflow-hidden rounded-full ${compacto ? CARD_COMPACTO_BARRA : "h-[5px]"} ${escuro ? "bg-[rgb(var(--color-offwhite-rgb)/18%)]" : "bg-progress-track"}`}
          >
            <div
              className={`h-full rounded-full ${escuro ? "bg-accent" : "bg-accent-fg"}`}
              style={{ width: `${largura}%` }}
            />
          </div>
          <span
            className={`font-semibold ${compacto ? CARD_COMPACTO_LEGENDA : "text-[17px]"} ${escuro ? "text-offwhite/80" : "text-muted"}`}
          >
            {legenda}
          </span>
        </div>
      )}
      <FonteDado fonte={fonteDado} />
    </article>
  );
}
