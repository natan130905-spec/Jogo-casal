// Companheiro controlado pelo jogo (L6; ARQUITETURA_MODOS §6). Ocupa o assento do outro personagem no modo solo e
// joga de verdade: segue sem passar à frente, pula degraus e vãos pela navegação (./navegacao.ts), ajuda nos
// trechos de dupla (placa, porta dupla, mãos dadas nos dois sentidos, fio), luta com as armas comuns, espera o
// jogador em bolha e, sem caminho, reagrupa como bolha (a mecânica do jogo, sem teleporte escondido).
//
// Percepção: o mesmo Estado que os bots leem. O "querer" do jogador é o caminho mínimo dele até o pedaço da estrela
// pelo mapa de apoio (todas as ligações): quando a próxima ligação desse caminho é de ajuda e o jogador está no nó de
// onde ela sai, o companheiro faz a parte dele. Ele também responde ao ✋: se o jogador aperta a mão ao lado dele, ele
// ganha o impulso e pula para o lugar alto mais perto (o caso de "subir com a mão contando com o pulo da Bruna").
//
// Fala com o jogador por `fala` (o pedido do momento: texto, botão que pisca, seta) e pelo plano B: dica aos 20 s,
// "Deixa comigo" (outra manobra) aos 45 s e o Atalho da Dona Lume aos 60 s (ou sem rota por 10 s).
// Puro e determinístico: sem DOM, sem relógio, sem Math.random. Memória só de números e do estado.
import type { ControladorAssento } from '../assento';
import { autoAtaque } from '../arsenal';
import { FISICA } from '../sim';
import type { Estado, EstadoJogador, Fase, Input } from '../types';
import type { LigApoio, MapaApoio, PontoCoop } from './apoio';
import { balancar, type Ctx, type Passo } from './manobras';
import { Campo, corpoDe, noDe, Piloto, preverCorpo, type Politica } from './navegacao';

/** Tempos do plano B (s desde que o trecho de dupla começou) e regras de reagrupar. */
export const PLANO_B = Object.freeze({ dica: 20, outraManobra: 45, atalho: 60, semRota: 10, falhas: 3 });
export const REAGRUPAR = Object.freeze({ longe: 18, presoSeg: 5, pedidoSeg: 7 });
/** reação "humana": ticks entre perceber e agir, por uma tabela fixa indexada pelo tick (sem sorteio) */
const REACAO = [6, 9, 7, 12, 8, 10, 6, 11];

export type Comando = 'vem' | 'espera' | 'ajuda';
/** O que o companheiro pede ao jogador agora (balão + botão que pisca + seta no chão). */
export interface Fala {
  id: string;
  texto: string;
  /** o que o jogador precisa fazer: apertar ✋, segurar ✋, ficar parado, pular (quando as mãos brilham), saltar em
   *  direção à seta (o fio pega), ir até a seta, ou nada (só aviso) */
  acao: 'mao' | 'segurar' | 'parar' | 'pular' | 'saltar' | 'ir' | 'nada';
  /** botão que pisca */
  botao?: 'mao' | 'pulo';
  /** seta no chão (x, y dos pés) */
  seta?: { x: number; y: number };
  /** tick em que começou */
  desde: number;
  /** plano B: 1 dica, 2 deixa comigo, 3 atalho */
  nivel: 0 | 1 | 2 | 3;
}
export interface EstatCompanheiro {
  atalhos: number; outrasManobras: number; dicas: number; reagrupou: number; impulsosDados: number; puxou: number;
  placas: number; superpulos: number; comandos: number;
  /** quantas vezes reagrupou como bolha, por motivo */
  motivos: Record<string, number>;
  /** tempo (s) por trecho de dupla resolvido (telemetria local, §6.6) */
  trechos: { id: string; s: number; atalho: boolean }[];
}

type Papel =
  | { tipo: 'seguir' }
  | { tipo: 'placa'; placa: string; x: number; no: number }
  | { tipo: 'impulso'; no: number }
  | { tipo: 'puxar'; no: number; de: number }
  | { tipo: 'subir'; no: number; para: number }
  | { tipo: 'serPuxado'; no: number; para: number }
  | { tipo: 'espera' };

const NEU = (): Input => ({ x: 0, y: 0, jump: false, act: false, shoot: false });
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const centro = (m: MapaApoio, n: number) => (m.nos[n].x0 + m.nos[n].x1) / 2;

/** Trecho de dupla em andamento (o plano B conta a partir de `t0`). */
interface Trecho { id: string; de: number; para: number; lig: LigApoio; quem: 'jogador' | 'eu'; t0: number; falhas: number; nivel: number; troca: boolean }

export class Companheiro implements ControladorAssento {
  readonly tipo = 'ia' as const;
  private m: MapaApoio | null = null;
  private piloto: Piloto | null = null;
  /** campo do jogador (todas as ligações até o pedaço da estrela) e campos "só sozinho" por nó de destino */
  private campoJogador: Campo | null = null;
  private campos = new Map<string, Campo>();
  private papel: Papel = { tipo: 'seguir' };
  private trecho: Trecho | null = null;
  private comando: { c: Comando; t0: number } | null = null;
  /** superpulo em andamento (plano escolhido pela previsão) */
  private salto: { pol: Politica; t: number; max: number } | null = null;
  /** travessia de um abismo do Fio Vermelho: o jogador segura ✋ na ponta, eu balanço e solto do outro lado, depois
   *  eu seguro e ele pula (o fio o pega e ele sobe pela corda) */
  private fio: { etapa: 'ir' | 'esperar' | 'descer' | 'balancar' | 'ancorar'; de: number; para: number; ponta: number; la: number; yLa: number; t0: number; passo: Passo | null; m: Record<string, number>; t: number } | null = null;
  private ultimoNoJogador = -1;
  private ultimoNoEu = -1;
  private presoDesde = -1;
  private ultimaMaoDele = -1e9;
  private reacao = 0;
  private dObs = Infinity;
  private dObsT = 0;
  /** o pedido do momento (null = nada a pedir) */
  fala: Fala | null = null;
  readonly estat: EstatCompanheiro = { atalhos: 0, outrasManobras: 0, dicas: 0, reagrupou: 0, impulsosDados: 0, puxou: 0, placas: 0, superpulos: 0, comandos: 0, motivos: {}, trechos: [] };

  constructor(private f: Fase, mapa: MapaApoio | null = null) { if (mapa) this.definirMapa(mapa); }

