import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { achatarCamadas } from "../build/achatar-camadas-css";
import {
  desembrulharIsInicial,
  fisicoNoLugarDeLogico,
  liberarFallbackProperty,
} from "../build/fallbacks-css-antigo";

/**
 * Guard de compatibilidade com o browser antigo onde o dashboard fica aberto:
 * a TV Samsung 2023 (Tizen 7 / Chromium 94).
 *
 * Dois riscos distintos, travados aqui:
 *  1. `@layer` só existe do Chrome 99 pra cima. Como at-rule desconhecida o
 *     browser descarta o bloco inteiro — e o Tailwind v4 emite o stylesheet
 *     todo dentro de layers, então o site perdia ~76% do CSS.
 *  2. `color-mix()` só existe do Chrome 111 pra cima. O fallback que o Tailwind
 *     emite é a cor opaca, o que estraga tokens que só fazem sentido
 *     translúcidos (--progress-track vira trilho sólido).
 */

const RAIZ = join(__dirname, "..");
const GLOBALS_CSS = join(RAIZ, "src", "app", "globals.css");
const DIR_ASSETS = join(RAIZ, "dist", "assets");

describe("achatarCamadas", () => {
  it("remove o prelúdio e as chaves do bloco, mantendo o conteúdo", () => {
    expect(achatarCamadas("@layer utilities{.a{color:red}}")).toBe(".a{color:red}");
  });

  it("remove a declaração de ordem `@layer a,b;` inteira", () => {
    expect(achatarCamadas("@layer theme,base;.a{color:red}")).toBe(".a{color:red}");
  });

  it("preserva a ordem de fonte entre as layers, que é o que sustenta a cascata", () => {
    const entrada = "@layer base{a{color:red}}@layer utilities{.t{color:blue}}.autoral{color:green}";
    expect(achatarCamadas(entrada)).toBe("a{color:red}.t{color:blue}.autoral{color:green}");
  });

  it("achata layers aninhadas", () => {
    expect(achatarCamadas("@layer a{@layer b{.x{color:red}}}")).toBe(".x{color:red}");
  });

  it("mantém at-rules de dentro da layer intactas", () => {
    const entrada = "@layer utilities{@media (min-width:40rem){.a{color:red}}}";
    expect(achatarCamadas(entrada)).toBe("@media (min-width:40rem){.a{color:red}}");
  });

  it("não confunde chave dentro de string com fim de bloco", () => {
    const entrada = '@layer base{.a:before{content:"}"}}.b{color:red}';
    expect(achatarCamadas(entrada)).toBe('.a:before{content:"}"}.b{color:red}');
  });

  it("não confunde chave dentro de comentário com fim de bloco", () => {
    const entrada = "@layer base{/* } */.a{color:red}}";
    expect(achatarCamadas(entrada)).toBe("/* } */.a{color:red}");
  });

  it("não mexe em CSS que não tem layer", () => {
    const entrada = "@media print{.a{color:red}}@property --x{syntax:\"*\";inherits:false}";
    expect(achatarCamadas(entrada)).toBe(entrada);
  });

  it("é idempotente", () => {
    const uma = achatarCamadas("@layer base{a{color:red}}@layer utilities{.t{color:blue}}");
    expect(achatarCamadas(uma)).toBe(uma);
  });
});

