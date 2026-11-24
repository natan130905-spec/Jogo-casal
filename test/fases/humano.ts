// "Jogador humano" scriptado e SIMPLES para os testes do companheiro (L6). Ele não sabe nada do plano do companheiro:
//   - anda para a direita (o caminho até o pedaço da estrela pelo mapa da fase, como quem olha a tela) e pula os
//     obstáculos com o piloto genérico (src/core/companheiro/navegacao.ts: prevê o pulo, espera o ponteiro/o
//     trenzinho), luta com as armas comuns e com o Rei quando ele aparece;
//   - quando o companheiro PEDE algo (o balão do companheiro, `Companheiro.fala`), obedece com a reação de uma pessoa
//     (8 ticks): ✋ = aperta a mão perto dele; segurar ✋; ir até a seta; ficar parado; pular quando as mãos brilham.
//   - `pedeMao`: parado diante de uma parede alta, ele mesmo aperta ✋ do lado do companheiro (o caso do jogador que
//     reclamou: "ela tem que pular para depois eu subir apertando o botão da mão").
import { autoAtaque } from '../../src/core/arsenal';
import type { MapaApoio } from '../../src/core/companheiro/apoio';
import type { Companheiro, Fala } from '../../src/core/companheiro/companheiro';
import { lutarComORei } from '../../src/core/companheiro/manobras';
import { Campo, noDe, Piloto } from '../../src/core/companheiro/navegacao';
import type { Estado, Fase, Input } from '../../src/core/types';

const NEU = (): Input => ({ x: 0, y: 0, jump: false, act: false, shoot: false });
export const REACAO_HUMANA = 8;

export class JogadorSimples {
  private piloto: Piloto;
  private campo: Campo;
  private campos = new Map<number, Campo>();
  private visto: Fala | null = null;
  private vistoEm = 0;
  private rei = lutarComORei(-1, 0, 0);
  private memRei: Record<string, number> = {};
  private tRei = 0;
  /** quantos pedidos do companheiro ele atendeu, por ação */
  readonly atendeu: Record<string, number> = {};
  constructor(private f: Fase, private m: MapaApoio, private o: { pedeMao?: boolean; /** distraído: só anda para a direita, nunca pula nem atende pedido (testa o plano B) */ distraido?: boolean } = {}) {
    this.piloto = new Piloto(f, m);
    const alvos: number[] = [];
    m.nos.forEach((n, k) => { if (n.tipo === 'fixo' && n.x1 >= f.portal.x && n.x0 <= f.portal.x + f.portal.w && n.y >= f.portal.y - 0.05 && n.y <= f.portal.y + f.portal.h) alvos.push(k); });
    this.campo = new Campo(m, alvos, ['solo', 'super', 'porta', 'fio']);
    const rei = (f.inimigos ?? []).find((n) => n.tipo === 'rei');
    if (rei) this.rei = lutarComORei(-1, rei.x - (rei.alcance ?? 6) - 1, rei.x + (rei.alcance ?? 6) + 1);
  }

  private campoAte(n: number) {
    let c = this.campos.get(n);
    if (!c) { c = new Campo(this.m, [n], ['solo']); this.campos.set(n, c); }
    return c;
  }

  entrada(e: Estado, i: 0 | 1, comp: Companheiro | null): Input {
    const inp = this.decidir(e, i, comp);
    const a = autoAtaque(this.f, e, i, inp.shoot === true);
    inp.shoot = !!a.shoot;
    if (a.troca && !inp.troca) inp.troca = a.troca;
    return inp;
  }

  private decidir(e: Estado, i: 0 | 1, comp: Companheiro | null): Input {
    const eu = e.jogadores[i], ele = e.jogadores[1 - i];
    if (eu.bolha) return NEU();
    if (this.o.distraido) return { ...NEU(), x: 1 };
    // o Rei-Pesadelo vivo e perto: luta (fica longe dele, atira com o ponto fraco aberto, pula os esporos)
    const rei = e.inimigos.find((n) => n.tipo === 'rei' && n.vivo);
    if (rei && Math.abs(rei.x - eu.x) < 16) {
      const r = this.rei.fn({ f: this.f, e, i, eu, outro: ele, t: this.tRei++, m: this.memRei });
      return { ...NEU(), ...(r ?? {}) };
    }
    // o pedido do companheiro (com reação de pessoa)
    const fala = comp?.fala ?? null;
    if (fala?.id !== this.visto?.id || fala?.acao !== this.visto?.acao) { this.visto = fala ? { ...fala } : null; this.vistoEm = e.tick; }
    const pronto = this.visto && e.tick - this.vistoEm >= REACAO_HUMANA ? this.visto : null;
    const pertoMao = Math.abs(ele.x - eu.x) <= 1.3 && eu.y - ele.y >= -0.3 && eu.y - ele.y <= 3.5;
    if (pronto?.acao === 'saltar' && pronto.seta && !eu.noChao) return { ...NEU(), x: eu.pendurado ? Math.sign(pronto.seta.x - eu.x) : Math.sign(pronto.seta.x - eu.x) || 1, y: 1, jump: true };
    if (pronto && eu.noChao && eu.impulso <= 0) {
      const conta = () => { this.atendeu[pronto.acao] = (this.atendeu[pronto.acao] ?? 0) + (e.tick === this.vistoEm + REACAO_HUMANA ? 1 : 0); };
      if (pronto.acao === 'ir' && pronto.seta) {
        conta();
        const n = noDe(this.m, pronto.seta);
        const c = n >= 0 ? this.campoAte(n) : null;
        if (c && Math.abs(eu.x - pronto.seta.x) > 0.25) return this.piloto.conduzir(e, i, c, pronto.seta.x, 0.2);
        return NEU();
      }
      if (pronto.acao === 'mao') {
        conta();
        if (pertoMao && !ele.bolha) return { ...NEU(), act: e.tick % 2 === 0 };
        if (pronto.seta) {
          const n = noDe(this.m, pronto.seta);
          const c = n >= 0 ? this.campoAte(n) : null;
          if (c && Math.abs(eu.x - pronto.seta.x) > 0.4) return this.piloto.conduzir(e, i, c, pronto.seta.x, 0.3);
        }
        return NEU();
      }
      if (pronto.acao === 'segurar') {
        conta();
        // vai até a seta (a ponta do galho) e segura
        if (pronto.seta && Math.abs(eu.x - pronto.seta.x) > 0.5) { const n = noDe(this.m, pronto.seta); if (n >= 0) return this.piloto.conduzir(e, i, this.campoAte(n), pronto.seta.x, 0.3); }
        return { ...NEU(), act: true };
      }
      if (pronto.acao === 'saltar' && pronto.seta) {
        // pula em direção à seta (confia no fio)
        conta();
        return { ...NEU(), x: Math.sign(pronto.seta.x - eu.x) || 1, jump: true };
      }
      if (pronto.acao === 'parar') { conta(); return NEU(); }
    }
    // o caso da reclamação: parado na parede alta, aperta ✋ do lado do companheiro
    if (this.o.pedeMao && eu.noChao && this.piloto.esperando > 30 && pertoMao && Math.abs(ele.y - eu.y) < 0.3 && ele.noChao && ele.impulso <= 0) {
      const n = noDe(this.m, eu), l = n >= 0 ? this.campo.proximo(n) : null;
      if (l && l.tipo === 'super') return { ...NEU(), act: e.tick % 2 === 0 };
    }
    return this.piloto.conduzir(e, i, this.campo, this.f.portal.x + this.f.portal.w / 2, 0.3);
  }
}