  /** O mapa de apoio do capítulo chega depois (carregado sob demanda); até lá o companheiro só segue. */
  definirMapa(m: MapaApoio) {
    this.m = m;
    this.piloto = new Piloto(this.f, m);
    const portal = this.f.portal;
    const alvos: number[] = [];
    m.nos.forEach((n, k) => { if (n.tipo === 'fixo' && n.x1 >= portal.x && n.x0 <= portal.x + portal.w && n.y >= portal.y - 0.05 && n.y <= portal.y + portal.h) alvos.push(k); });
    this.campoJogador = new Campo(m, alvos, ['solo', 'super', 'porta', 'fio']);
    this.campos.clear();
  }
  get temMapa() { return this.m !== null; }

  reiniciar() {
    this.papel = { tipo: 'seguir' }; this.trecho = null; this.salto = null; this.comando = null; this.fala = null;
    this.presoDesde = -1; this.ultimoNoJogador = -1; this.ultimoNoEu = -1; this.piloto?.reiniciar(); this.fio = null;
    this.progresso = { d: Infinity, t0: 0, nivel: 0, tentativas: 0 };
  }

  /** Comando pelo rosto do parceiro (HUD) ou pelo teclado. */
  comandar(c: Comando, tick: number) { this.comando = { c, t0: tick }; this.estat.comandos++; this.salto = null; this.piloto?.reiniciar(); }
  get comandoAtual(): Comando | null { return this.comando?.c ?? null; }
  /** o que está fazendo agora (depuração, HUD de teste) */
  get papelAtual(): string { return this.fio ? `fio:${this.fio.etapa}` : this.papel.tipo; }

  /** campo "só sozinho" até o nó n (com cache) */
  private campoSolo(n: number, tipos: ('solo' | 'super' | 'porta' | 'fio')[] = ['solo'], semPorta?: string): Campo {
    const k = `${n}:${tipos.join()}:${semPorta ?? ''}`;
    let c = this.campos.get(k);
    if (!c) { c = new Campo(this.m!, [n], tipos, semPorta); if (this.campos.size > 400) this.campos.clear(); this.campos.set(k, c); }
    return c;
  }

  private falar(e: Estado, id: string, texto: string, acao: Fala['acao'], o: { botao?: Fala['botao']; seta?: { x: number; y: number } } = {}) {
    const nivel = (this.trecho?.nivel ?? 0) as Fala['nivel'];
    if (this.fala && this.fala.id === id && this.fala.acao === acao) { this.fala.nivel = nivel; if (o.seta) this.fala.seta = o.seta; return; }
    this.fala = { id, texto, acao, desde: e.tick, nivel, ...(o.botao ? { botao: o.botao } : {}), ...(o.seta ? { seta: o.seta } : {}) };
  }

  private pontoCoop(de: number, para: number, inverso: boolean): PontoCoop | undefined {
    return this.m?.coop.find((p) => p.de === de && p.para === para && (p.origem === 'inverso') === inverso)
      ?? this.m?.coop.find((p) => p.de === de && p.para === para);
  }

  entrada(f: Fase, e: Estado, i: 0 | 1): Input {
    const inp = this.decidir(f, e, i);
    // luta com as armas comuns (Estilingue infinito e corpo a corpo; nunca a munição rara: autoAtaque só escolhe
    // essas) quando não está segurando a mão de ninguém
    if (!inp.act && !inp.reagrupar && !inp.atalho) {
      const a = autoAtaque(f, e, i, false);
      if (a.shoot) inp.shoot = true;
      if (a.troca && !inp.troca) inp.troca = a.troca;
    }
    return inp;
  }

  private decidir(f: Fase, e: Estado, i: 0 | 1): Input {
    const eu = e.jogadores[i], ele = e.jogadores[1 - i];
    const quem = 1 - i;
    if (e.eventos.includes(`maos:${quem}`)) this.ultimaMaoDele = e.tick;
    // sem mapa (carregando): segue de forma simples e reagrupa se ficar longe
    if (!this.m || !this.piloto || !this.campoJogador) return this.seguirSimples(e, eu, ele);
    const m = this.m;
    if (eu.bolha) { this.salto = null; this.piloto.reiniciar(); return { ...NEU(), x: Math.sign(ele.x - eu.x) * 0.3 }; }
    // ramo 2: o jogador virou bolha: fica no chão parado, de frente para ele (ela vem até aqui)
    if (ele.bolha) {
      this.fala = null;
      if (eu.noChao && !this.salto) return { ...NEU(), x: 0 };
    }
    // superpulo em andamento
    if (this.salto) {
      const s = this.salto;
      if ((eu.noChao && s.t > 2) || s.t >= s.max || e.eventos.includes(`caiu:${i}`)) this.salto = null;
      else { const r = s.pol(s.t++, corpoDe(eu)); return { ...NEU(), x: r.x, jump: r.jump }; }
    }
    // travessia do fio em andamento
    if (this.fio) { const r = this.travessiaFio(e, i, eu, ele); if (r) return r; }
    // pendurado no fio ou na argola: o piloto cuida (sobe pela corda, balança e solta)
    if (eu.pendurado || eu.argola >= 0) return this.piloto.conduzir(e, i, this.campoSolo(Math.max(0, noDe(m, ele))), null);

    const nEle = ele.noChao && ele.plataforma < 0 ? noDe(m, ele) : this.ultimoNoJogador;
    const nEu = eu.noChao && eu.plataforma < 0 ? noDe(m, eu) : this.ultimoNoEu;
    if (nEle >= 0) this.ultimoNoJogador = nEle;
    if (nEu >= 0) this.ultimoNoEu = nEu;

    // ramo "recebi a mão": o jogador apertou ✋ do meu lado e eu tenho o impulso → pulo para o lugar alto mais perto
    if (eu.impulso > 0 && eu.noChao && e.tick - this.ultimaMaoDele < 40 && nEu >= 0) {
      const r = this.superpular(e, i, eu, ele, nEu);
      if (r) return r;
    }

    // comando ativo (ramo 4)
    if (this.comando) {
      const r = this.cumprirComando(e, i, eu, ele, nEu, nEle);
      if (r) return r;
    }

    // plano B do trecho de dupla (antes de cooperar: o atalho e a outra manobra mudam o que fazer)
    const coop = this.cooperar(e, i, eu, ele, nEu, nEle);
    if (coop) return coop;
    // plano B de um trecho de pular sozinho (ponteiro, argola, bolha): dica, "vou primeiro" e o atalho
    const solo = this.semProgresso(e, i, eu, ele, nEle);
    if (solo) return solo;

    return this.seguir(e, i, eu, ele, nEu, nEle);
  }

