/**
 * Cálculos da página Financeiro sobre as notas das abas NFS (ver docs/plans/financeiro-nfs.md).
 * Tudo pelo mês da aba (decisão de 30/11/2026): faturamento = soma do valor_venda, receita = soma do
 * valor_pago, nº de vendas = linhas da aba. Faturamento é null quando nenhuma nota do recorte tem
 * valor_venda (as abas de jul–out/2026 não têm a coluna).
 */
import type { NotaFinanceiro } from "./tipos-api";

/** Meses AAAA-MM tocados por `inicio..fim` (AAAA-MM-DD), na ordem, cruzando a virada do ano se preciso. */
export function mesesDoPeriodo(inicio: string, fim: string): string[] {
  const meses: string[] = [];
  let ano = Number(inicio.slice(0, 4));
  let mes = Number(inicio.slice(5, 7));
  const anoFim = Number(fim.slice(0, 4));
  const mesFim = Number(fim.slice(5, 7));

  while (ano < anoFim || (ano === anoFim && mes <= mesFim)) {
    meses.push(`${ano}-${String(mes).padStart(2, "0")}`);
    mes += 1;
    if (mes > 12) {
      mes = 1;
      ano += 1;
    }
  }

  return meses;
}

function notasDosMeses(notas: NotaFinanceiro[], inicio: string, fim: string): NotaFinanceiro[] {
  const meses = new Set(mesesDoPeriodo(inicio, fim));
  return notas.filter((n) => meses.has(n.mes));
}

/** Soma do valor_venda; null quando nenhuma nota tem o valor. */
function somaVenda(notas: NotaFinanceiro[]): number | null {
  const comVenda = notas.filter((n) => n.valor_venda !== null);
  return comVenda.length === 0 ? null : comVenda.reduce((acc, n) => acc + n.valor_venda!, 0);
}

export interface TotaisFinanceiro {
  faturamento: number | null;
  vendas: number;
  ticketMedio: number | null;
  receita: number;
  receitaComercial: number;
  receitaBase: number;
  receitaSemCategoria: number;
}

export function totaisDoPeriodo(notas: NotaFinanceiro[], inicio: string, fim: string): TotaisFinanceiro {
  const doPeriodo = notasDosMeses(notas, inicio, fim);
  const faturamento = somaVenda(doPeriodo);
  const vendas = doPeriodo.length;
  const somaPago = (filtro: (n: NotaFinanceiro) => boolean) => doPeriodo.filter(filtro).reduce((acc, n) => acc + n.valor_pago, 0);

  return {
    faturamento,
    vendas,
    ticketMedio: faturamento !== null && vendas > 0 ? faturamento / vendas : null,
    receita: somaPago(() => true),
    receitaComercial: somaPago((n) => n.categoria === "venda nova"),
    receitaBase: somaPago((n) => n.categoria === "mensalidade cliente" || n.categoria === "upsell"),
    receitaSemCategoria: somaPago((n) => n.categoria === null),
  };
}

export type PontoSerieMensal = { mes: string } & TotaisFinanceiro;

export function serieMensal(notas: NotaFinanceiro[], ano: string): PontoSerieMensal[] {
  const pontos: PontoSerieMensal[] = [];
  for (let m = 1; m <= 12; m++) {
    const mes = `${ano}-${String(m).padStart(2, "0")}`;
    pontos.push({ mes, ...totaisDoPeriodo(notas, `${mes}-01`, `${mes}-31`) });
  }
  return pontos;
}

export function totalSerie(pontos: PontoSerieMensal[]): PontoSerieMensal {
  const soma = (lista: PontoSerieMensal[], campo: "receita" | "receitaComercial" | "receitaBase" | "receitaSemCategoria" | "vendas") =>
    lista.reduce((acc, p) => acc + p[campo], 0);
  // O ticket do total só olha os meses com faturamento: linha de mês sem Valor da venda não entra no divisor.
  const comFaturamento = pontos.filter((p) => p.faturamento !== null);
  const faturamento = comFaturamento.length === 0 ? null : comFaturamento.reduce((acc, p) => acc + p.faturamento!, 0);
  const vendasComFaturamento = soma(comFaturamento, "vendas");
  return {
    mes: "total",
    faturamento,
    receita: soma(pontos, "receita"),
    receitaComercial: soma(pontos, "receitaComercial"),
    receitaBase: soma(pontos, "receitaBase"),
    receitaSemCategoria: soma(pontos, "receitaSemCategoria"),
    vendas: soma(pontos, "vendas"),
    ticketMedio: faturamento !== null && vendasComFaturamento > 0 ? faturamento / vendasComFaturamento : null,
  };
}

/**
 * Acumulado do ano: faturamento e liquidado a partir do primeiro mês do ano com Valor da venda
 * (nov/2026 hoje), para os dois números cobrirem o mesmo período. `desde` é esse mês (AAAA-MM).
 */
