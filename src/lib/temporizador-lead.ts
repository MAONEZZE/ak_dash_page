/** Temporizador de 5 minutos de cada oportunidade nova na /sdr (2ª página do card do ranking). */

/** Prazo de cada lead novo: o temporizador conta 5 minutos desde a criação do negócio. */
export const PRAZO_LEAD_MS = 5 * 60_000;
export type FaseLead = "verde" | "amarelo" | "vermelho" | "estourado";

/** 5→4 min verde (pisca lento), 4→3 amarelo (mais rápido), 3→0 vermelho (bem rápido), depois estourado (parado). */
export function faseDoLead(restanteMs: number): FaseLead {
  if (restanteMs <= 0) return "estourado";
  if (restanteMs > 4 * 60_000) return "verde";
  if (restanteMs > 3 * 60_000) return "amarelo";
  return "vermelho";
}

/** mm:ss arredondado pra cima: começa em 05:00 e só mostra 00:00 quando estoura. */
export function formatarRestante(restanteMs: number): string {
  const segundos = Math.max(0, Math.ceil(restanteMs / 1000));
  return `${String(Math.floor(segundos / 60)).padStart(2, "0")}:${String(segundos % 60).padStart(2, "0")}`;
}