  // ------------------------------------------------------------------------------------------------ seguir
  private seguir(e: Estado, i: 0 | 1, eu: EstadoJogador, ele: EstadoJogador, nEu: number, nEle: number): Input {
    const m = this.m!;
    this.papel = { tipo: 'seguir' };
    if (this.fala && this.fala.acao !== 'nada' && !this.trecho) this.fala = null;
    const dist = Math.hypot(ele.x - eu.x, ele.y - eu.y);
    // ramo 9: longe demais ou preso sem rota: vira bolha e vai até ele
    if (nEle < 0 || nEu < 0) return this.piloto!.conduzir(e, i, this.campoSolo(Math.max(0, nEle)), null);
    const c = this.campoSolo(nEle);
    const semRota = !Number.isFinite(c.d[nEu]) && eu.noChao;
    if (this.precisaReagrupar(e, eu, ele, dist, semRota)) return this.reagrupar(e, i, semRota ? 'sem rota' : dist > REAGRUPAR.longe ? 'longe' : 'preso');
    if (semRota) return { ...NEU(), x: 0 };
    // o jogador chegou ao pedaço da estrela: entra junto (precisa dos dois)
    if (this.campoJogador!.d[nEle] === 0) {
      const p = this.f.portal;
      const xp = clamp(ele.x + (ele.x > p.x + p.w / 2 ? -0.5 : 0.5), p.x + 0.35, p.x + p.w - 0.35);
      return this.piloto!.conduzir(e, i, c, xp, 0.25);
    }
    // atrás do jogador, do lado de onde vieram (o caminho segue para a direita: fica à esquerda dele)
    const lado = this.campoJogador!.d[nEle] <= this.campoJogador!.d[nEu] ? -1 : 1;
    const no = m.nos[nEle];
    const quer = clamp(ele.x + lado * 1.8, no.x0 + 0.1, no.x1 - 0.1);
    if (nEu === nEle && Math.abs(eu.x - ele.x) < 3 && Math.abs(eu.x - quer) < 1.4) { this.presoDesde = -1; return { ...NEU(), x: 0 }; }
    return this.piloto!.conduzir(e, i, c, quer, 0.5);
  }

  private precisaReagrupar(e: Estado, eu: EstadoJogador, ele: EstadoJogador, dist: number, semRota: boolean): boolean {
    if (ele.bolha || eu.bolha || !ele.noChao) { this.presoDesde = -1; return false; }
    if (dist > REAGRUPAR.longe) return true;
    // sem andar em direção a ele por presoSeg segundos (ou sem rota)
    const d = Math.abs(ele.x - eu.x) + Math.abs(ele.y - eu.y);
    if (semRota || (d > 3 && this.piloto!.esperando > 60)) {
      if (this.presoDesde < 0) this.presoDesde = e.tick;
      return e.tick - this.presoDesde > REAGRUPAR.presoSeg * 60;
    }
    if (d < this.dObs - 0.5 || e.tick - this.dObsT > 300) { this.dObs = d; this.dObsT = e.tick; this.presoDesde = -1; }
    else if (d > 4 && e.tick - this.dObsT > REAGRUPAR.presoSeg * 60) return true;
    return false;
  }

  /** depuração (testes) */
  depurar?: (s: string) => void;
  /** por que reagrupou da última vez (depuração e testes) */
  motivo = '';
  private reagrupar(e: Estado, i: 0 | 1, motivo: string): Input {
    this.estat.reagrupou++;
    this.motivo = motivo;
    this.estat.motivos[motivo] = (this.estat.motivos[motivo] ?? 0) + 1;
    this.presoDesde = -1; this.dObs = Infinity; this.dObsT = e.tick;
    this.piloto!.reiniciar(); this.salto = null;
    this.falar(e, 'reagrupar', 'Espera, já vou! (bolha)', 'nada');
    return { ...NEU(), reagrupar: true };
  }

  private seguirSimples(e: Estado, eu: EstadoJogador, ele: EstadoJogador): Input {
    if (eu.bolha || ele.bolha) return NEU();
    const dx = ele.x - eu.x;
    if (Math.hypot(dx, ele.y - eu.y) > REAGRUPAR.longe && ele.noChao) return { ...NEU(), reagrupar: true };
    if (Math.abs(dx) < 2) return NEU();
    return { ...NEU(), x: Math.sign(dx), jump: eu.noChao && Math.abs(eu.vx) < 0.3 && e.tick % 20 < 10 };
  }

  // ------------------------------------------------------------------------------------------------ sem progresso
  /** melhor distância do jogador até o fim (campo dele) e desde quando ela não melhora */
  private progresso = { d: Infinity, t0: 0, nivel: 0, tentativas: 0 };
  /** O jogador não chega mais perto do fim há muito tempo, sem trecho de dupla: dica aos 20 s, aos 45 s eu vou
   *  primeiro (para ele ver o caminho) e aos 60 s o Atalho da Dona Lume até o próximo lugar firme do caminho. */
  private semProgresso(e: Estado, i: 0 | 1, eu: EstadoJogador, ele: EstadoJogador, nEle: number): Input | null {
    const m = this.m!, cj = this.campoJogador!, p = this.progresso;
    if (nEle < 0 || ele.bolha) return null;
    const d = cj.d[nEle];
    if (!Number.isFinite(p.d)) { p.d = d; p.t0 = e.tick; return null; }
    if (d < p.d - 0.5 || this.trecho) { p.d = Math.min(p.d, d); p.t0 = e.tick; p.nivel = 0; p.tentativas = 0; if (this.fala?.id.startsWith('solo:')) this.fala = null; return null; }
    // só conta quem está tentando (pulou ou caiu): parado, lendo ou distraído, ninguém leva o jogador embora
    for (const ev of e.eventos) if (ev === `pulo:${1 - i}` || ev === `caiu:${1 - i}` || ev === `superpulo:${1 - i}`) p.tentativas++;
    const seg = (e.tick - p.t0) / 60;
    if (seg >= PLANO_B.atalho && p.tentativas >= 3) {
      // próximo nó firme do caminho dele, pelo menos 2 m adiante
      let n = nEle;
      for (let k = 0; k < 30; k++) {
        const l = cj.proximo(n);
        if (!l) break;
        n = l.para;
        const q = m.nos[n];
        if (q.tipo === 'fixo' && cj.d[n] < d - 0.5 && Math.abs((q.x0 + q.x1) / 2 - ele.x) > 2) break;
      }
      const q = m.nos[n];
      if (n === nEle || q.tipo !== 'fixo') return null;
      p.d = cj.d[n]; p.t0 = e.tick; p.nivel = 0; p.tentativas = 0;
      this.estat.atalhos++;
      this.estat.trechos.push({ id: `solo:${nEle}>${n}`, s: seg, atalho: true });
      this.fala = { id: 'atalho', texto: 'A Dona Lume leva a gente! (Atalho da Dona Lume)', acao: 'nada', desde: e.tick, nivel: 3 };
      this.piloto!.reiniciar();
      return { ...NEU(), atalho: { x: clamp(ele.x, q.x0 + 0.8, q.x1 - 0.8), y: q.y } };
    }
    if (seg >= PLANO_B.outraManobra && p.tentativas >= 3) {
      if (p.nivel < 2) { p.nivel = 2; this.estat.outrasManobras++; }
      // vou primeiro até o próximo lugar do caminho dele (ele vê como se faz)
      const l = cj.proximo(nEle);
      if (l && l.tipo === 'solo') {
        this.falar(e, 'solo:primeiro', 'Deixa comigo: eu vou primeiro, olha como faz!', 'nada');
        return this.piloto!.conduzir(e, i, this.campoSolo(l.para), null);
      }
      return null;
    }
    if (seg >= PLANO_B.dica) {
      if (p.nivel < 1) { p.nivel = 1; this.estat.dicas++; }
      this.falar(e, 'solo:dica', 'Espera a plataforma chegar perto e pula na hora certa!', 'nada', { botao: 'pulo' });
    }
    return null;
  }

