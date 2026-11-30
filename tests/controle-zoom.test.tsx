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
