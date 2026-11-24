// R96 · Quem cai num vão segurando o joystick para a frente volta na beira e cai de novo, sem fim.
// O ponto seguro era o último tick no chão (a beira do vão); a volta põe o corpo 0,5 m acima dele, e com o joystick
// para a frente ele sai da beira antes de pisar: não pisa, não pode pular, cai de novo (QA L6 pelo toque: 286 quedas
// no cap. 1, 60 s presos no vão de x 26–28 até o Atalho da Dona Lume).
import { describe, it, expect } from 'vitest';
import { estadoInicial, passo, solidos } from '../src/core/sim';
import { faseDoCapitulo } from '../src/core/fases/index';
import type { Input } from '../src/core/types';

const N: Input = { x: 0, jump: false, act: false };

describe('queda no vão', () => {
  it('R96 · cair segurando para a frente: volta com chão debaixo dos pés, pisa e consegue pular o vão', () => {
    const f = faseDoCapitulo(1)!;
    const e = estadoInicial(f);
    Object.assign(e.jogadores[0], { x: 22, y: 0 });
    let quedas = 0, pisouDepois = false, passou = false;
    for (let t = 0; t < 60 * 20 && !passou; t++) {
      const j = e.jogadores[0];
      // a pessoa segura para a frente; depois da 1ª queda, pula quando está no chão perto da beira (viu o buraco)
      const beira = j.noChao && quedas > 0 && j.x > 25.2 && j.x < 26.3;
      passo(f, e, [{ ...N, x: 1, jump: beira }, N]);
      const k = e.jogadores[0];
      if (e.eventos.includes('caiu:0')) quedas++;
      if (quedas > 0 && k.noChao && k.x < 26.3) pisouDepois = true;
      if (k.x > 28.5 && k.noChao && k.y > -0.01) passou = true;
      if (quedas > 5) break;
    }
    expect(quedas, 'caiu no vão pelo menos uma vez').toBeGreaterThanOrEqual(1);
    expect(pisouDepois, 'depois de voltar, pisa no chão antes da beira').toBe(true);
    expect(passou, 'e pula o vão').toBe(true);
    expect(quedas).toBeLessThanOrEqual(2);
  });

  it('R96 · a volta não põe o corpo dentro de parede nem fora da plataforma', () => {
    for (let n = 1; n <= 7; n++) {
      const f = faseDoCapitulo(n)!;
      const e = estadoInicial(f);
      const sol = solidos(f, e);
      const ocupado = (x: number, y: number) => sol.some((s) => x + 0.3 > s.x + 0.01 && x - 0.3 < s.x + s.w - 0.01 && y + 1.1 > s.y + 0.01 && y < s.y + s.h - 0.01);
      // cada ponta de cada plataforma fixa como ponto seguro: cai e volta
      for (const r of f.plataformas) {
        for (const x of [r.x + 0.31, r.x + r.w - 0.31]) {
          if (ocupado(x, r.y + r.h + 0.5)) continue; // ponta coberta por outra plataforma: ninguém fica ali
          const j = e.jogadores[0];
          Object.assign(j, { x, y: f.fundo - 1, seguroX: x, seguroY: r.y + r.h, vx: 0, vy: 0, bolha: false, noChao: false });
          Object.assign(e.jogadores[1], { x: 1, y: 50, bolha: false });
          passo(f, e, [N, N]);
          const k = e.jogadores[0];
          const dentro = ocupado(k.x, k.y);
          expect(dentro, `cap ${n}: voltou dentro de parede em x ${k.x.toFixed(2)}, y ${k.y.toFixed(2)}`).toBe(false);
          expect(Math.abs(k.x - x), `cap ${n}: andou ${Math.abs(k.x - x).toFixed(2)} m`).toBeLessThanOrEqual(0.81);
        }
      }
    }
  });
});