  // ------------------------------------------------------------------------------------------------ comandos
  private cumprirComando(e: Estado, i: 0 | 1, eu: EstadoJogador, ele: EstadoJogador, nEu: number, nEle: number): Input | null {
    const cmd = this.comando!;
    const seg = (e.tick - cmd.t0) / 60;
    if (cmd.c === 'espera') {
      this.falar(e, 'cmd-espera', 'Tá bom, eu espero aqui.', 'nada');
      return { ...NEU(), x: 0 };
    }
    if (seg > 20) { this.comando = null; return null; }
    if (cmd.c === 'vem') {
      const dist = Math.hypot(ele.x - eu.x, ele.y - eu.y);
      if (dist < 1.8 && nEu === nEle) { this.comando = null; return null; }
      if (nEu < 0 || nEle < 0) return null;
      const c = this.campoSolo(nEle);
      if (!Number.isFinite(c.d[nEu]) || dist > 10 || seg > 6) { this.comando = null; return this.reagrupar(e, i, 'vem'); }
      this.falar(e, 'cmd-vem', 'Tô indo!', 'nada');
      return this.piloto!.conduzir(e, i, c, ele.x - Math.sign(ele.x - eu.x || 1) * 1, 0.6);
    }
    // ajuda aqui: mãos dadas (impulso) se estão lado a lado; senão, a placa mais perto
    if (nEu < 0) return null;
    const dx = Math.abs(ele.x - eu.x);
    if (dx < 1.3 && Math.abs(ele.y - eu.y) < 0.3 && eu.noChao) {
      if (ele.impulso > 0 || !ele.noChao) {
        if (!ele.noChao && ele.vy > 0) this.comando = null;
        this.falar(e, 'cmd-ajuda', 'Pula agora!', 'pular', { botao: 'pulo' });
        return NEU();
      }
      this.falar(e, 'cmd-ajuda', 'De mãos dadas: pula que eu te dou impulso!', 'pular', { botao: 'pulo' });
      if (Math.abs(ele.vx) < 0.8 && e.tick % 2 === 0) { this.estat.impulsosDados++; return { ...NEU(), act: true }; }
      return NEU();
    }
    const placa = this.f.placas.map((p) => ({ p, d: Math.abs(p.x + p.w / 2 - eu.x) + Math.abs(p.y - eu.y) })).filter((q) => q.d < 12).sort((a, b) => a.d - b.d)[0];
    if (placa) {
      const n = noDe(this.m!, { x: placa.p.x + placa.p.w / 2, y: placa.p.y });
      const c = n >= 0 ? this.campoSolo(n) : null;
      if (c && Number.isFinite(c.d[nEu])) {
        this.falar(e, 'cmd-ajuda', 'Eu fico na placa!', 'nada');
        return this.piloto!.conduzir(e, i, c, placa.p.x + placa.p.w / 2, 0.25);
      }
    }
    // perto da parede alta sem estar do lado: vai até ele
    const c = nEle >= 0 ? this.campoSolo(nEle) : null;
    if (c && Number.isFinite(c.d[nEu])) return this.piloto!.conduzir(e, i, c, ele.x - Math.sign(ele.x - eu.x || 1) * 0.9, 0.3);
    return null;
  }

  // ------------------------------------------------------------------------------------------------ mãos dadas
  /** Tenho o impulso (o jogador me deu a mão): pulo para o lugar alto mais perto, de preferência o do caminho dele. */
  private superpular(e: Estado, i: 0 | 1, eu: EstadoJogador, ele: EstadoJogador, nEu: number): Input | null {
    const m = this.m!;
    const cj = this.campoJogador!;
    // destinos: ligações 'super' (ou 'solo' para cima) saindo daqui, até 6 m na horizontal, mais altos que eu
    const alvos = m.lig[nEu].filter((l) => (l.tipo === 'super' || l.tipo === 'solo') && m.nos[l.para].tipo === 'fixo' && m.nos[l.para].y > eu.y + 0.9
      && Math.max(m.nos[l.para].x0 - eu.x, eu.x - m.nos[l.para].x1, 0) < 6);
    if (!alvos.length) return null;
    // o do caminho do jogador primeiro, depois o mais perto para onde ele olha
    alvos.sort((a, b) => (cj.d[a.para] - cj.d[b.para]) || (Math.abs(centro(m, a.para) - eu.x) - Math.abs(centro(m, b.para) - eu.x)));
    for (const l of alvos) {
      const q = m.nos[l.para];
      const alvoX = clamp(eu.x, q.x0 + 0.4, q.x1 - 0.4);
      const dir = Math.sign(alvoX - eu.x) || ele.olhando;
      for (const seg of [60, 20, 12]) for (const atraso of [0, 6, 12, 18]) {
        const pol: Politica = (t, c) => ({ x: t < atraso ? 0 : clamp((alvoX - c.x) * 3 / 5.2, -1, 1) || dir * 0.2, jump: t < seg });
        const p = preverCorpo(this.f, e, eu, pol, 150);
        if (p.fim === 'pousou' && p.plataforma < 0 && noDe(m, p) === l.para) {
          this.salto = { pol, t: 1, max: p.t + 2 };
          this.estat.superpulos++;
          this.papel = { tipo: 'puxar', no: l.para, de: nEu };
          this.falar(e, 'superpulo', 'Opa! Subi. Agora eu te puxo!', 'nada');
          const r = pol(0, corpoDe(eu));
          return { ...NEU(), x: r.x, jump: r.jump };
        }
      }
    }
    return null;
  }