describe("tokens de cor", () => {
  const css = readFileSync(GLOBALS_CSS, "utf-8");

  it("não usa color-mix() — sem suporte no Chromium 94", () => {
    const semComentarios = css.replace(/\/\*[\s\S]*?\*\//g, "");
    const usos = semComentarios.match(/color-mix\(/g) ?? [];
    expect(usos).toEqual([]);
  });

  it("cada trio --x-rgb é o mesmo valor do hex --x correspondente", () => {
    const hexes = new Map<string, string>();
    for (const [, nome, hex] of css.matchAll(/--(color-[\w-]+):\s*#([0-9a-fA-F]{6})\s*;/g)) {
      hexes.set(nome, hex.toLowerCase());
    }
    const trios = [...css.matchAll(/--(color-[\w-]+)-rgb:\s*(\d+) (\d+) (\d+)\s*;/g)];

    expect(trios.length).toBeGreaterThan(0);
    const divergencias: string[] = [];
    for (const [, nome, r, g, b] of trios) {
      const hex = hexes.get(nome);
      if (hex === undefined) {
        divergencias.push(`--${nome}-rgb não tem --${nome} em hex`);
        continue;
      }
      const esperado = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ");
      const obtido = `${r} ${g} ${b}`;
      if (obtido !== esperado) {
        divergencias.push(`--${nome}-rgb é "${obtido}", mas #${hex} é "${esperado}"`);
      }
    }
    expect(divergencias).toEqual([]);
  });

  it("todo token semântico com par -rgb define os dois nos dois temas", () => {
    const claro = css.slice(css.indexOf(":root {"), css.indexOf('[data-theme="dark"]'));
    const escuro = css.slice(css.indexOf('[data-theme="dark"]'));
    const faltando: string[] = [];
    for (const token of ["--fg", "--bg-2"]) {
      for (const [nome, bloco] of [["claro", claro], ["escuro", escuro]] as const) {
        if (bloco.includes(`${token}:`) && !bloco.includes(`${token}-rgb:`)) {
          faltando.push(`${token}-rgb ausente no tema ${nome}`);
        }
      }
    }
    expect(faltando).toEqual([]);
  });
});

describe("bundle publicado", () => {
  const css = existsSync(DIR_ASSETS)
    ? readdirSync(DIR_ASSETS)
        .filter((f) => f.endsWith(".css"))
        .map((f) => readFileSync(join(DIR_ASSETS, f), "utf-8"))
    : [];
  const js = existsSync(DIR_ASSETS)
    ? readdirSync(DIR_ASSETS)
        .filter((f) => f.endsWith(".js"))
        .map((f) => readFileSync(join(DIR_ASSETS, f), "utf-8"))
    : [];

  it.runIf(js.length > 0)("o JS publicado não tem optional chaining nem nullish coalescing", () => {
    // `?.` e `??` só existem do Chrome 80 pra cima. Sem `target` explícito o
    // Vite emite essa sintaxe crua e o browser da TV descarta o script inteiro.
    // `(?!\d)` deixa de fora o ternário com decimal (`a?.5:b`).
    const usos = js.flatMap((codigo) => [
      ...(codigo.match(/\?\.(?!\d)/g) ?? []),
      ...(codigo.match(/\?\?/g) ?? []),
    ]);
    expect(usos).toEqual([]);
  });

  it.runIf(existsSync(join(RAIZ, "dist", "index.html")))("o index.html publicado carrega os polyfills antes do app", () => {
    // O polyfill do core-js precisa rodar antes do bundle do app, senão
    // `Object.fromEntries` etc. já foram chamados quando o Chrome 66 chega neles.
    const html = readFileSync(join(RAIZ, "dist", "index.html"), "utf-8");
    const polyfills = readdirSync(DIR_ASSETS).filter((f) => /^polyfills-.*\.js$/.test(f));
    expect(polyfills).toHaveLength(1);
    const codigoPolyfills = readFileSync(join(DIR_ASSETS, polyfills[0]), "utf-8");
    expect(codigoPolyfills).toContain("fromEntries");

    const posPolyfills = html.indexOf('src="/assets/polyfills-');
    const posApp = html.indexOf('src="/assets/index-');
    expect(posPolyfills).toBeGreaterThanOrEqual(0);
    expect(posApp).toBeGreaterThanOrEqual(0);
    expect(posPolyfills).toBeLessThan(posApp);
  });

  it.runIf(css.length > 0)("o CSS publicado não tem nenhuma @layer", () => {
    expect(css.flatMap((c) => c.match(/@layer[^{;]*[{;]/g) ?? [])).toEqual([]);
  });

  it.runIf(css.length > 0)("não usa container queries — sem suporte no Chromium 94", () => {
    // Container queries (`container-type`, a at-rule de container, unidades
    // cq*) só existem do Chrome 105 pra cima. Diferente de color-mix, aqui não
    // há fallback nenhum: a declaração some e o elemento fica sem a medida —
    // foi o que desmontou os cards de KPI da Geral na TV. As medidas fluidas
    // do projeto usam vw/vh (ver src/lib/card-compacto.ts).
    //
    // O padrão da at-rule é montado por concatenação de propósito, e o nome
    // dela não aparece por extenso em lugar nenhum deste arquivo: o Tailwind
    // varre o projeto inteiro atrás de nomes de classe, acharia o nome aqui no
    // teste e geraria a utilitária correspondente no bundle — o guard passaria
    // a acusar a si mesmo. Pelo mesmo motivo, um `dist/` antigo com a classe
    // realimenta a varredura: rebuild de guard quebrado é com `rm -rf dist`.
    const AT_RULE_CONTAINER = new RegExp(`@${"container"}\\b`, "g");
    const usos = css.flatMap((folha) => [
      ...(folha.match(/container-type\s*:/g) ?? []),
      ...(folha.match(AT_RULE_CONTAINER) ?? []),
      ...(folha.match(/\d\s*cq(w|h|i|b|min|max)\b/g) ?? []),
    ]);
    expect(usos).toEqual([]);
  });

  it.runIf(css.length > 0)("todo color-mix do CSS publicado está guardado por @supports", () => {
    // O Tailwind ainda gera color-mix nos modificadores de opacidade
    // (text-fg/50) — tudo bem, desde que venha dentro de @supports com uma
    // declaração opaca antes, que é o que o Chromium 94 vai pegar.
    const desguardados = css.flatMap((folha) => {
      const resto = removerBlocos(folha, "@supports (color:color-mix(in lab, red, red)){");
      return [...resto.matchAll(/color-mix\(/g)].map((m) => resto.slice(m.index, m.index! + 70));
    });
    expect(desguardados).toEqual([]);
  });

  it.runIf(css.length > 0)("o CSS publicado sai com os fallbacks do Chrome 66", () => {
    const DECLARACAO_COM_FUNCAO = /([{;])([-a-zA-Z]+):([^;{}]*(?<![\w\\-])(?:clamp|min|max)\([^;{}]*)(?=[;}])/g;
    const semFallback: string[] = [];
    for (const folha of css) {
      expect(fisicoNoLugarDeLogico(folha)).toBe(folha);
      expect(desembrulharIsInicial(folha)).toBe(folha);
      expect(liberarFallbackProperty(folha)).toBe(folha);
      for (const m of folha.matchAll(DECLARACAO_COM_FUNCAO)) {
        const antes = folha.slice(0, m.index! + 1);
        const prop = m[2];
        const anterior = antes.slice(
          Math.max(antes.slice(0, -1).lastIndexOf(";"), antes.slice(0, -1).lastIndexOf("{")) + 1,
          -1,
        );
        if (!anterior.startsWith(`${prop}:`) || /(clamp|min|max)\(/.test(anterior)) {
          semFallback.push(`${prop}: ${m[3].slice(0, 80)}`);
        }
      }
    }
    expect(semFallback).toEqual([]);
  });
});

/** Remove do CSS todo bloco que começa com `prefixo`, casando as chaves. */
function removerBlocos(css: string, prefixo: string): string {
  let saida = css;
  for (;;) {
    const inicio = saida.indexOf(prefixo);
    if (inicio === -1) return saida;
    let profundidade = 0;
    let fim = inicio + prefixo.length - 1;
    for (let i = inicio + prefixo.length - 1; i < saida.length; i += 1) {
      if (saida[i] === "{") profundidade += 1;
      else if (saida[i] === "}") {
        profundidade -= 1;
        if (profundidade === 0) {
          fim = i;
          break;
        }
      }
    }
    saida = saida.slice(0, inicio) + saida.slice(fim + 1);
  }
}

describe("utilitárias com opacidade em fundo", () => {
  /**
   * `bg-<token>/NN` compila para `color-mix()` dentro de `@supports`, com a cor
   * OPACA como fallback. No Chromium 94 o trilho translúcido vira barra sólida
   * (era o que acontecia nas barrinhas dos cards de evento da Geral). Fundo
   * translúcido vai por `rgb(var(--x-rgb) / N%)`.
   */
  it("nenhum componente usa bg-*/NN", () => {
    const dirSrc = join(RAIZ, "src");
    const arquivos: string[] = [];
    const visitar = (dir: string) => {
      for (const entrada of readdirSync(dir, { withFileTypes: true })) {
        const caminho = join(dir, entrada.name);
        if (entrada.isDirectory()) visitar(caminho);
        else if (/\.tsx?$/.test(entrada.name)) arquivos.push(caminho);
      }
    };
    visitar(dirSrc);

    const usos = arquivos.flatMap((arquivo) =>
      [...readFileSync(arquivo, "utf-8").matchAll(/\bbg-[a-z][\w-]*\/\d+\b/g)].map((m) => `${arquivo.slice(RAIZ.length + 1)}: ${m[0]}`),
    );
    expect(usos).toEqual([]);
  });
});

describe("Intl em browser antigo", () => {
  /**
   * `notation` no Intl.NumberFormat só existe do Chrome 77 pra cima — o Chrome
   * < 77 ignora a opção e mostra o valor cru. Guard estrito: também pega o
   * padrão em comentários, de propósito.
   */
  it("nenhum arquivo de src usa Intl com notation", () => {
    const dirSrc = join(RAIZ, "src");
    const arquivos: string[] = [];
    const visitar = (dir: string) => {
      for (const entrada of readdirSync(dir, { withFileTypes: true })) {
        const caminho = join(dir, entrada.name);
        if (entrada.isDirectory()) visitar(caminho);
        else if (/\.tsx?$/.test(entrada.name)) arquivos.push(caminho);
      }
    };
    visitar(dirSrc);

    const usos = arquivos.flatMap((arquivo) =>
      [...readFileSync(arquivo, "utf-8").matchAll(/\bnotation\s*:/g)].map((m) => `${arquivo.slice(RAIZ.length + 1)}: ${m[0]}`),
    );
    expect(usos).toEqual([]);
  });
});
