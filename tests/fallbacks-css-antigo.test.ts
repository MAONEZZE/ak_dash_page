import { describe, expect, it } from "vitest";
import { desembrulharIsInicial, fallbackMinMax, fisicoNoLugarDeLogico, liberarFallbackProperty } from "../build/fallbacks-css-antigo";

describe("fallbackMinMax", () => {
  it.each([
    [".a{margin-top:max(2px,min(.5vh,6px))}", ".a{margin-top:.5vh;margin-top:max(2px,min(.5vh,6px))}"],
    [".a{padding:max(4px,min(min(1.8vw,3.4vh),44px))}", ".a{padding:1.8vw;padding:max(4px,min(min(1.8vw,3.4vh),44px))}"],
    [".a{width:clamp(10px,50vw,900px)}", ".a{width:50vw;width:clamp(10px,50vw,900px)}"],
    [".a{top:calc(100% - min(2vw,30px))}", ".a{top:calc(100% - 2vw);top:calc(100% - min(2vw,30px))}"],
    [".a{color:red;height:min(10vh,80px);width:1px}", ".a{color:red;height:10vh;height:min(10vh,80px);width:1px}"],
    ["@media (min-width:48rem){.a{gap:max(1px,2vw)}}", "@media (min-width:48rem){.a{gap:2vw;gap:max(1px,2vw)}}"],
  ])("fallbackMinMax gera antes a declaração com o valor fluido", (entrada, saida) => {
    expect(fallbackMinMax(entrada)).toBe(saida);
  });

  it.each([
    [".mt-\\[clamp\\(2px\\,1vh\\,6px\\)\\]{margin-top:1px}", ".mt-\\[clamp\\(2px\\,1vh\\,6px\\)\\]{margin-top:1px}"],
    [".g{grid-template-columns:repeat(2,minmax(0,1fr))}", ".g{grid-template-columns:repeat(2,minmax(0,1fr))}"],
    [":root{--x:min(1vw,4px)}", ":root{--x:min(1vw,4px)}"],
    [".l{-webkit-line-clamp:2}", ".l{-webkit-line-clamp:2}"],
    [".a{margin:min(1vw,4px)!important}", ".a{margin:1vw!important;margin:min(1vw,4px)!important}"],
  ])("fallbackMinMax ignora o que não é declaração comum e preserva !important", (entrada, saida) => {
    expect(fallbackMinMax(entrada)).toBe(saida);
  });

  it.each([
    [".px-2{padding-inline:calc(var(--spacing) * 2)}", ".px-2{padding-left:calc(var(--spacing) * 2);padding-right:calc(var(--spacing) * 2)}"],
    [".py-1{padding-block:4px}", ".py-1{padding-top:4px;padding-bottom:4px}"],
    [".mx{margin-inline:auto}", ".mx{margin-left:auto;margin-right:auto}"],
    [".m{margin-block:1px 2px}", ".m{margin-top:1px;margin-bottom:2px}"],
    [".i{inset-inline:0}", ".i{left:0;right:0}"],
    [".s{padding-inline-start:3px}", ".s{padding-left:3px}"],
    [".e{margin-inline-end:calc(1px + 2px)!important}", ".e{margin-right:calc(1px + 2px)!important}"],
    [".a{color:red}", ".a{color:red}"],
  ])("fisicoNoLugarDeLogico troca propriedades lógicas por físicas", (entrada, saida) => {
    expect(fisicoNoLugarDeLogico(entrada)).toBe(saida);
  });

  it.each([
    [".a{x:1}:is(.\\*\\:flex-1>*){flex:1}", ".a{x:1}.\\*\\:flex-1>*{flex:1}"],
    [":is(.b>*){flex:1}", ".b>*{flex:1}"],
    ["@media (min-width:1px){:is(.b>*){x:1}}", "@media (min-width:1px){.b>*{x:1}}"],
    [".a,:is(.b>*){x:1}", ".a,.b>*{x:1}"],
    ["}:is(:lang(ar),:lang(he))::file-selector-button{x:1}", "}:is(:lang(ar),:lang(he))::file-selector-button{x:1}"],
    [".peer-x:is(:where(.peer):focus-visible~*){x:1}", ".peer-x:is(:where(.peer):focus-visible~*){x:1}"],
    [":is(.b>*)::after{x:1}", ":is(.b>*)::after{x:1}"],
  ])("desembrulharIsInicial tira o :is de argumento único do início do seletor", (entrada, saida) => {
    expect(desembrulharIsInicial(entrada)).toBe(saida);
  });

  it("liberarFallbackProperty remove o @supports que esconde os valores iniciais das --tw-*", () => {
    const bloco = "@supports (((-webkit-hyphens:none)) and (not (margin-trim:inline))) or ((-moz-orient:inline) and (not (color:rgb(from red r g b)))){*,:before,:after,::backdrop{--tw-shadow:0 0 #0000;--tw-blur:initial}}";
    const cm = "@supports (color:color-mix(in lab, red, red)){.a{color:color-mix(in lab,red,blue)}}";
    expect(liberarFallbackProperty(".x{a:1}" + bloco + cm)).toBe(
      ".x{a:1}*,:before,:after,::backdrop{--tw-shadow:0 0 #0000;--tw-blur:initial}" + cm,
    );
    expect(liberarFallbackProperty(".x{a:1}")).toBe(".x{a:1}");
  });
});
