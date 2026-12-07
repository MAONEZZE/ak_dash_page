import { useCallback, useEffect, useMemo, useState } from "react";
import { AvisoFontes } from "../componentes/AvisoFontes";
import { CardEsqueleto } from "../componentes/CardEsqueleto";
import { RankingMeta, type RecordeExibido } from "../componentes/RankingMeta";
import { buscarPaginaSeller } from "../lib/api";
import { useAtualizacao } from "../lib/atualizacao";
import { useFiltrosAtuais } from "../lib/periodo";
import { useSomDeRanking } from "../lib/som";
import { plin } from "../lib/som-audio";
import type { RespostaPaginaSeller } from "../lib/tipos-api";

const INTERVALO_AUTO_REFRESH_MS = 60_000;

const tocarPlinSeller = () => plin("seller");

interface EstadoSeller {
  dado: RespostaPaginaSeller | null;
  carregando: boolean;
  erro: string | null;
}

export function Seller() {
  const { granularidade, periodo } = useFiltrosAtuais();
  const [estado, setEstado] = useState<EstadoSeller>({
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
    await buscarPaginaSeller({ granularidade, periodo })
      .then((dado) => setEstado({ dado, carregando: false, erro: null }))
      .catch((erro: unknown) =>
        setEstado((atual) => ({
          ...atual,
          carregando: false,
          erro:
            erro instanceof Error
              ? erro.message
              : "Falha ao carregar a página de Seller.",
        })),
      );
    setAtualizadoEm(new Date());
    setAtualizando(false);
  }, [granularidade, periodo]);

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

  const { dado, erro } = estado;

  const itensSom = useMemo(
    () => estado.dado?.sellers.map((s) => ({ id: s.id_user, valor: s.numeros_captados })),
    [estado.dado],
  );
  // Trocar o filtro remonta a página (<Routes key> no App), então a troca não toca som; chave fixa.
  useSomDeRanking(itensSom, "", tocarPlinSeller);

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
  const pessoaDoRecorde = dia && dado.sellers.find((s) => s.id_user === dia.id_user);
  const recordeDia: RecordeExibido | null =
    dia && pessoaDoRecorde ? { nome: pessoaDoRecorde.nome, imagemUrl: pessoaDoRecorde.imagem_url, valor: dia.valor } : null;

  return (
    <>
      <AvisoFontes avisos={dado.avisos} />
      <div data-pagina="seller" className="flex flex-col md:h-full md:min-h-0 md:overflow-hidden">
        <RankingMeta
          titulo="Ranking Seller — Números captados"
          rotuloLista="Ranking Seller"
          itens={dado.sellers.map((s) => ({
            id: s.id_user,
            nome: s.nome,
            valor: s.numeros_captados,
            valorHoje: s.numeros_captados_hoje,
            meta: s.meta,
            imagemUrl: s.imagem_url,
          }))}
          janela={{ inicio: dado.periodo.inicio, fim: dado.periodo.fim }}
          diasUteis={dado.dias_uteis ?? { decorridos: 0, total: 0 }}
          unidade={{ singular: "número", plural: "números" }}
          legendaHoje="Números de hoje"
          vazio="Nenhum seller ativo."
          ote100={dado.ote_100}
          recordeDia={recordeDia}
          fonteDado="Pipedrive"
        />
      </div>
    </>
  );
}
