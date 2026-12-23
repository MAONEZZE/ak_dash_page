// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { OportunidadesDoDia } from "../src/componentes/OportunidadesDoDia";
import { faseDoLead, formatarRestante } from "../src/lib/temporizador-lead";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("fases do temporizador: 5→4 verde, 4→3 amarelo, 3→0 vermelho e depois estourado", () => {
  expect(faseDoLead(5 * 60_000)).toBe("verde");
  expect(faseDoLead(4 * 60_000 + 1)).toBe("verde");
  expect(faseDoLead(4 * 60_000)).toBe("amarelo");
  expect(faseDoLead(3 * 60_000 + 1)).toBe("amarelo");
  expect(faseDoLead(3 * 60_000)).toBe("vermelho");
  expect(faseDoLead(1)).toBe("vermelho");
  expect(faseDoLead(0)).toBe("estourado");
});

it("formata o que falta em mm:ss, começando em 05:00", () => {
  expect(formatarRestante(5 * 60_000)).toBe("05:00");
  expect(formatarRestante(4 * 60_000 + 30_500)).toBe("04:31");
  expect(formatarRestante(-10_000)).toBe("00:00");
});

it("o temporizador corre e a linha muda de cor com o tempo, usando o relógio do servidor", () => {
  vi.useFakeTimers();
  // A TV está 1 hora atrasada; o servidor diz que agora é 10:00.
  vi.setSystemTime(new Date("2026-12-18T09:00:00-03:00"));
  render(
    <OportunidadesDoDia
      diferencaRelogioMs={60 * 60_000}
      oportunidades={[{ id: "1", nome: "Ana", telefone: "11 9", origem: "linkedin", criado_em: "2026-12-18T10:00:00-03:00" }]}
    />,
  );
  const linha = () => document.querySelector("[data-oportunidade='1']") as HTMLElement;
  expect(linha().getAttribute("data-fase")).toBe("verde");
  expect(linha().querySelector("[data-temporizador]")?.textContent).toBe("05:00");

  act(() => {
    vi.advanceTimersByTime(90_000);
  });
  expect(linha().getAttribute("data-fase")).toBe("amarelo");
  expect(linha().querySelector("[data-temporizador]")?.textContent).toBe("03:30");

  act(() => {
    vi.advanceTimersByTime(60_000);
  });
  expect(linha().getAttribute("data-fase")).toBe("vermelho");
  expect(linha().className).toContain("lead-vermelho");

  act(() => {
    vi.advanceTimersByTime(3 * 60_000);
  });
  expect(linha().getAttribute("data-fase")).toBe("estourado");
  expect(document.querySelector("[data-correndo]")).toBeNull();
});

it("sem oportunidades mostra o estado vazio", () => {
  render(<OportunidadesDoDia diferencaRelogioMs={0} oportunidades={[]} />);
  expect(document.body.textContent).toContain("Nenhuma oportunidade nova");
});
