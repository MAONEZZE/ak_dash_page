import type { ReactNode } from "react";
import { formatarTaxa, formatoFunil, indiceGargalo } from "../lib/funil";
import { formatarNumero } from "../lib/formato";
import { FonteDado } from "./FonteDado";

export interface EtapaFunil {
  rotulo: string;
  valor: number;
  passagem?: { taxa: number | null; texto: string };
  /** Texto no canto inferior esquerdo do trapézio (o rótulo fica com a metade direita). */
  notaCanto?: string;
}

/** Raio (px) dos cantos arredondados dos trapézios. */
const RAIO = 10;

/**
 * Trapézio centrado com cantos arredondados: topo e base em % da largura da
 * coluna do funil. O SVG estica (preserveAspectRatio="none") e o contorno de
 * espessura fixa com junção redonda arredonda os cantos sem deformar o raio.
 * O polígono fica recuado RAIO px e o contorno devolve o tamanho original.
 */
function TrapezioArredondado({ topo, base }: { topo: number; base: number }) {
  const a = (100 - topo) / 2;
  const b = (100 - base) / 2;
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="absolute overflow-visible fill-brand stroke-brand"
      style={{
        inset: RAIO,
        width: `calc(100% - ${2 * RAIO}px)`,
        height: `calc(100% - ${2 * RAIO}px)`,
      }}
    >
      <polygon
        points={`${a},0 ${100 - a},0 ${100 - b},100 ${b},100`}
        strokeWidth={2 * RAIO}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** Marca a etapa que tem nota no rodapé do card e abre a nota. */
const MARCA_NOTA = "*";

/**
 * Todos os textos do card com `preencherAltura` (a partir de md): divididos pelo zoom do header (`--zoom`, CSS zoom no
 * <html>, ver lib/zoom). As etapas esticam até a altura da tela em qualquer zoom; sem a divisão, ao reduzir o zoom
 * o número, o rótulo e a passagem encolhiam e ficavam minúsculos dentro das etapas.
 */
const TEXTO_VALOR_SEM_ZOOM = "md:text-[calc(clamp(24px,3.7vh,40px)/var(--zoom,1))]";
const TEXTO_ROTULO_SEM_ZOOM = "md:text-[calc(11px/var(--zoom,1))]";
const TEXTO_PASSAGEM_SEM_ZOOM = "md:text-[calc(clamp(12px,1.7vh,14px)/var(--zoom,1))] md:leading-tight";
const TEXTO_TITULO_SEM_ZOOM = "md:text-[calc(22px/var(--zoom,1))]";
const TEXTO_CONVERSAO_ROTULO_SEM_ZOOM = "md:text-[calc(12px/var(--zoom,1))]";
const TEXTO_CONVERSAO_VALOR_SEM_ZOOM = "md:text-[calc(32px/var(--zoom,1))]";
const TEXTO_NOTA_CANTO_SEM_ZOOM = "md:text-[calc(15.4px/var(--zoom,1))]";
const TEXTO_LATERAL_ROTULO_SEM_ZOOM = "md:text-[calc(9.2px/var(--zoom,1))]";
const TEXTO_LATERAL_VALOR_SEM_ZOOM = "md:text-[calc(13.3px/var(--zoom,1))]";
const TEXTO_GARGALO_SEM_ZOOM = "md:text-[calc(11px/var(--zoom,1))]";
const TEXTO_NOTA_RODAPE_SEM_ZOOM = "md:text-[calc(13px/var(--zoom,1))]";
const TEXTO_RODAPE_SEM_ZOOM = "md:text-[calc(18px/var(--zoom,1))]";

/**
 * Rótulo no canto: a caixa vai de uma borda inclinada à outra na altura da
 * base do trapézio (largura visível = base% do SVG + o contorno, menos RAIO
 * de folga de cada lado). `left/right` em % mede a caixa de padding do
 * segmento; o recuo `lado cqi + fixo px` (cqi = caixa de conteúdo, largura −
 * 2·padding) equivale a `lado% + RAIO·(1 − lado/50) px`. Não usa container
 * query porque a TV é Chromium 94; o texto longo quebra em linhas, alinhado à
 * direita.
 */
function estiloRotuloNoCanto(base: number) {
  const lado = (100 - base) / 2; // % da largura do segmento fora do trapézio, de cada lado, na base
  const recuo = `calc(${lado}% + ${+(RAIO * (1 - lado / 50)).toFixed(2)}px)`;
  return { right: recuo, left: recuo };
}

/**
 * Funil de forma fixa (trapézios encaixados, do mais largo ao mais estreito),
 * com rótulo e valor dentro de cada etapa e a passagem para a próxima entre os
 * dois blocos, centralizados no card. A nota (`lateral`) vai no rodapé (padrão) ou, com `formato: "card"`, num card à esquerda da etapa ligado por linha pontilhada.
 * Com formato "card" as etapas vão para 30%–90% da largura; com manterCentro: true ficam centralizadas e o card da nota ocupa a margem esquerda.
 * No rodapé, a etapa dela ganha um asterisco no rótulo. `aoLado` fica à direita, com a mesma largura e
 * altura do card do funil (o conteúdo traz o próprio card, ex.: Velocimetro).
 */
export function FunilBarras({
  titulo,
  etapas,
  lateral,
  conversaoTotal,
  aoLado,
  extraCabecalho,
  rotuloNoCanto = false,
  preencherAltura = false,
  rodape,
  fonteDado,
}: {
  titulo: string;
  etapas: EtapaFunil[];
  lateral?: { rotulo: string; texto: string; aoLadoDe: number; formato?: "rodape" | "card"; manterCentro?: boolean };
  conversaoTotal: number | null;
  aoLado?: ReactNode;
  /** Conteúdo extra no cabeçalho, ao lado do título (ex.: abas de origem do Funil SDR). */
  extraCabecalho?: ReactNode;
  /** Rótulo da etapa no canto inferior direito do trapézio e número maior, sozinho no centro (página Funil SDR). */
  rotuloNoCanto?: boolean;
  /**
   * A partir de md o card ocupa a altura do pai e as etapas dividem o espaço que sobra (sem o zoom 1,2),
   * para a página caber na tela sem rolagem (página Funil Evento). O pai precisa ter altura definida.
   */
  preencherAltura?: boolean;
  /** Texto no canto inferior direito do card do funil (ex.: "Inscritos: X" no Funil Evento). */
  rodape?: string;
  /** Origem do dado do card do funil, no canto inferior direito (o `aoLado` traz a dele). */
  fonteDado?: string;
}) {
  const formato = formatoFunil(etapas.length);
  const gargalo = indiceGargalo(
    etapas.map((e) => (e.passagem ? e.passagem.taxa : null)),
  );
  const comoCard = lateral?.formato === "card";
  const deslocar = comoCard && !lateral?.manterCentro;
  const preencher = (classes: string) => (preencherAltura ? ` ${classes}` : "");

  const cardFunil = (
    <div data-funil-card className={`relative glass-panel flex flex-col gap-4 rounded-[24px] p-5${preencher("md:h-full md:min-h-0 md:gap-1.5")}`}>
      <header className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
        <h2 className={`font-display text-[22px] font-bold tracking-tight${preencher(TEXTO_TITULO_SEM_ZOOM)}`}>
          {titulo}
        </h2>
        {extraCabecalho}
        <div
          role="group"
          aria-label="Conversão total do funil"
          className="flex flex-col items-start sm:items-end"
        >
          <span className={`text-[12px] font-semibold uppercase tracking-[0.13em] text-muted${preencher(TEXTO_CONVERSAO_ROTULO_SEM_ZOOM)}`}>
            Conversão total do funil
          </span>
          <span className={`font-display text-[32px] font-extrabold leading-none${preencher(TEXTO_CONVERSAO_VALOR_SEM_ZOOM)}`}>
            {formatarTaxa(conversaoTotal)}
          </span>
        </div>
      </header>
      {/* zoom: etapas 1,2× maiores (ajuste de 19/11/2026); páginas podem sobrescrever via `[&_ol]`. */}
      <ol
        aria-label={titulo}
        className={`flex w-full min-w-0 flex-1 flex-col justify-center [zoom:1.2]${preencher("md:min-h-0 md:[zoom:1]")}`}
      >
        {etapas.map((etapa, i) => {
          const [topo, base] = formato[i];
          const ehGargalo = gargalo === i;
          const temNota = !comoCard && lateral !== undefined && lateral.aoLadoDe === i;
          const notaCard = comoCard && lateral?.aoLadoDe === i;
          const bordaEsquerda = 50 - (topo + base) / 4;

          return (
            <li key={etapa.rotulo} className={`flex flex-col${preencher("md:flex-auto")}`}>
              <div
                data-linha-etapa
                className={`mx-auto w-full max-w-[60%] min-w-[220px]${deslocar ? " sm:ml-[30%] sm:mr-[10%]" : ""}${notaCard ? " relative" : ""}${preencher("md:flex md:min-h-0 md:max-w-[75%] md:flex-1 md:flex-col")}`}
              >
                <div
                  data-segmento
                  data-largura-topo={topo}
                  data-largura-base={base}
                  className={`relative flex flex-col items-center justify-center px-2 text-center text-surface ${rotuloNoCanto ? "min-h-[80px] pb-4" : "min-h-[60px]"}${preencher("md:min-h-[36px] md:flex-1 md:pb-2.5")}`}
                >
                  <TrapezioArredondado topo={topo} base={base} />
                  <span
                    data-rotulo-etapa
                    className={`text-[11px] font-semibold uppercase tracking-[0.06em] opacity-85 sm:tracking-[0.13em] ${rotuloNoCanto ? "absolute bottom-2 order-2 text-right leading-tight" : "relative"}${preencher(TEXTO_ROTULO_SEM_ZOOM)}`}
                    style={
                      rotuloNoCanto
                        ? { ...estiloRotuloNoCanto(base), ...(etapa.notaCanto && { left: "50%" }) }
                        : undefined
                    }
                  >
                    {etapa.rotulo}
                    {temNota && <span data-marca-nota>{MARCA_NOTA}</span>}
                  </span>
                  {etapa.notaCanto && (
                    <span
                      data-nota-canto
                      className={`absolute bottom-2 text-left text-[15.4px] font-semibold leading-tight opacity-85${preencher(TEXTO_NOTA_CANTO_SEM_ZOOM)}`}
                      style={{ left: estiloRotuloNoCanto(base).left, right: "50%" }}
                    >
                      {etapa.notaCanto}
                    </span>
                  )}
                  <span
                    className={`relative font-display font-extrabold leading-none ${rotuloNoCanto ? "text-[40px]" : "text-[24px]"}${preencher(rotuloNoCanto ? TEXTO_VALOR_SEM_ZOOM : "")}`}
                  >
                    {formatarNumero(etapa.valor)}
                  </span>
                </div>
                {notaCard && lateral && (
                  <>
                    <span
                      data-conector
                      aria-hidden
                      className="absolute top-1/2 hidden border-t-2 border-dashed border-border-forte sm:block"
                      style={{ left: -12, right: `${100 - bordaEsquerda}%` }}
                    />
                    <div data-nota-lateral className="mt-2 flex flex-col items-center rounded-[12px] bg-surface-2 px-3 py-1.5 text-center sm:absolute sm:right-[calc(100%+12px)] sm:top-1/2 sm:mt-0 sm:w-max sm:max-w-[calc(50%-12px)] sm:-translate-y-1/2 sm:items-end sm:text-right">
                      <span className={`text-[9.2px] font-semibold uppercase tracking-[0.13em] text-muted${preencher(TEXTO_LATERAL_ROTULO_SEM_ZOOM)}`}>{lateral.rotulo}</span>
                      <span className={`font-display text-[13.3px] font-extrabold${preencher(TEXTO_LATERAL_VALOR_SEM_ZOOM)}`}>{lateral.texto}</span>
                    </div>
                  </>
                )}
              </div>

              {etapa.passagem && (
                <div data-entre-etapas className={`shrink-0 py-1.5${preencher("md:py-[clamp(2px,0.6vh,6px)]")}${deslocar ? " sm:ml-[30%] sm:mr-[10%]" : ""}`}>
                  <div
                    data-passagem
                    data-gargalo={ehGargalo ? "true" : undefined}
                    className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[14px] font-semibold${preencher(TEXTO_PASSAGEM_SEM_ZOOM)} ${
                      ehGargalo ? "text-bad" : "text-muted"
                    }`}
                  >
                    <span>{`↓ ${formatarTaxa(etapa.passagem.taxa)} ${etapa.passagem.texto}`}</span>
                    {ehGargalo && (
                      <span className={`rounded-full bg-bad-bg px-2 py-0.5 text-[11px] uppercase tracking-[0.08em]${preencher(TEXTO_GARGALO_SEM_ZOOM)}`}>
                        maior perda
                      </span>
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {lateral && !comoCard && (
        <footer
          data-nota-rodape
          className={`border-t border-line pt-3 text-[13px] font-semibold text-muted${preencher(TEXTO_NOTA_RODAPE_SEM_ZOOM)}`}
        >
          {MARCA_NOTA} {lateral.rotulo}:{" "}
          <span className="text-fg">{lateral.texto}</span>
        </footer>
      )}
      {rodape && (
        <p data-rodape-funil className={`mt-auto self-end text-right font-display text-[18px] font-bold${preencher(TEXTO_RODAPE_SEM_ZOOM)}`}>
          {rodape}
        </p>
      )}
      <FonteDado fonte={fonteDado} />
    </div>
  );

  if (!aoLado) return cardFunil;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {cardFunil}
      <div data-ao-lado className="grid">
        {aoLado}
      </div>
    </div>
  );
}
