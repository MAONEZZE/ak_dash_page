import { useCallback, useEffect, useMemo, useState } from "react";
import { AvisoFontes } from "../componentes/AvisoFontes";
import { CardEsqueleto } from "../componentes/CardEsqueleto";
import { CarrosselCard } from "../componentes/CarrosselCard";
import { OportunidadesDoDia } from "../componentes/OportunidadesDoDia";
import { RankingMeta, type RecordeExibido } from "../componentes/RankingMeta";
import { useEventoSelecionado } from "../componentes/PillEvento";
import { buscarOportunidadesSdr, buscarPaginaSdr } from "../lib/api";
import { useAtualizacao } from "../lib/atualizacao";
import { formatarNumero } from "../lib/formato";
import { useFiltrosAtuais } from "../lib/periodo";
import { useSomDeRanking } from "../lib/som";
import { tocarArquivo } from "../lib/som-audio";
import type { OportunidadeSdr, RespostaPaginaSdr } from "../lib/tipos-api";

const INTERVALO_AUTO_REFRESH_MS = 60_000;
// Oportunidades do dia: lead novo tem 5 minutos, então a lista atualiza bem mais vezes que o ranking.
const INTERVALO_OPORTUNIDADES_MS = 20_000;

const tocarInscrito = () => tocarArquivo("inscrito");

interface EstadoSdr {
  dado: RespostaPaginaSdr | null;
  carregando: boolean;
  erro: string | null;
}

export function Sdr() {
  const { granularidade, periodo } = useFiltrosAtuais();
  const evento = useEventoSelecionado();
  const [estado, setEstado] = useState<EstadoSdr>({
    dado: null,
    carregando: true,
    erro: null,
  });
  const [atualizadoEm, setAtualizadoEm] = useState<Date>(new Date());
  const [atualizando, setAtualizando] = useState(false);
  const { registrar } = useAtualizacao();

  // No `catch`, mantém o `dado` já carregado: um refresh que falhou não apaga a tela.
  const carregar = useCallback(async () => {
    setAtualizando(true);
    setEstado((atual) => ({ ...atual, carregando: true }));
    await buscarPaginaSdr({ granularidade, periodo, evento })
      .then((dado) => setEstado({ dado, carregando: false, erro: null }))
      .catch((erro: unknown) =>
        setEstado((atual) => ({
          ...atual,
          carregando: false,
          erro:
            erro instanceof Error
              ? erro.message
              : "Falha ao carregar a página de SDR.",
        })),
      );
    setAtualizadoEm(new Date());
    setAtualizando(false);
  }, [granularidade, periodo, evento]);

  useEffect(() => {
    carregar();
    const id = setInterval(carregar, INTERVALO_AUTO_REFRESH_MS);
    return () => clearInterval(id);
  }, [carregar]);

  // Header vive fora da árvore desta página (App.tsx): repassa o "Atualizar".
  useEffect(() => {
    registrar({ atualizadoEm, atualizando, aoAtualizar: carregar });
    return () =>
      registrar({ atualizadoEm: null, atualizando: false, aoAtualizar: null });
  }, [atualizadoEm, atualizando, carregar, registrar]);

  // 2ª página do card do ranking. Falha no refresh mantém a lista anterior (o aviso do Pipedrive vem em `avisos`).
  const [oportunidades, setOportunidades] = useState<OportunidadeSdr[] | null>(null);
  const [avisosOportunidades, setAvisosOportunidades] = useState<string[]>([]);
  const [diferencaRelogioMs, setDiferencaRelogioMs] = useState(0);
  useEffect(() => {
    let ativo = true;
    const carregarOportunidades = () =>
      buscarOportunidadesSdr()
        .then((r) => {
          if (!ativo) return;
          setOportunidades(r.oportunidades);
          setAvisosOportunidades(r.avisos);
          const servidor = Date.parse(r.agora);
          if (Number.isFinite(servidor)) setDiferencaRelogioMs(servidor - Date.now());
        })
        .catch(() => {
          if (ativo) setOportunidades((atual) => atual ?? []);
        });
    carregarOportunidades();
    const id = setInterval(carregarOportunidades, INTERVALO_OPORTUNIDADES_MS);
    return () => {
      ativo = false;
      clearInterval(id);
    };
  }, []);

  const { dado, erro } = estado;

  const itensSom = useMemo(
    () => estado.dado?.sdrs.map((s) => ({ id: s.id_user, valor: s.ranking_mes.inscricoes })),
    [estado.dado],
  );
  useSomDeRanking(itensSom, estado.dado?.evento?.id ?? "", tocarInscrito);

  if (!dado) {
    return erro ? (
      <p className="text-xl text-muted" role="alert">
        {erro}
      </p>
    ) : (
      <div className="flex flex-col gap-6">
        <CardEsqueleto className="min-h-[280px]" />
        <CardEsqueleto className="min-h-[240px]" />
      </div>
    );
  }

  // Backend sem recordes (deploy atrasado): sem recorde em vez de tela branca.
  const dia = dado.recordes?.dia ?? null;
  const pessoaDoRecorde = dia && dado.sdrs.find((s) => s.id_user === dia.id_user);
  const recordeDia: RecordeExibido | null =
    dia && pessoaDoRecorde ? { nome: pessoaDoRecorde.nome, imagemUrl: pessoaDoRecorde.imagem_url, valor: dia.valor } : null;

  return (
    <>
      <AvisoFontes avisos={[...new Set([...dado.avisos, ...avisosOportunidades])]} />
      <div data-pagina="sdr" className="flex flex-col md:h-full md:min-h-0 md:overflow-hidden">
        <CarrosselCard
          rotulos={["Ranking SDR", "Oportunidades novas de hoje"]}
          paginas={[
            <RankingMeta
              key="ranking"
              titulo="Ranking SDR — Inscritos gerados"
              rotuloLista="Ranking SDR"
              itens={dado.sdrs.map((s) => ({
                id: s.id_user,
                nome: s.nome,
                imagemUrl: s.imagem_url,
                valor: s.ranking_mes.inscricoes,
                valorHoje: s.ranking_mes.inscricoes_hoje,
                meta: s.ranking_mes.meta,
              }))}
              janela={dado.janela_meta ?? dado.mes_ranking}
              diasUteis={dado.dias_uteis ?? { decorridos: 0, total: 0 }}
              unidade={{ singular: "inscrição", plural: "inscrições" }}
              legendaHoje="Inscrições de hoje"
              badge={dado.inscritos_sed_mes !== null ? `${formatarNumero(dado.inscritos_sed_mes)} inscritos` : null}
              vazio="Nenhum SDR ativo."
              ote100={dado.ote_100}
              recordeDia={recordeDia}
              fonteDado="Planilha SDRs · inscritos do evento: SED"
            />,
            <OportunidadesDoDia key="oportunidades" oportunidades={oportunidades} diferencaRelogioMs={diferencaRelogioMs} />,
          ]}
        />
      </div>
    </>
  );
}
