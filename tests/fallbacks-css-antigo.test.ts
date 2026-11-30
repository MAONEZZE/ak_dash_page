import { describe, expect, it } from "vitest";
import { fallbackMinMax } from "../build/fallbacks-css-antigo";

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
});
