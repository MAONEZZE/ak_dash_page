/**
 * Origem do dado do card (ex.: "Pipedrive", "Planilha SDRs"), no canto inferior direito.
 * Fica no respiro do padding do card (absoluto): o card que a usa precisa ser `relative`.
 * `noFluxo`: no fim do conteúdo, alinhada à direita — para card com rolagem própria (RankingMeta),
 * onde o absoluto rolaria junto e cobriria a lista; letra maior, na escala da página de TV.
 */
export function FonteDado({ fonte, noFluxo = false }: { fonte: string | undefined; noFluxo?: boolean }) {
  if (!fonte) return null;
  return (
    <p
      data-fonte-dado
      className={`pointer-events-none whitespace-nowrap font-semibold leading-none text-muted opacity-80 ${
        noFluxo ? "mt-auto self-end pt-3 text-[16px]" : "absolute bottom-1.5 right-4 text-[11px]"
      }`}
    >
      Fonte: {fonte}
    </p>
  );
}
