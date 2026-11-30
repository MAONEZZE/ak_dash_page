import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useLocation } from "react-router-dom";
import { AvisoFontes } from "../componentes/AvisoFontes";
import { Avatar } from "../componentes/Avatar";
import { CardEsqueleto } from "../componentes/CardEsqueleto";
import { ProgressBar } from "../componentes/ProgressBar";
import { RankingPodio } from "../componentes/RankingPodio";
import { RodapeAtingimento } from "../componentes/RodapeAtingimento";
import { buscarComercialCloser, buscarComercialSdr, buscarComercialSeller } from "../lib/api";
import { statusDoAtingimento } from "../lib/atingimento";
import { useAtualizacao } from "../lib/atualizacao";
import { formatarNumero, nomeExibicao } from "../lib/formato";
import { useFiltrosAtuais } from "../lib/periodo";
import { useCargosFiltrados } from "../lib/squad";
import { METRICAS_DASHBOARD, type Cargo, type Metrica, type PessoaComercial, type RespostaComercial } from "../lib/tipos-api";

const INTERVALO_AUTO_REFRESH_MS = 60_000;
const DURACAO_DESTAQUE_MS = 2_400;

const VISUAL_CARGO: Record<Cargo, { rotulo: string; classe: string }> = {
  seller: { rotulo: "Seller", classe: "bg-warn-bg text-warn" },
  sdr: { rotulo: "SDR", classe: "bg-ok-bg text-sdr" },
  closer: { rotulo: "Closer", classe: "bg-closer-bg text-closer" },
};

interface EstadoBloco {
  dado: RespostaComercial | null;
  carregando: boolean;
  erro: string | null;
}

const ESTADO_INICIAL: EstadoBloco = { dado: null, carregando: true, erro: null };

interface CargoPessoa {
  cargo: Cargo;
  pessoa: PessoaComercial;
}

/** Mesma pessoa nos dois cargos, num card só. */
interface PessoaTime {
  /** id_user — também é o `id="pessoa-…"` que o destaque por URL (`/time#pessoa-…`) usa. */
  chave: string;
  cargos: CargoPessoa[];
}

interface MetricaCard {
  metrica: Metrica;
  /** `null` = sem meta cadastrada; 0 = métrica aberta. Os dois aparecem com barra azul. */
  meta: number | null;
}

/** Agrupa por id_user: no dash2 a mesma pessoa tem o mesmo id em todos os cargos. Mantém a ordem de primeira aparição. */
function agruparPorPessoa(unidades: CargoPessoa[]): PessoaTime[] {
  const grupos = new Map<string, PessoaTime>();
  for (const u of unidades) {
    const chave = u.pessoa.id_user;
    const grupo = grupos.get(chave);
    if (grupo) grupo.cargos.push(u);
    else grupos.set(chave, { chave, cargos: [u] });
  }
  return [...grupos.values()];
}

function metricasDoCard({ cargo, pessoa }: CargoPessoa): MetricaCard[] {
  return METRICAS_DASHBOARD[cargo].flatMap((chave) =>
    pessoa.metricas
      .filter((m) => m.metrica === chave)
      .map((m) => {
        // Number(): numeric do Postgres pode chegar como string ("0.00") apesar do tipo.
        // Meta 0 = métrica aberta: aparece com valor / 0 e barra azul, só não conta como meta.
        const meta = m.meta_periodo === null ? null : Number(m.meta_periodo);
        return { metrica: m, meta };
      }),
  );
}

function resumo(metricas: MetricaCard[]) {
  const comMeta = metricas.filter((m) => (m.meta ?? 0) > 0);
  return {
    comMeta: comMeta.length,
    verdes: comMeta.filter((m) => statusDoAtingimento(m.metrica.pct_atingimento) === "no_ritmo").length,
    batidas: comMeta.filter((m) => m.metrica.realizado >= (m.meta ?? 0)).length,
  };
}

/** Cargo que o card abre: o primeiro com alguma meta (dupla função pode ter meta num cargo só). */
function indicePadrao(grupo: PessoaTime): number {
  return Math.max(
    0,
    grupo.cargos.findIndex((c) => resumo(metricasDoCard(c)).comMeta > 0),
  );
}