  // ------------------------------------------------------------------------------------------------ cooperar
  /**
   * Ramo 5 (cooperar) com o plano B. Olha a próxima ligação do caminho do jogador: se é de ajuda e ele está no nó
   * de onde ela sai, faz a parte do companheiro. Se o jogador já passou e eu não consigo ir sozinho, peço a ajuda
   * dele (a mesma ligação, com os papéis trocados) ou reagrupo como bolha.
   */
  private cooperar(e: Estado, i: 0 | 1, eu: EstadoJogador, ele: EstadoJogador, nEu: number, nEle: number): Input | null {
    const m = this.m!, cj = this.campoJogador!;
    if (nEle < 0 || ele.bolha || eu.bolha) { return null; }
    // a ajuda que o jogador precisa agora
    const lig = ele.noChao && ele.plataforma < 0 ? cj.proximo(nEle) : null;
    // só quando ele já está perto de onde a ajuda acontece (a beira do nó mais perto do destino, ou a porta)
    const pertoDaAjuda = (l: LigApoio) => {
      const a = m.nos[nEle], b = m.nos[l.para];
      if (l.tipo === 'porta' && l.porta) { const p = this.f.portas.find((q) => q.id === l.porta); if (p) return Math.abs(p.x + p.w / 2 - ele.x) < 6; }
      const xb = clamp(clamp(ele.x, b.x0, b.x1), a.x0, a.x1);
      return Math.abs(xb - ele.x) < 1.6;
    };
    // (uma vez começado, o trecho segue enquanto a próxima ligação dele for a mesma, mesmo que ele vá até a seta)
    const mesmo = (l: LigApoio | null) => !!l && !!this.trecho && this.trecho.quem === 'jogador' && this.trecho.de === nEle && this.trecho.para === l.para && this.trecho.lig.tipo === l.tipo;
    let precisa = lig && lig.tipo !== 'solo' && (pertoDaAjuda(lig) || mesmo(lig)) ? lig : null;
    // no ar (pulando na frente da porta, subindo com o impulso) o trecho continua o mesmo
    if (!precisa && this.trecho?.quem === 'jogador' && (!ele.noChao || ele.plataforma >= 0) && nEle === this.trecho.de) precisa = this.trecho.lig;
    // a ajuda que EU preciso para chegar até ele
    const cEle = this.campoSolo(nEle);
    const euPreciso = nEu >= 0 && eu.noChao && !Number.isFinite(cEle.d[nEu]) ? this.campoSolo(nEle, ['solo', 'super', 'porta', 'fio']).proximo(nEu) : null;

    let id: string | null = null, de = -1, para = -1, quemPrecisa: 'jogador' | 'eu' = 'jogador', l: LigApoio | null = null;
    // primeiro eu chego até ele (sem isso não ajudo em nada); depois a ajuda que ele precisa
    if (euPreciso && euPreciso.tipo !== 'solo') { de = nEu; para = euPreciso.para; l = euPreciso; id = `${de}>${para}:eu`; quemPrecisa = 'eu'; }
    else if (precisa) { de = nEle; para = precisa.para; l = precisa; id = `${de}>${para}`; }
    // trecho mudou: o anterior terminou (com sucesso, se quem precisava chegou)
    if (this.trecho && this.trecho.id !== id) this.depurar?.(`fim do trecho ${this.trecho.id} → ${id} nEu=${nEu} nEle=${nEle} euNoChao=${eu.noChao} eu=(${eu.x.toFixed(2)},${eu.y.toFixed(2)}) ele=(${ele.x.toFixed(2)},${ele.y.toFixed(2)})`);
    if (this.trecho && this.trecho.id !== id) {
      const t = this.trecho;
      this.estat.trechos.push({ id: this.pontoCoop(t.de, t.para, t.quem === 'eu')?.id ?? t.id, s: (e.tick - t.t0) / 60, atalho: false });
      this.trecho = null; this.fala = null; this.papel = { tipo: 'seguir' };
    }
    if (!id || !l) return null;
    if (!this.trecho) this.trecho = { id, de, para, lig: l, quem: quemPrecisa, t0: e.tick, falhas: 0, nivel: 0, troca: false };
    const tr = this.trecho;
    for (const ev of e.eventos) if (ev === `caiu:${1 - i}` || ev === `bolha:${1 - i}`) tr.falhas++;
    const seg = (e.tick - tr.t0) / 60;
    const ponto = this.pontoCoop(de, para, quemPrecisa === 'eu');
    // plano B
    if (seg >= PLANO_B.atalho) return this.atalho(e, tr, ponto);
    if ((seg >= PLANO_B.outraManobra || tr.falhas >= PLANO_B.falhas) && tr.nivel < 2) { tr.nivel = 2; tr.troca = !tr.troca; this.estat.outrasManobras++; this.piloto!.reiniciar(); }
    else if (seg >= PLANO_B.dica && tr.nivel < 1) { tr.nivel = 1; this.estat.dicas++; }

    if (quemPrecisa === 'eu') return this.pedirAjuda(e, i, eu, ele, nEu, nEle, tr, ponto);
    return this.ajudar(e, i, eu, ele, nEu, nEle, tr, ponto);
  }

  /** Atalho da Dona Lume: os dois vão para o começo do nó de chegada da ligação (sem perder nada). */
  private atalho(e: Estado, tr: Trecho, ponto: PontoCoop | undefined): Input {
    const m = this.m!;
    const q = m.nos[tr.para], a = m.nos[tr.de];
    const x = clamp((a.x0 + a.x1) / 2, q.x0 + 1, q.x1 - 1);
    this.estat.atalhos++;
    this.estat.trechos.push({ id: ponto?.id ?? tr.id, s: (e.tick - tr.t0) / 60, atalho: true });
    this.trecho = null; this.papel = { tipo: 'seguir' }; this.salto = null; this.piloto!.reiniciar();
    this.fala = { id: 'atalho', texto: 'A Dona Lume leva a gente! (Atalho da Dona Lume)', acao: 'nada', desde: e.tick, nivel: 3 };
    return { ...NEU(), atalho: { x, y: q.y } };
  }

