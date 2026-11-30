/**
 * Fallbacks para `clamp()`, `min()` e `max()`.
 *
 * O Chrome 66 não tem essas funções (chegaram no 79). Declaração com função
 * desconhecida é descartada, então a medida some. Para cada declaração que usa
 * uma delas, a versão com o valor fluido (vw/vh) vem antes, e o browser
 * moderno fica com a última, que é a original.
 */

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