/**
 * Tamanho do conteúdo do card abaixo de 1200px em relação ao desenho original (pedido: 1,8×).
 * No celular (< 640px, alvo iPhone 16) o 1,8× não cabe: lá `--u` é 0,64px, ~1,15× efetivo.
 */
const ESCALA_CONTEUDO = 1.8;

/**
 * Medidas do card em múltiplos de `--u`. Na TV (>1200px) a grade é fixa em 3×2
 * cards por tela (mais de 6 pessoas: a página rola) e `--u` faz o conteúdo
 * crescer até encostar no card. Abaixo disso `--u` é 1px e a página rola.
 *
 * NÃO usar `cqh`/`cqw`/`container-type`: o browser da TV é um Chromium 94, sem
 * container queries — ver tests/compat-navegador-antigo.test.ts.
 */
function u(px: number): string {
  return `calc(var(--u) * ${px * ESCALA_CONTEUDO})`;
}

/**
 * Tamanho natural do conteúdo na TV antes da ESCALA_CONTEUDO: métricas empilhadas em
 * 2 colunas, medido com 4 métricas e nome de pessoa médio, mais uma folga. Nome mais
 * longo corta com reticências.
 */
const ALTURA_CONTEUDO = 316;
const LARGURA_CONTEUDO = 392;
/**
 * Cabeçalho do app (79, com a borda) + paddings do <main> (44) + o gap entre as
 * duas linhas de cards (12) + arredondamento. Se faltar 1px aqui, o <main> ganha
 * barra de rolagem mesmo com tudo cabendo na tela.
 */
const RESERVA_VERTICAL_PX = 136;

const VARIAVEIS_TV = {
  // `/ var(--zoom)`: com o zoom do header, vh/vw também escalam (ver lib/zoom).
  "--card-h": `calc((100vh / var(--zoom, 1) - ${RESERVA_VERTICAL_PX}px) / 2)`,
  "--card-w": "calc((100vw / var(--zoom, 1) - 72px) / 3)",
  "--u-tv": `min(calc(var(--card-h) / ${ALTURA_CONTEUDO * ESCALA_CONTEUDO}), calc(var(--card-w) / ${LARGURA_CONTEUDO * ESCALA_CONTEUDO}))`,
} as CSSProperties;