  /** O jogador precisa de ajuda para ir de tr.de a tr.para: faço a minha parte. */
  private ajudar(e: Estado, i: 0 | 1, eu: EstadoJogador, ele: EstadoJogador, nEu: number, nEle: number, tr: Trecho, ponto: PontoCoop | undefined): Input | null {
    const m = this.m!;
    const l = tr.lig;
    const dica = (txt: string) => (tr.nivel >= 1 && ponto ? ponto.dica : txt);
    if (l.tipo === 'porta' && l.porta) {
      const porta = this.f.portas.find((p) => p.id === l.porta)!;
      const placas = this.f.placas.filter((p) => p.abre === porta.id);
      const xPorta = porta.x + porta.w / 2;
      // a placa do jogador (porta dupla): a mais perto da porta, no lado dele; a minha: outra que eu alcance
      const alcanco = (p: typeof placas[number]) => {
        const n = noDe(m, { x: p.x + p.w / 2, y: p.y });
        if (n < 0 || nEu < 0) return Infinity;
        return this.campoSolo(n).d[nEu];
      };
      const dele = porta.modo === 'todas'
        ? placas.filter((p) => noDe(m, { x: p.x + p.w / 2, y: p.y }) === nEle).sort((a, b) => Math.abs(a.x + a.w / 2 - xPorta) - Math.abs(b.x + b.w / 2 - xPorta))[0]
        : undefined;
      let minhas = placas.filter((p) => p !== dele).map((p) => ({ p, d: alcanco(p) })).filter((q) => Number.isFinite(q.d)).sort((a, b) => a.d - b.d);
      if (tr.troca && minhas.length > 1) minhas = [minhas[1], minhas[0], ...minhas.slice(2)];
      const minha = minhas[0]?.p;
      if (!minha) {
        // a placa fica num lugar alto: subo com a mão do jogador (ele aperta ✋ do meu lado e eu pulo)
        // ou atrás de outra porta que ele abre para mim (os corredores do cap. 6: cada um abre a porta do outro)
        const altas = placas.filter((p) => p !== dele).map((p) => ({ p, n: noDe(m, { x: p.x + p.w / 2, y: p.y }) }))
          .map((q) => ({ ...q, c: q.n >= 0 ? this.campoSolo(q.n, ['solo', 'super', 'porta'], porta.id) : null })).filter((q) => q.c && nEu >= 0 && Number.isFinite(q.c.d[nEu]))
          .sort((a, b) => a.c!.d[nEu] - b.c!.d[nEu]);
        const alta = altas[0];
        if (!alta) return this.semComoAjudar(e, i, eu, ele, tr, ponto);
        const prox = alta.c!.proximo(nEu);
        if (prox && prox.tipo === 'super') return this.subirComAMao(e, i, eu, ele, nEu, prox.para, this.pontoCoop(nEu, prox.para, true) ?? this.pontoCoop(nEu, prox.para, false));
        if (prox && prox.tipo === 'porta' && prox.porta && prox.porta !== porta.id) {
          const r = this.passarPorta(e, i, eu, ele, nEu, nEle, prox.porta, 0, this.pontoCoop(nEu, prox.para, true)?.dica);
          if (r) return r;
        }
        this.falar(e, `porta:${porta.id}`, dica(ponto?.dica ?? 'Vou abrir pelo outro lado!'), 'nada');
        return this.piloto!.conduzir(e, i, alta.c!, alta.p.x + alta.p.w / 2, 0.25);
      }
      const xm = minha.x + minha.w / 2;
      const nm = noDe(m, { x: xm, y: minha.y });
      this.papel = { tipo: 'placa', placa: minha.id, x: xm, no: nm };
      const emCima = e.placasPressionadas[minha.id] && Math.abs(eu.x - xm) < minha.w / 2 + 0.2 && eu.noChao;
      if (dele && !e.placasPressionadas[dele.id] && (e.portas[porta.id] ?? 0) < 0.6) {
        this.falar(e, `porta:${porta.id}`, dica(this.pontoCoop(tr.de, tr.para, true)?.dica ?? 'Fica na outra placa comigo!'), 'ir', { seta: { x: dele.x + dele.w / 2, y: dele.y } });
      } else if ((e.portas[porta.id] ?? 0) > 0.6) {
        this.falar(e, `porta:${porta.id}`, dica('Pode passar! Eu seguro.'), 'nada');
      } else this.falar(e, `porta:${porta.id}`, dica(ponto?.dica ?? 'Eu fico na placa.'), 'nada');
      if (emCima) { this.estat.placas += e.tick % 600 === 0 ? 1 : 0; return { ...NEU(), x: clamp((xm - eu.x) * 2, -0.3, 0.3) }; }
      return this.piloto!.conduzir(e, i, this.campoSolo(nm), xm, 0.25);
    }
    if (l.tipo === 'super' || l.tipo === 'fio') {
      const q = m.nos[tr.para];
      // abismo dentro de uma zona do Fio Vermelho (o outro lado não é mais alto): o fio não deixa um pular sozinho
      // para longe do outro; vamos pela corda (eu balanço primeiro, ele segura)
      const a0 = m.nos[tr.de];
      const zona = (this.f.fio ?? []).find((z) => a0.x1 >= z.x0 && a0.x0 <= z.x1 && q.x0 <= z.x1 && q.x1 >= z.x0);
      if (zona && q.y <= a0.y + 0.3 && q.x0 - a0.x1 > 2 && nEu === tr.de && !this.fio) {
        this.fio = { etapa: 'ir', de: tr.de, para: tr.para, ponta: a0.x1 - 0.3, la: q.x0 + 0.3, yLa: q.y, t0: e.tick, passo: null, m: {}, t: 0 };
        const r = this.travessiaFio(e, i, eu, ele);
        if (r) return r;
      }
      // estou lá em cima, mas alto demais para puxar (> 3,5 m): ajudo pela porta, se houver uma ao lado
      if (nEu === tr.para && q.y - a0.y > FISICA.alcanceVertical - 0.1) {
        const pl = m.lig[tr.de].find((x) => x.tipo === 'porta' && x.porta);
        if (pl) { tr.lig = pl; tr.para = pl.para; return this.ajudar(e, i, eu, ele, nEu, nEle, tr, this.pontoCoop(tr.de, pl.para, false)); }
      }
      // estou lá em cima: puxo pela mão (ou ancoro o fio)
      if (nEu === tr.para) {
        this.papel = { tipo: 'puxar', no: tr.para, de: tr.de };
        const xb = clamp(ele.x, q.x0 + 0.15, q.x1 - 0.15);
        const pertoDele = Math.abs(eu.x - xb) < 0.45;
        if (l.tipo === 'fio' && !m.lig[tr.de].some((x) => x.para === tr.para && x.tipo === 'super')) {
          this.falar(e, 'fio', dica('Eu seguro o fio: pula e sobe pela corda!'), 'pular', { botao: 'pulo' });
          if (pertoDele) return { ...NEU(), act: true };
          return this.piloto!.conduzir(e, i, this.campoSolo(tr.para), xb, 0.3);
        }
        this.falar(e, 'puxar', dica(ponto?.dica ?? 'Pula que eu te puxo pela mão!'), 'pular', { botao: 'pulo', seta: { x: ele.x, y: ele.y } });
        if (!pertoDele) return this.piloto!.conduzir(e, i, this.campoSolo(tr.para), xb, 0.3);
        const alcanca = Math.abs(ele.x - eu.x) <= 1.3 && eu.y - ele.y <= 3.5 && eu.y - ele.y >= -0.3;
        if (alcanca && ele.noChao && ele.impulso <= 0 && this.prontoParaAgir(e) && e.tick % 2 === 0) { this.estat.puxou++; return { ...NEU(), act: true }; }
        return NEU();
      }
      // estamos embaixo juntos: dou o impulso (ou, na outra manobra, subo primeiro com a mão dele)
      if (nEu === tr.de) {
        if (tr.troca) return this.subirComAMao(e, i, eu, ele, tr.de, tr.para, ponto);
        this.papel = { tipo: 'impulso', no: tr.de };
        const dirAlvo = Math.sign(centro(m, tr.para) - ele.x) || 1;
        const n0 = m.nos[tr.de];
        const xq = clamp(ele.x - dirAlvo * 0.85, n0.x0 + 0.1, n0.x1 - 0.1);
        const lado = Math.abs(ele.x - eu.x) <= 1.3 && Math.abs(ele.y - eu.y) < 0.3;
        if (ele.impulso > 0) { this.falar(e, 'impulso', 'Pula agora!', 'pular', { botao: 'pulo' }); return NEU(); }
        this.falar(e, 'impulso', dica(ponto?.dica ?? 'Fica do meu lado e pula: eu te dou impulso!'), lado ? 'parar' : 'nada', { botao: 'pulo' });
        if (!lado || Math.abs(eu.x - xq) > 0.5) return this.piloto!.conduzir(e, i, this.campoSolo(tr.de), xq, 0.3);
        if (ele.noChao && Math.abs(ele.vx) < 0.8 && eu.noChao && this.prontoParaAgir(e) && e.tick % 2 === 0) { this.estat.impulsosDados++; return { ...NEU(), act: true }; }
        return NEU();
      }
      // longe: vou até o nó de onde sai a ajuda (ou até lá em cima, se dá sozinho)
      const cDe = this.campoSolo(tr.de), cPara = this.campoSolo(tr.para);
      const alvo = nEu >= 0 && Number.isFinite(cPara.d[nEu]) && cPara.d[nEu] < cDe.d[nEu] ? tr.para : tr.de;
      const c = alvo === tr.para ? cPara : cDe;
      if (nEu >= 0 && Number.isFinite(c.d[nEu])) return this.piloto!.conduzir(e, i, c, alvo === tr.para ? clamp(ele.x, q.x0 + 0.15, q.x1 - 0.15) : ele.x - 0.9, 0.4);
      return this.semComoAjudar(e, i, eu, ele, tr, ponto);
    }
    return null;
  }

