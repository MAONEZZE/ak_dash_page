import { describe, expect, it } from "vitest";
import { formatarMoedaCompacta } from "../src/lib/formato";

// Espaço não separável (U+00A0), igual ao que o Intl pt-BR usa.
const NBSP = " ";

describe("formatarMoedaCompacta", () => {
  it.each([
    [0, `R$${NBSP}0`],
    [950, `R$${NBSP}950`],
    [999.6, `R$${NBSP}1${NBSP}mil`],
    [1000, `R$${NBSP}1${NBSP}mil`],
    [1499, `R$${NBSP}1${NBSP}mil`],
    [1500, `R$${NBSP}2${NBSP}mil`],
    [12345, `R$${NBSP}12${NBSP}mil`],
    [999499, `R$${NBSP}999${NBSP}mil`],
    [999500, `R$${NBSP}1${NBSP}mi`],
    [2500000, `R$${NBSP}3${NBSP}mi`],
    [12345678, `R$${NBSP}12${NBSP}mi`],
    [999999999, `R$${NBSP}1${NBSP}bi`],
    [2400000000, `R$${NBSP}2${NBSP}bi`],
    [1000000000000, `R$${NBSP}1${NBSP}tri`],
    [-1500, `-R$${NBSP}2${NBSP}mil`],
  ])("formatarMoedaCompacta(%s) devolve %s", (valor, esperado) => {
    expect(formatarMoedaCompacta(valor)).toBe(esperado);
  });
});
