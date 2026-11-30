/**
 * Fallbacks para `clamp()`, `min()` e `max()`.
 *
 * O Chrome 66 não tem essas funções (chegaram no 79). Declaração com função
 * desconhecida é descartada, então a medida some. Para cada declaração que usa
 * uma delas, a versão com o valor fluido (vw/vh) vem antes, e o browser
 * moderno fica com a última, que é a original.
 */

/** Aplica todos os fallbacks do Chrome 66 ao CSS já achatado. */
export function aplicarFallbacksCssAntigo(css: string): string {
  return liberarFallbackProperty(desembrulharIsInicial(fisicoNoLugarDeLogico(fallbackMinMax(css))));
}

const DECLARACAO = /([{;])(-{0,2}[a-zA-Z][-a-zA-Z]*):([^;{}]*)(?=[;}])/g;
const CHAMADA = /(?<![\w\\-])(clamp|min|max)\(/;

export function fallbackMinMax(css: string): string {
  return css.replace(DECLARACAO, (casa, sep: string, prop: string, valor: string) => {
    // Custom property não aceita fallback por declaração: fica intocada.
    if (prop.startsWith("--") || !CHAMADA.test(valor)) return casa;
    if (valor.endsWith("!important")) {
      const base = valor.slice(0, -"!important".length).trim();
      return `${sep}${prop}:${valorFluido(base)}!important;${prop}:${valor}`;
    }
    return `${sep}${prop}:${valorFluido(valor)};${prop}:${valor}`;
  });
}

const PROPRIEDADE_LOGICA = /^(padding|margin|inset)-(inline|block)(-start|-end)?$/;
const LADOS: Record<string, [string, string]> = { inline: ["left", "right"], block: ["top", "bottom"] };

/** Troca `padding-inline`, `margin-block`, `inset-inline-start` etc. pelas propriedades físicas. */
export function fisicoNoLugarDeLogico(css: string): string {
  return css.replace(DECLARACAO, (casa, sep: string, prop: string, valor: string) => {
    const achado = PROPRIEDADE_LOGICA.exec(prop);
    if (achado === null) return casa;

    const [, base, eixo, ponta] = achado;
    const [inicio, fim] = LADOS[eixo];
    const nome = (lado: string) => (base === "inset" ? lado : `${base}-${lado}`);

    if (ponta !== undefined) {
      const lado = ponta === "-start" ? inicio : fim;
      return `${sep}${nome(lado)}:${valor}`;
    }

    const texto = valor.trim();
    const importante = texto.endsWith("!important") ? "!important" : "";
    const tokens = dividirEspacos(texto.slice(0, texto.length - importante.length));
    if (tokens.length === 0 || tokens.length > 2) return casa;

    const [primeiro, segundo = primeiro] = tokens;
    return `${sep}${nome(inicio)}:${primeiro}${importante};${nome(fim)}:${segundo}${importante}`;
  });
}

/**
 * Tira o `@supports` que esconde os valores iniciais das `--tw-*`. No Chrome < 85
 * não existe `@property`, então essas variáveis ficam sem valor inicial (sombra,
 * ring, borda somem). Os valores do bloco são os mesmos `initial-value`
 * registrados, então é equivalente nos browsers modernos. Só o conteúdo fica.
 */
export function liberarFallbackProperty(css: string): string {
  let resultado = css;
  let busca = 0;
  for (;;) {
    const inicio = resultado.indexOf("@supports", busca);
    if (inicio === -1) return resultado;
    const abre = resultado.indexOf("{", inicio);
    if (abre === -1) return resultado;
    if (!resultado.slice(inicio, abre).includes("-webkit-hyphens:none")) {
      busca = inicio + 1;
      continue;
    }
    const fecha = fechamentoDeChave(resultado, abre);
    if (fecha === -1) return resultado;
    resultado = resultado.slice(0, inicio) + resultado.slice(abre + 1, fecha) + resultado.slice(fecha + 1);
    busca = inicio;
  }
}

/** Índice do `}` que fecha o `{` em `abre`. */
function fechamentoDeChave(texto: string, abre: number): number {
  let profundidade = 0;
  for (let i = abre; i < texto.length; i += 1) {
    if (texto[i] === "{") profundidade += 1;
    else if (texto[i] === "}") {
      profundidade -= 1;
      if (profundidade === 0) return i;
    }
  }
  return -1;
}

/** Tira o `:is(...)` de argumento único que abre o seletor: `:is(.a>*){x}` vira `.a>*{x}`. */
export function desembrulharIsInicial(css: string): string {
  let resultado = "";
  let cursor = 0;
  let busca = 0;
  for (;;) {
    const inicio = css.indexOf(":is(", busca);
    if (inicio === -1) break;
    busca = inicio + 1;
    if (inicio > 0 && !"{},".includes(css[inicio - 1])) continue;

    const fecha = fechamentoSemEscape(css, inicio + 3);
    if (fecha === -1) continue;
    const argumento = css.slice(inicio + 4, fecha);
    const depois = css[fecha + 1];
    if (virgulaNoNivelZero(argumento) || (depois !== "{" && depois !== ",")) continue;

    resultado += css.slice(cursor, inicio) + argumento;
    cursor = fecha + 1;
    busca = cursor;
  }
  return resultado + css.slice(cursor);
}

/** Índice do `)` que fecha o `(` em `abre`, ignorando parênteses escapados com `\`. */
function fechamentoSemEscape(texto: string, abre: number): number {
  let profundidade = 0;
  for (let i = abre; i < texto.length; i += 1) {
    if (texto[i - 1] === "\\") continue;
    if (texto[i] === "(") profundidade += 1;
    else if (texto[i] === ")") {
      profundidade -= 1;
      if (profundidade === 0) return i;
    }
  }
  return -1;
}

/** Diz se há vírgula fora de parênteses, ignorando parênteses escapados com `\`. */
function virgulaNoNivelZero(texto: string): boolean {
  let profundidade = 0;
  for (let i = 0; i < texto.length; i += 1) {
    if (texto[i - 1] === "\\") continue;
    if (texto[i] === "(") profundidade += 1;
    else if (texto[i] === ")") profundidade -= 1;
    else if (texto[i] === "," && profundidade === 0) return true;
  }
  return false;
}

/** Divide nos espaços que estão fora de parênteses. */
function dividirEspacos(texto: string): string[] {
  const tokens: string[] = [];
  let profundidade = 0;
  let atual = "";
  for (const c of texto) {
    if (c === "(") profundidade += 1;
    else if (c === ")") profundidade -= 1;
    if (/\s/.test(c) && profundidade === 0) {
      if (atual !== "") tokens.push(atual);
      atual = "";
    } else {
      atual += c;
    }
  }
  if (atual !== "") tokens.push(atual);
  return tokens;
}

/** Substitui cada `clamp()`/`min()`/`max()` pelo argumento fluido, até não sobrar nenhum. */
function valorFluido(valor: string): string {
  let atual = valor;
  for (;;) {
    const achado = CHAMADA.exec(atual);
    if (achado === null) return atual;

    const inicio = achado.index;
    const abre = inicio + achado[0].length - 1;
    const fecha = fechamento(atual, abre);
    // Parêntese sem fechamento: não há como trocar a chamada, devolve como veio.
    if (fecha === -1) return atual;

    const args = dividirArgumentos(atual.slice(abre + 1, fecha));
    const funcao = achado[1];
    const escolhido =
      funcao === "clamp" ? args[1] : funcao === "min" ? args[0] : args[args.length - 1];

    atual = atual.slice(0, inicio) + escolhido.trim() + atual.slice(fecha + 1);
  }
}

/** Índice do `)` que fecha o `(` em `abre`. */
function fechamento(texto: string, abre: number): number {
  let profundidade = 0;
  for (let i = abre; i < texto.length; i += 1) {
    if (texto[i] === "(") profundidade += 1;
    else if (texto[i] === ")") {
      profundidade -= 1;
      if (profundidade === 0) return i;
    }
  }
  return -1;
}

/** Divide nas vírgulas que estão fora de parênteses. */
function dividirArgumentos(texto: string): string[] {
  const args: string[] = [];
  let profundidade = 0;
  let atual = "";
  for (const c of texto) {
    if (c === "(") profundidade += 1;
    else if (c === ")") profundidade -= 1;
    if (c === "," && profundidade === 0) {
      args.push(atual);
      atual = "";
    } else {
      atual += c;
    }
  }
  args.push(atual);
  return args;
}
