import { describe, expect, it } from "vitest";
import { fotoConta } from "../src/lib/fotos-contas";

describe("fotoConta", () => {
  it("devolve o caminho local da foto e null para conta sem foto", () => {
    expect(fotoConta(" Mary ")).toBe("/fotos/mariana.jpeg");
    expect(fotoConta("jacob")).toBe("/fotos/jacob.png");
    expect(fotoConta("Fulano")).toBeNull();
  });
});