  /** Abismo do fio (cap. 2, 4 e 7): ele segura ✋ na ponta, eu desço da beira, balanço e solto do outro lado; aí eu
   *  seguro ✋ e peço para ele pular: o fio o pega e ele sobe pela corda. Devolve null quando acabou ou desistiu. */
  private travessiaFio(e: Estado, i: 0 | 1, eu: EstadoJogador, ele: EstadoJogador): Input | null {
    const fz = this.fio!, m = this.m!;
    const nEle = ele.noChao ? noDe(m, ele) : -1;
    const fim = () => { this.fio = null; return null; };
    if (eu.bolha || ele.bolha || e.tick - fz.t0 > 40 * 60) return fim();
    const ctx = (): Ctx => ({ f: this.f, e, i, eu, outro: ele, t: fz.t++, m: fz.m });
    const ponto = this.pontoCoop(fz.de, fz.para, false);
    switch (fz.etapa) {
      case 'ir': {
        const xq = fz.ponta - 1.4;
        this.falar(e, 'fio-segura', 'Segura ✋ aí na ponta que eu vou balançando!', 'segurar', { botao: 'mao', seta: { x: fz.ponta - 0.4, y: m.nos[fz.de].y } });
        if (Math.abs(eu.x - xq) > 0.3 || !eu.noChao) return this.piloto!.conduzir(e, i, this.campoSolo(fz.de), xq, 0.2);
        fz.etapa = 'esperar'; return NEU();
      }
      case 'esperar':
        this.falar(e, 'fio-segura', 'Segura ✋ aí na ponta que eu vou balançando!', 'segurar', { botao: 'mao', seta: { x: fz.ponta - 0.4, y: m.nos[fz.de].y } });
        if (ele.segurando && ele.noChao && Math.abs(ele.x - fz.ponta) < 0.9) { fz.etapa = 'descer'; fz.t = 0; }
        return NEU();
      case 'descer':
        if (!ele.segurando && eu.noChao) { fz.etapa = 'esperar'; return NEU(); }
        if (!eu.noChao) { fz.etapa = 'balancar'; fz.passo = balancar(1, fz.la + 0.1, fz.yLa); fz.m = {}; fz.t = 0; }
        else return { ...NEU(), x: 1 };
      // fallthrough
      case 'balancar': {
        if (eu.noChao && noDe(m, eu) === fz.para) { fz.etapa = 'ancorar'; return NEU(); }
        if (eu.noChao) { fz.etapa = 'ir'; return NEU(); } // voltou para a ponta: de novo
        const r = fz.passo!.fn(ctx());
        if (r === null) { fz.etapa = 'ancorar'; return NEU(); }
        return { ...NEU(), ...r };
      }
      case 'ancorar': {
        if (nEle === fz.para || (ele.noChao && ele.y >= fz.yLa - 0.05 && ele.x >= fz.la - 0.5)) { this.estat.trechos.push({ id: ponto?.id ?? 'fio', s: (e.tick - fz.t0) / 60, atalho: false }); return fim(); }
        const xa = fz.la + 0.4;
        this.falar(e, 'fio-pula', 'Eu seguro o fio daqui: pula! Ele te pega e você sobe pela corda.', 'saltar', { botao: 'pulo', seta: { x: fz.la, y: fz.yLa } });
        if (Math.abs(eu.x - xa) > 0.25 && !ele.pendurado) return this.piloto!.conduzir(e, i, this.campoSolo(fz.para), xa, 0.15);
        return { ...NEU(), act: true };
      }
    }
    return null;
  }

  /** Subo primeiro: peço a mão do jogador (ele aperta ✋ do meu lado, eu ganho o impulso e pulo; ver superpular). */
  private subirComAMao(e: Estado, i: 0 | 1, eu: EstadoJogador, ele: EstadoJogador, de: number, para: number, ponto: PontoCoop | undefined): Input {
    const m = this.m!;
    this.papel = { tipo: 'subir', no: de, para };
    const n0 = m.nos[de], q = m.nos[para];
    // fico ao lado do lugar alto (não embaixo dele: a cabeça bate), do lado mais perto de mim
    const lados = [q.x0 - 0.5, q.x1 + 0.5].filter((x) => x >= n0.x0 + 0.1 && x <= n0.x1 - 0.1);
    const xq = lados.length ? lados.sort((a, b) => Math.abs(a - eu.x) - Math.abs(b - eu.x))[0] : clamp(eu.x, n0.x0 + 0.1, n0.x1 - 0.1);
    const txt = this.pontoCoop(de, para, true)?.dica;
    this.falar(e, `subir:${para}`, txt ?? 'Me dá a mão ✋ que eu subo!', 'mao', { botao: 'mao', seta: { x: xq, y: n0.y } });
    if (Math.abs(eu.x - xq) > 0.3) return this.piloto!.conduzir(e, i, this.campoSolo(de), xq, 0.25);
    return NEU();
  }