function AnelVerde({ verdes, comMeta }: { verdes: number; comMeta: number }) {
  const raio = 26;
  const circunferencia = 2 * Math.PI * raio;
  const preenchido = comMeta > 0 ? (verdes / comMeta) * circunferencia : 0;
  return (
    <div role="img" aria-label={`${verdes} de ${comMeta} metas no verde`} className="relative shrink-0" style={{ width: u(60), height: u(60) }}>
      <svg viewBox="0 0 60 60" className="h-full w-full" aria-hidden>
        <circle cx={30} cy={30} r={raio} fill="none" strokeWidth={6} className="stroke-track" />
        {preenchido > 0 && (
          <circle
            cx={30}
            cy={30}
            r={raio}
            fill="none"
            strokeWidth={6}
            strokeLinecap="round"
            strokeDasharray={`${preenchido} ${circunferencia}`}
            transform="rotate(-90 30 30)"
            className="stroke-brand"
          />
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-display font-extrabold leading-none" style={{ fontSize: u(16) }}>
        {verdes}/{comMeta}
      </span>
    </div>
  );
}

/** Na TV cada métrica empilha (nome, valor, barra, Falta, %): fica estreita e o conteúdo pode crescer mais. */
function LinhaMetrica({ metrica, meta }: MetricaCard) {
  return (
    <div role="group" aria-label={metrica.nome_exibicao} className="flex min-w-0 flex-col" style={{ gap: u(6) }}>
      <div className="flex items-baseline justify-between gap-3 min-[1201px]:flex-col min-[1201px]:items-start min-[1201px]:gap-1">
        <span className="truncate font-semibold uppercase leading-tight tracking-[0.06em] text-muted" style={{ fontSize: u(12) }}>
          {metrica.nome_exibicao}
        </span>
        <span className="shrink-0 font-display font-extrabold leading-none tracking-tight" style={{ fontSize: u(17) }}>
          {formatarNumero(metrica.realizado)}
          <span className="text-muted"> / {formatarNumero(meta ?? 0)}</span>
        </span>
      </div>
      <ProgressBar valor={metrica.realizado} meta={meta ?? 0} status={meta ? statusDoAtingimento(metrica.pct_atingimento) : "sem_meta"} altura="h-[calc(var(--u)*10)]" />
      <RodapeAtingimento
        meta={meta}
        pct={metrica.pct_atingimento}
        faltaFolga={metrica.falta_folga}
        className="min-[1201px]:flex-col min-[1201px]:items-start min-[1201px]:gap-0.5"
        style={{ fontSize: u(12) }}
      />
    </div>
  );
}

function CardPessoaTime({
  grupo,
  indiceAtivo,
  aoTrocarCargo,
  metricas,
  destacado,
}: {
  grupo: PessoaTime;
  indiceAtivo: number;
  aoTrocarCargo: (indice: number) => void;
  metricas: MetricaCard[];
  destacado: boolean;
}) {
  const { cargos } = grupo;
  const { pessoa, cargo } = cargos[indiceAtivo];
  const nome = nomeExibicao(pessoa.nome, pessoa.email);
  // A conta de um cargo pode não ter foto cadastrada: usa a do outro.
  const imagemUrl = pessoa.imagem_url ?? cargos.find((c) => c.pessoa.imagem_url)?.pessoa.imagem_url ?? null;
  const { comMeta, verdes, batidas } = resumo(metricas);
  const chipCargo = "rounded-full px-2 py-0.5 font-bold uppercase leading-none tracking-[0.08em]";

  return (
    <article
      id={`pessoa-${grupo.chave}`}
      aria-label={nome}
      className={`glass-panel flex min-w-0 flex-col rounded-[24px] min-[1201px]:min-h-0 min-[1201px]:overflow-hidden ${destacado ? "destaque-temporario" : ""}`}
      style={{ gap: u(16), padding: u(18) }}
    >
      <div className="flex items-center" style={{ gap: u(14) }}>
        <Avatar nome={nome} imagemUrl={imagemUrl} tamanho={u(64)} />
        <div className="flex min-w-0 flex-1 flex-col" style={{ gap: u(5) }}>
          <div className="flex min-w-0 flex-wrap items-center min-[1201px]:flex-nowrap" style={{ gap: u(8) }}>
            <span className="truncate font-display font-extrabold leading-none tracking-tight" style={{ fontSize: u(21) }}>
              {nome}
            </span>
            {cargos.length > 1 ? (
              <div role="group" aria-label="Cargo" className="flex shrink-0 gap-1 rounded-full border border-line p-0.5">
                {cargos.map((c, i) => (
                  <button
                    key={c.cargo}
                    type="button"
                    aria-pressed={i === indiceAtivo}
                    onClick={() => aoTrocarCargo(i)}
                    className={`${chipCargo} ${i === indiceAtivo ? VISUAL_CARGO[c.cargo].classe : "text-muted"}`}
                    style={{ fontSize: u(11) }}
                  >
                    {VISUAL_CARGO[c.cargo].rotulo}
                  </button>
                ))}
              </div>
            ) : (
              <span className={`shrink-0 ${chipCargo} ${VISUAL_CARGO[cargo].classe}`} style={{ fontSize: u(11) }}>
                {VISUAL_CARGO[cargo].rotulo}
              </span>
            )}
          </div>
          <span className="truncate text-muted max-sm:whitespace-normal" style={{ fontSize: u(13) }}>
            {batidas} {batidas === 1 ? "meta batida" : "metas batidas"} · {verdes} no verde
          </span>
        </div>
        <AnelVerde verdes={verdes} comMeta={comMeta} />
      </div>
      {/* Na TV: duas colunas (o card tem mais largura que altura) e a sobra de altura vai entre as linhas. */}
      <div className="grid grid-cols-1 min-[1201px]:flex-1 min-[1201px]:grid-cols-2 min-[1201px]:content-around" style={{ columnGap: u(20), rowGap: u(14) }}>
        {metricas.map((m) => (
          <LinhaMetrica key={m.metrica.metrica} {...m} />
        ))}
      </div>
    </article>
  );
}

/** Rola até o card de `#pessoa-…` (destaque por URL, `/time#pessoa-…`) e devolve a chave a destacar por ~2,4s. */
function useDestaqueDoHash(chavesRenderizadas: string): string | null {
  const { hash } = useLocation();
  const hashTratado = useRef<string | null>(null);
  const [destacado, setDestacado] = useState<string | null>(null);

  useEffect(() => {
    if (!hash) {
      hashTratado.current = null;
      return;
    }
    if (hashTratado.current === hash) return;
    const id = decodeURIComponent(hash.slice(1));
    const el = document.getElementById(id);
    if (!el) return;
    hashTratado.current = hash;
    const reduzir = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView(reduzir ? { block: "center" } : { block: "center", behavior: "smooth" });
    setDestacado(id.replace(/^pessoa-/, ""));
  }, [hash, chavesRenderizadas]);

  useEffect(() => {
    if (!destacado) return;
    const timer = setTimeout(() => setDestacado(null), DURACAO_DESTAQUE_MS);
    return () => clearTimeout(timer);
  }, [destacado]);

  return destacado;
}

export function Time() {
  const { granularidade, periodo } = useFiltrosAtuais();
  const [seller, setSeller] = useState<EstadoBloco>(ESTADO_INICIAL);
  const [sdr, setSdr] = useState<EstadoBloco>(ESTADO_INICIAL);
  const [closer, setCloser] = useState<EstadoBloco>(ESTADO_INICIAL);
  const cargosFiltrados = useCargosFiltrados();
  const [atualizadoEm, setAtualizadoEm] = useState<Date>(new Date());
  const [atualizando, setAtualizando] = useState(false);
  /** Cargo escolhido no toggle de quem tem dupla função, por chave da pessoa. */
  const [cargoEscolhido, setCargoEscolhido] = useState<Record<string, number>>({});
  const { registrar } = useAtualizacao();

  const carregar = useCallback(async () => {
    setAtualizando(true);
    setSeller((atual) => ({ ...atual, carregando: true }));
    setSdr((atual) => ({ ...atual, carregando: true }));
    setCloser((atual) => ({ ...atual, carregando: true }));

    const params = { granularidade, periodo };

    // Mesmo contrato da Comercial: refresh que falhou mantém o `dado` anterior.
    await Promise.all([
      buscarComercialSeller(params)
        .then((dado) => setSeller({ dado, carregando: false, erro: null }))
        .catch((erro: unknown) =>
          setSeller((atual) => ({
            ...atual,
            carregando: false,
            erro: erro instanceof Error ? erro.message : "Falha ao carregar Sellers.",
          })),
        ),
      buscarComercialSdr(params)
        .then((dado) => setSdr({ dado, carregando: false, erro: null }))
        .catch((erro: unknown) =>
          setSdr((atual) => ({
            ...atual,
            carregando: false,
            erro: erro instanceof Error ? erro.message : "Falha ao carregar SDRs.",
          })),
        ),
      buscarComercialCloser(params)
        .then((dado) => setCloser({ dado, carregando: false, erro: null }))
        .catch((erro: unknown) =>
          setCloser((atual) => ({
            ...atual,
            carregando: false,
            erro: erro instanceof Error ? erro.message : "Falha ao carregar Closers.",
          })),
        ),
    ]);

    setAtualizadoEm(new Date());
    setAtualizando(false);
  }, [granularidade, periodo]);

  useEffect(() => {
    carregar();
    const id = setInterval(carregar, INTERVALO_AUTO_REFRESH_MS);
    return () => clearInterval(id);
  }, [carregar]);

  const diasUteis = sdr.dado?.dias_uteis ?? closer.dado?.dias_uteis ?? seller.dado?.dias_uteis;

  useEffect(() => {
    registrar({ atualizadoEm, atualizando, aoAtualizar: carregar, diasUteis });
    return () => registrar({ atualizadoEm: null, atualizando: false, aoAtualizar: null });
  }, [atualizadoEm, atualizando, carregar, registrar, diasUteis]);

  const unidades: CargoPessoa[] = [
    ...(sdr.dado?.pessoas.map((pessoa) => ({ cargo: "sdr" as const, pessoa })) ?? []),
    ...(closer.dado?.pessoas.map((pessoa) => ({ cargo: "closer" as const, pessoa })) ?? []),
    ...(seller.dado?.pessoas.map((pessoa) => ({ cargo: "seller" as const, pessoa })) ?? []),
  ];
  const grupos = agruparPorPessoa(unidades.filter((u) => cargosFiltrados.includes(u.cargo)));
  const cards = grupos
    .map((grupo) => {
      const indiceAtivo = Math.min(cargoEscolhido[grupo.chave] ?? indicePadrao(grupo), grupo.cargos.length - 1);
      const metricas = metricasDoCard(grupo.cargos[indiceAtivo]);
      const { comMeta, verdes } = resumo(metricas);
      return { grupo, indiceAtivo, metricas, proporcao: comMeta > 0 ? verdes / comMeta : -1 };
    })
    .sort((a, b) => b.proporcao - a.proporcao);
  const pessoasPorCargo: Record<Cargo, PessoaComercial[]> = {
    seller: seller.dado?.pessoas ?? [],
    sdr: sdr.dado?.pessoas ?? [],
    closer: closer.dado?.pessoas ?? [],
  };

  const destacado = useDestaqueDoHash(cards.map((c) => c.grupo.chave).join(","));

  const carregando = (seller.carregando || sdr.carregando || closer.carregando) && !seller.dado && !sdr.dado && !closer.dado;
  const erro = !seller.dado && !sdr.dado && !closer.dado ? (sdr.erro ?? closer.erro ?? seller.erro) : null;

  if (carregando) {
    return (
      <div className="grid grid-cols-1 gap-3 min-[761px]:grid-cols-2 min-[1201px]:h-full min-[1201px]:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <CardEsqueleto key={i} className="min-h-[320px]" />
        ))}
      </div>
    );
  }

  if (erro) {
    return (
      <p className="text-xl text-muted" role="alert">
        {erro}
      </p>
    );
  }

  return (
    <div
      className="flex flex-col gap-3 [--u:1px] max-sm:[--u:0.64px] min-[1201px]:[--u:var(--u-tv)]"
      style={VARIAVEIS_TV}
    >
      <AvisoFontes avisos={[...(seller.dado?.avisos ?? []), ...(sdr.dado?.avisos ?? []), ...(closer.dado?.avisos ?? [])]} />
      {grupos.length === 0 && <p className="text-xl text-muted">Nenhuma pessoa com dado lançado neste período.</p>}
      <div className="grid grid-cols-1 gap-3 min-[1201px]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] min-[1201px]:items-start">
        {cards.length > 0 && (
          <section
            aria-label="Time"
            className="grid grid-cols-1 gap-3 min-[761px]:grid-cols-2 min-[1201px]:auto-rows-[var(--card-h)] min-[1201px]:grid-cols-2"
          >
            {cards.map(({ grupo, indiceAtivo, metricas }) => (
              <CardPessoaTime
                key={grupo.chave}
                grupo={grupo}
                indiceAtivo={indiceAtivo}
                metricas={metricas}
                destacado={destacado === grupo.chave}
                aoTrocarCargo={(i) => setCargoEscolhido((atual) => ({ ...atual, [grupo.chave]: i }))}
              />
            ))}
          </section>
        )}
        {/* Ranking sozinho fica do tamanho de um card de pessoa; dois ou três dividem a altura das duas linhas. */}
        <aside
          aria-label="Rankings do time"
          className={`flex flex-col gap-3 min-[1201px]:sticky min-[1201px]:top-0 min-[1201px]:min-h-0 ${
            cargosFiltrados.length === 1 ? "min-[1201px]:h-[var(--card-h)]" : "min-[1201px]:h-[calc(var(--card-h)*2+12px)]"
          }`}
        >
          {cargosFiltrados.map((cargo) => (
            <RankingPodio key={cargo} cargo={cargo} pessoas={pessoasPorCargo[cargo]} />
          ))}
        </aside>
      </div>
    </div>
  );
}
