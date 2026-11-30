// @vitest-environment jsdom
// Botões de zoom no header: o Fire TV não deixa dar zoom no navegador, então o
// próprio dashboard escala a página (CSS `zoom` no <html>) e lembra o nível.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ControleZoom } from "../src/componentes/ControleZoom";
import { aplicarZoom, lerZoom } from "../src/lib/zoom";

const raiz = document.documentElement.style;

afterEach(() => {
  cleanup();
  localStorage.clear();
  aplicarZoom(1);
});

describe("controle de zoom", () => {
  it("aumentar e diminuir escalam a página em passos de 10% e lembram o nível", () => {
    render(<ControleZoom />);

    fireEvent.click(screen.getByRole("button", { name: "Aumentar zoom" }));
    fireEvent.click(screen.getByRole("button", { name: "Aumentar zoom" }));

    expect(raiz.zoom).toBe("1.2");
    expect(raiz.getPropertyValue("--zoom")).toBe("1.2");
    expect(screen.getByRole("button", { name: /Restaurar zoom/ }).textContent).toBe("120%");
    expect(localStorage.getItem("ak_dash_zoom")).toBe("1.2");

    fireEvent.click(screen.getByRole("button", { name: "Diminuir zoom" }));
    expect(raiz.zoom).toBe("1.1");
  });

  it("restaurar volta a 100% e tira o zoom do <html>", () => {
    localStorage.setItem("ak_dash_zoom", "0.7");
    render(<ControleZoom />);
    expect(raiz.zoom).toBe("0.7");

    fireEvent.click(screen.getByRole("button", { name: /Restaurar zoom/ }));

    expect(raiz.zoom).toBe("");
    expect(raiz.getPropertyValue("--zoom")).toBe("1");
    expect(screen.getByRole("button", { name: /Restaurar zoom/ }).textContent).toBe("100%");
    expect(localStorage.getItem("ak_dash_zoom")).toBe("1");
  });

  it("para nos limites de 50% e 200%", () => {
    localStorage.setItem("ak_dash_zoom", "0.5");
    render(<ControleZoom />);
    const diminuir = screen.getByRole("button", { name: "Diminuir zoom" }) as HTMLButtonElement;
    expect(diminuir.disabled).toBe(true);

    cleanup();
    localStorage.setItem("ak_dash_zoom", "2");
    render(<ControleZoom />);
    const aumentar = screen.getByRole("button", { name: "Aumentar zoom" }) as HTMLButtonElement;
    expect(aumentar.disabled).toBe(true);
  });

  it("os breakpoints seguem a largura dividida pelo zoom, como o zoom do navegador", () => {
    const html = document.documentElement.classList;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 960 });

    aplicarZoom(1);
    expect([html.contains("bp-md"), html.contains("bp-lg")]).toEqual([true, false]);

    // 960 / 0,7 ≈ 1371px: o header cabe numa linha (lg) como numa tela maior.
    aplicarZoom(0.7);
    expect([html.contains("bp-lg"), html.contains("bp-1201"), html.contains("bp-xl")]).toEqual([true, true, true]);

    // 960 / 1,5 = 640px: aproximar o zoom leva ao layout estreito.
    aplicarZoom(1.5);
    expect([html.contains("bp-sm"), html.contains("bp-md")]).toEqual([true, false]);
  });

  it("nenhum breakpoint de largura ignora o zoom (sem @media de largura nem min-[]/max-[])", () => {
    const fontes = import.meta.glob("../src/**/*.{ts,tsx,css}", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const proibidos = Object.entries(fontes).flatMap(([arquivo, texto]) =>
      [...texto.matchAll(/@media[^{]*(min|max)-width|\b(min|max)-\[\d+px\]:/g)].map((m) => `${arquivo}: ${m[0]}`),
    );
    expect(proibidos).toEqual([]);
  });

  it.each([
    [null, 1],
    ["abc", 1],
    ["0.1", 1],
    ["5", 1],
    ["1.3", 1.3],
  ])("lerZoom com %s no storage devolve %s", (salvo, esperado) => {
    if (salvo !== null) localStorage.setItem("ak_dash_zoom", salvo);
    expect(lerZoom()).toBe(esperado);
  });
});