  /** Não alcanço a minha parte: reagrupo como bolha (vou até ele e tentamos de lá). */
  private semComoAjudar(e: Estado, i: 0 | 1, eu: EstadoJogador, ele: EstadoJogador, tr: Trecho, ponto: PontoCoop | undefined): Input | null {
    void ponto;
    this.depurar?.(`semComoAjudar ${tr.id} ${tr.lig.tipo} eu(${eu.x.toFixed(2)},${eu.y.toFixed(2)}) n=${this.ultimoNoEu} ele(${ele.x.toFixed(2)}) n=${this.ultimoNoJogador}`);
    if (eu.noChao && ele.noChao && Math.hypot(ele.x - eu.x, ele.y - eu.y) > 2.5) return this.reagrupar(e, i, 'sem como ajudar');
    return null;
  }

  /** Eu preciso passar (o jogador já foi): peço a ajuda dele; sem resposta em alguns segundos, reagrupo. */
  private pedirAjuda(e: Estado, i: 0 | 1, eu: EstadoJogador, ele: EstadoJogador, nEu: number, nEle: number, tr: Trecho, ponto: PontoCoop | undefined): Input | null {
    const m = this.m!;
    const l = tr.lig;
    const seg = (e.tick - tr.t0) / 60;
    const txt = ponto?.dica;
    if (l.tipo === 'porta' && l.porta) return this.passarPorta(e, i, eu, ele, nEu, nEle, l.porta, seg, txt);
    if (l.tipo === 'super' || l.tipo === 'fio') {
      // ele lá em cima: "me puxa!" (ele aperta ✋ na beira e eu pulo); ele do meu lado: "me dá a mão"
      if (seg > REAGRUPAR.pedidoSeg + 3) return this.reagrupar(e, i, 'pedido sem resposta');
      const q = m.nos[tr.para];
      const xb = clamp(eu.x, q.x0 + 0.2, q.x1 - 0.2);
      if (nEle === tr.para) this.falar(e, 'serPuxado', txt ?? 'Me puxa! Aperta ✋ aí da beira.', 'mao', { botao: 'mao', seta: { x: xb, y: q.y } });
      else this.falar(e, 'serPuxado', txt ?? 'Me dá a mão ✋ que eu pulo!', 'mao', { botao: 'mao', seta: { x: eu.x, y: eu.y } });
      if (eu.impulso > 0 && eu.noChao) { const r = this.superpular(e, i, eu, ele, nEu); if (r) return r; }
      // fica embaixo da beira, perto dele
      const n0 = m.nos[nEu];
      const xq = clamp(nEle === tr.para ? ele.x : eu.x, n0.x0 + 0.1, n0.x1 - 0.1);
      if (Math.abs(eu.x - xq) > 0.4) return this.piloto!.conduzir(e, i, this.campoSolo(nEu), xq, 0.3);
      return NEU();
    }
    return null;
  }

  /** Preciso passar pela porta: peço ao jogador que fique numa placa dela que ele alcança; com a porta aberta, passo.
   *  Sem resposta em alguns segundos (`seg`), reagrupo como bolha. */
  private passarPorta(e: Estado, i: 0 | 1, eu: EstadoJogador, ele: EstadoJogador, nEu: number, nEle: number, idPorta: string, seg: number, txt?: string): Input | null {
    const m = this.m!;
    const porta = this.f.portas.find((p) => p.id === idPorta)!;
    const placas = this.f.placas.filter((p) => p.abre === porta.id);
    // a placa que ele alcança sem mim
    const dele = placas.map((p) => ({ p, n: noDe(m, { x: p.x + p.w / 2, y: p.y }) })).filter((q) => q.n >= 0 && nEle >= 0 && Number.isFinite(this.campoSolo(q.n).d[nEle]))
      .sort((a, b) => Math.abs(a.p.x - ele.x) - Math.abs(b.p.x - ele.x))[0];
    const minhaTb = porta.modo === 'todas' ? placas.find((p) => p !== dele?.p && noDe(m, { x: p.x + p.w / 2, y: p.y }) === nEu) : undefined;
    if (!dele || seg > REAGRUPAR.pedidoSeg + (porta.modo === 'todas' ? 6 : 0)) return this.reagrupar(e, i, dele ? 'pedido sem resposta' : 'sem placa para ele');
    const xPorta = porta.x + porta.w / 2;
    this.falar(e, `passar:${porta.id}`, txt ?? 'Segura a placa daí que eu passo!', 'ir', { seta: { x: dele.p.x + dele.p.w / 2, y: dele.p.y } });
    if (minhaTb && !e.placasPressionadas[minhaTb.id]) return this.piloto!.conduzir(e, i, this.campoSolo(nEu), minhaTb.x + minhaTb.w / 2, 0.25);
    if ((e.portas[porta.id] ?? 0) > 0.7) return { ...NEU(), x: Math.sign(xPorta - eu.x) };
    const c = this.campoSolo(nEu);
    return this.piloto!.conduzir(e, i, c, clamp(xPorta - Math.sign(xPorta - eu.x) * 0.6, m.nos[nEu].x0 + 0.1, m.nos[nEu].x1 - 0.1), 0.3);
  }

  /** espera a "reação humana" antes de apertar a mão: a condição tem de valer por alguns ticks seguidos (tabela
   *  fixa pelo tick em que começou a valer, sem sorteio) */
  private prontoParaAgir(e: Estado): boolean {
    if (e.tick - this.reacaoUlt > 1) { this.reacaoDesde = e.tick; this.reacao = REACAO[e.tick % REACAO.length]; }
    this.reacaoUlt = e.tick;
    return e.tick - this.reacaoDesde >= this.reacao;
  }
  private reacaoDesde = 0;
  private reacaoUlt = -9;
}

/** Para os testes e o HUD: o jogador `i` pode alcançar com a mão o parceiro agora? (mesma regra de sim.ts) */
export function alcancaMao(eu: EstadoJogador, outro: EstadoJogador) {
  const dx = Math.abs(eu.x - outro.x), dy = eu.y - outro.y;
  return dx <= FISICA.alcanceMao && dy >= -0.3 && dy <= FISICA.alcanceVertical;
}
