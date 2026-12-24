/**
 * Foto (em public/fotos/) de cada conta dos funis, pelo nome que vem do BFF em minúsculas.
 * A mesma pessoa pode ter apelido diferente por canal (Mariana no LinkedIn, Mary no Instagram).
 */
const ARQUIVOS: Record<string, string> = {
  jonathan: "jonathan.jpeg",
  alex: "alex.jpeg",
  mariana: "mariana.jpeg",
  mary: "mariana.jpeg",
  jennifer: "jennifer.jpeg",
  akeel: "akeel.jpeg",
};

/** Caminho local da foto da conta; `null` quando a conta não tem foto mapeada (o Avatar cai na inicial). */
export function fotoConta(nome: string): string | null {
  const arquivo = ARQUIVOS[nome.trim().toLowerCase()];
  return arquivo ? `/fotos/${arquivo}` : null;
}