export function acumuladoDoAno(notas: NotaFinanceiro[], ano: string): { desde: string | null; faturamento: number | null; receita: number | null } {
  const desde = serieMensal(notas, ano).find((p) => p.faturamento !== null)?.mes ?? null;
  if (desde === null) return { desde: null, faturamento: null, receita: null };
  const t = totaisDoPeriodo(notas, `${desde}-01`, `${ano}-12-31`);
  return { desde, faturamento: t.faturamento, receita: t.receita };
}

export interface LinhaAgrupada {
  chave: string;
  rotulo: string;
  vendas: number;
  faturamento: number;
  receita: number;
}

export interface ItemCanonico {
  chave: string;
  rotulo: string;
}

export const CANAIS_CANONICOS: ItemCanonico[] = ["LinkedIn", "Indicação", "Instagram", "Evento", "Cliente"].map((c) => ({ chave: c, rotulo: c }));

function linhaVazia(chave: string, rotulo: string): LinhaAgrupada {
  return { chave, rotulo, vendas: 0, faturamento: 0, receita: 0 };
}

/** Agrupa contribuições já resolvidas. Canônicos saem sempre na frente, na ordem dada, mesmo zerados; chave fora da lista é anexada no fim, na ordem em que aparece, só se `aceitarExtras`. */
function agrupar(canonicos: ItemCanonico[], contribuicoes: LinhaAgrupada[], aceitarExtras: boolean): LinhaAgrupada[] {
  const porChave = new Map<string, LinhaAgrupada>();
  for (const item of canonicos) porChave.set(item.chave, linhaVazia(item.chave, item.rotulo));

  const extras: string[] = [];
  for (const c of contribuicoes) {
    let linha = porChave.get(c.chave);
    if (!linha) {
      if (!aceitarExtras) continue;
      linha = linhaVazia(c.chave, c.rotulo);
      porChave.set(c.chave, linha);
      extras.push(c.chave);
    }
    linha.vendas += c.vendas;
    linha.faturamento += c.faturamento;
    linha.receita += c.receita;
  }

  return [...canonicos.map((c) => porChave.get(c.chave)!), ...extras.map((chave) => porChave.get(chave)!)];
}

/** Por canal: notas das abas dos meses de `inicio..fim`; faturamento e nº de linhas. */
export function agruparPorCanal(notas: NotaFinanceiro[], inicio: string, fim: string): LinhaAgrupada[] {
  const contribuicoes = notasDosMeses(notas, inicio, fim).map((n) => ({
    chave: n.canal ?? "__sem_canal__",
    rotulo: n.canal ?? "Sem canal",
    vendas: 1,
    faturamento: n.valor_venda ?? 0,
    receita: 0,
  }));
  return agrupar(CANAIS_CANONICOS, contribuicoes, true);
}

export const FORMAS_CANONICAS: ItemCanonico[] = ["PIX", "Cartão", "Boleto"].map((c) => ({ chave: c, rotulo: c }));

/** Por forma de pagamento: receita (valor_pago) das notas cujo mês da aba cai em `inicio..fim`. "Outros" só aparece com valor. */
export function agruparPorForma(notas: NotaFinanceiro[], inicio: string, fim: string): LinhaAgrupada[] {
  const contribuicoes = notasDosMeses(notas, inicio, fim).map((n) => ({
    chave: n.forma_pagamento,
    rotulo: n.forma_pagamento,
    vendas: 0,
    faturamento: 0,
    receita: n.valor_pago,
  }));
  return agrupar(FORMAS_CANONICAS, contribuicoes, true).filter((l) => !(l.chave === "Outros" && l.receita === 0));
}

export const PRODUTOS_CANONICOS: ItemCanonico[] = ["Ativação", "Tração", "Aceleração", "The Green House"].map((c) => ({ chave: c, rotulo: c }));

/** Por produto, pelo mês da aba: faturamento, nº de linhas e receita. Só os produtos canônicos saem; notas sem produto são ignoradas. */
export function agruparPorProduto(notas: NotaFinanceiro[], inicio: string, fim: string): LinhaAgrupada[] {
  const contribuicoes = notasDosMeses(notas, inicio, fim).flatMap((n) =>
    n.produto === null ? [] : [{ chave: n.produto, rotulo: n.produto, vendas: 1, faturamento: n.valor_venda ?? 0, receita: n.valor_pago }],
  );
  return agrupar(PRODUTOS_CANONICOS, contribuicoes, false);
}

export function totalDeLinhas(linhas: LinhaAgrupada[]): LinhaAgrupada {
  return linhas.reduce(
    (acc, l) => ({ ...acc, vendas: acc.vendas + l.vendas, faturamento: acc.faturamento + l.faturamento, receita: acc.receita + l.receita }),
    { chave: "__total__", rotulo: "Total", vendas: 0, faturamento: 0, receita: 0 },
  );
}

/**
 * Teto do eixo Y dos gráficos de linha: `piso` quando nenhum valor o
 * ultrapassa, senão o próximo múltiplo de `multiplo` acima do maior valor —
 * "teto elástico" (ver GraficoLinhasFinanceiro).
 */
export function tetoElastico(valores: number[], piso: number, multiplo: number): number {
  const max = Math.max(0, ...valores);
  if (max <= piso) return piso;
  return Math.ceil(max / multiplo) * multiplo;
}
