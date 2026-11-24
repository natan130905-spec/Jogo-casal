// Uma partida = uma fase em andamento: laço de quadros, simulação (anfitrião/treino) ou interpolação (convidado),
// cena 3D, controles e HUD. O fluxo cria uma Partida por capítulo e a destrói ao sair da fase.
import { DT, estadoInicial, passo } from '../core/sim';
import { instantaneo, interpolar, restaurar } from '../core/instantaneo';
import { INPUT_NEUTRO, type Estado, type Fase, type Input } from '../core/types';
import { AssentoEntrada, AssentoParado, type ControladorAssento, type TipoAssento } from '../core/assento';
import { Companheiro, type Comando } from '../core/companheiro/companheiro';
import { carregarApoio } from '../core/fases/apoio/index';
import { inimigosIniciais } from '../core/inimigos';
import { ID_QUINTAL, VOLTA_BONECO } from '../core/fases/treino_quintal';
import { retomar, type ResumoLanterna } from './salvo';
import { Controles } from '../input/controles';
import type { Conexao, Mensagem } from '../net/rede';
import { EntradasDoConvidado, Preditor } from '../net/predicao';
import { Cena, type Qualidade } from '../render/cena';
import { DIAG, criarDiag, type Diag } from './diag';
import { faseDoCap } from './historia';
import { IndicadorParceiro } from './indicador';
import { Baloes } from './baloes';
import { som } from './som';
import { Limitador, metaDeFps } from './ritmo';
import { $, Hud, mostrarCarregando, mostrarTela, quadroPintado, type Carga } from './telas';

/** treino: tudo liberado, nada grava, o outro personagem parado. solo: campanha sem sala, o outro com o companheiro
 *  do jogo. anfitriao/convidado: campanha em dupla (quem simula / quem só mostra). */
export type Modo = 'treino' | 'solo' | 'anfitriao' | 'convidado';

export interface OpcoesPartida {
  modo: Modo;
  con: Conexao | null;
  cap: number;
  /** outra fase no lugar da do capítulo (o Quintal de Treino); `cap` continua valendo para o tema, a música e o HUD */
  fase?: Fase;
  /** título no HUD e na tela de carregamento no lugar de "Capítulo N" */
  titulo?: string;
  /** começar da lanterna guardada (botão "Continuar"; L2b) */
  retomada?: ResumoLanterna;
  /** solo: quem controla o personagem do outro assento. Padrão: o Companheiro do jogo (L6,
   *  src/core/companheiro/companheiro.ts), com o mapa de apoio do capítulo carregado sob demanda. */
  companheiro?: (f: Fase) => ControladorAssento;
  qualidade: Qualidade;
  hud: Hud;
  /** anfitrião/treino: chamado uma vez, um pouco depois de os dois tocarem o pedaço da estrela */
  aoConcluir: (e: Estado) => void;
  /** dupla: o outro aparelho parou de mandar (entradas, no anfitrião; instantâneos, no convidado) por
   *  SUMIDO_MS com o jogo rodando (on), ou voltou (off). O fluxo pausa com aviso (R26). */
  aoSumir?: (on: boolean) => void;
  /** campanha (solo/anfitrião): uma lanterna nova acendeu (estado depois do passo). O fluxo grava a retomada. */
  aoLanterna?: (e: Estado) => void;
}

/** anfitrião: a última entrada do convidado vale no máximo este número de ticks sem entrada nova (100 ms); depois
 *  vira neutra (a página dele congelou, o app foi para segundo plano sem avisar). Com a fila de até 6 entradas
 *  (MAX_FILA) e os 6 ticks que a Bruna leva para frear de 5,2 m/s, ela para em ≤ 18 ticks (0,3 s) depois da última
 *  mensagem. Contado em ticks de jogo, e não em ms reais: num aparelho lento os dois lados andam no mesmo ritmo. */
export const TICKS_ENTRADA_VALIDA = 6;
/** sem nada do outro aparelho por este tempo, com o jogo rodando: pausa com "… saiu do jogo" */
export const SUMIDO_MS = 1500;

const DEPURAR = new URLSearchParams(location.search).has('debug');
/** ⇄ existe no treino e no solo (em dupla cada um tem o seu personagem) */
export const podeTrocar = (m: Modo) => m === 'treino' || m === 'solo';

export class Partida {
  readonly fase: Fase;
  readonly cap: number;
  /** null até a montagem (em etapas, atrás da tela de carregamento) terminar */
  private cena: Cena | null = null;
  private controles: Controles | null = null;
  private estado: Estado;
  private ultimo: Estado;
  /** anfitrião: entradas do convidado, uma por tick (src/net/predicao.ts) */
  private remota = new EntradasDoConvidado();
  /** convidado: predição do próprio personagem */
  private preditor: Preditor | null = null;
  private euControlo: number;
  private buffer: { t: number; s: Estado }[] = [];
  private eventosPendentes: string[] = [];
  private eventosParaEnviar: string[] = [];
  private pausada = false;
  private vivo = true;
  private concluiuEm = 0;
  private avisou = false;
  /** gancho de teste: entradas gravadas dos dois jogadores, uma por tick (anfitrião/treino) */
  private roteiro: [Input, Input][] | null = null;
  /** gancho de teste: passos de simulação por passo de tempo (1 = tempo real) */
  private aceleracao = 1;
  /** gancho de teste: quantos eventos de cada tipo este aparelho mostrou (ex.: 'derrota', 'estrelinha') */
  private contagem: Record<string, number> = {};
  /** gancho de teste (anfitrião/treino): posições [x0, y0, x1, y1] dos últimos 512 ticks, para conferir a sincronia */
  private historico = new Float32Array(512 * 4);
  /** quem controla cada personagem (pessoa neste aparelho, pessoa remota ou o jogo); o laço só pede a entrada */
  private assentos: [ControladorAssento, ControladorAssento];
  /** entrada lida dos controles neste quadro (o assento da pessoa devolve esta) */
  private local: Input = INPUT_NEUTRO;
  /** última lanterna vista (para avisar aoLanterna uma vez por lanterna) */
  private lanternaVista: number;
  /** Quintal: tick em que cada boneco foi derrotado (0 = vivo) */
  private bonecos: number[] = [];
  private indicador: IndicadorParceiro;
  /** balões de fala e dicas (src/ui/baloes.ts; L8a) */
  private baloes: Baloes | null = null;
  /** painel ?diag=1 (src/ui/diag.ts) */
  private diag: Diag | null = null;
  /** dupla: quando chegou a última mensagem de jogo do outro aparelho ('in' no anfitrião, 'st' no convidado) */
  private ultimaDoOutro = 0;
  /** dupla: intervalo típico (média móvel, ms) entre as mensagens de jogo do outro aparelho */
  private intervaloDoOutro = 50;
  /** gancho de teste: tick do anfitrião quando chegou a última mensagem do outro */
  private tickUltimaDoOutro = 0;
  /** mensagens de jogo recebidas do outro: o prazo de "saiu" só vale depois de 10 (o intervalo típico começando a ser aprendido;
   *  o começo da fase tem quadros longos de carga e compilação) */
  private recebidas = 0;
  /** anfitrião: ticks seguidos sem entrada nova do convidado */
  private semEntrada = 0;
  private sumido = false;
  private ajustar = () => { this.cena?.redimensionar(innerWidth, innerHeight); this.indicador?.recalcular(); this.desenhouPausada = false; };
  /** pausada: a cena já foi desenhada uma vez (não precisa redesenhar até continuar ou mudar o tamanho) */
  private desenhouPausada = false;

  constructor(private o: OpcoesPartida) {
    this.cap = o.cap;
    this.fase = o.fase ?? faseDoCap(o.cap);
    this.estado = o.retomada && o.retomada.cap === o.cap ? retomar(this.fase, o.retomada) : estadoInicial(this.fase);
    this.lanternaVista = this.estado.checkpoint;
    this.ultimo = this.estado;
    this.euControlo = o.modo === 'convidado' ? 1 : 0;
    this.assentos = this.montarAssentos();
    if (o.modo === 'convidado') this.preditor = new Preditor(this.fase, 1, (m) => o.con?.enviar({ t: 'in', i: m.i as Input, seq: m.seq, l: m.l as Input[] }));
    this.indicador = new IndicadorParceiro($('#indicador'), this.fase);
    // o gancho da partida anterior sai já (não prende a fase velha na memória, R54; os testes esperam o novo)
    delete (window as unknown as { __edm?: unknown }).__edm;
    // R33: a tela de carregamento é pintada ANTES de montar a fase; a montagem vem depois, em etapas
    mostrarTela('jogo');
    $('#bt-trocar').hidden = !podeTrocar(o.modo);
    this.carga = mostrarCarregando(o.cap, o.titulo);
    void this.montar();
  }

  /** medidas da carga (gancho de teste e painel ?diag): toque → tela pintada → pronta, em ms de performance.now() */
  readonly carga: Carga;

  private async montar() {
    const o = this.o;
    await quadroPintado();
    this.carga.pintada = performance.now();
    if (!this.vivo) return;
    // um canvas novo por fase (o contexto WebGL anterior é descartado em destruir())
    const velho = $<HTMLCanvasElement>('#canvas');
    const canvas = velho.cloneNode() as HTMLCanvasElement;
    velho.replaceWith(canvas);
    const cena = (this.cena = new Cena(canvas, this.fase, o.qualidade, { adiar: true }));
    this.ajustar();
    addEventListener('resize', this.ajustar);
    const ok = await cena.montar(this.estado, (f, etapa) => this.carga.progresso(f, etapa), () => this.vivo);
    if (!ok || !this.vivo) return;
    this.controles = new Controles($('#controles'));
    if (DIAG) this.diag = criarDiag(cena.renderer);
    this.baloes = new Baloes(this.fase, o.cap);
    this.montarLeque();
    // cada celular segue o próprio personagem; no treino, o controlado (⇄ troca a câmera junto)
    const seguir = () => { cena.seguir(this.euControlo); this.indicador.configurar(this.euControlo); };
    seguir();
    $('#bt-trocar').onclick = () => this.trocar(this.euControlo === 0 ? 1 : 0);
    this.seguirCamera = seguir;
    o.hud.configurar(o.cap, this.euControlo, o.titulo);
    som.tocarMusica(o.cap);
    // gancho de teste e depuração. roteiro/acelerar só valem no anfitrião e no treino (o convidado não simula):
    // roteiro(lista) recomeça a fase e joga as entradas gravadas (uma [P1, P2] por tick); acelerar(k) roda k passos
    // por passo de tempo, para o teste não demorar o tempo real da fase.
    (window as unknown as { __edm: unknown }).__edm = {
      estado: () => this.ultimo, modo: o.modo, cap: o.cap, fase: this.fase.id, info: () => cena.info(),
      /** quem controla cada personagem: 'pessoa' (este aparelho), 'remoto' (o outro aparelho) ou 'ia' (o jogo) */
      assentos: () => this.tipos(),
      /** personagem que este aparelho controla */
      eu: () => this.euControlo,
      /** carga desta fase: tocou, pintada, pronta (ms) e a duração de cada etapa */
      carga: () => this.carga.resumo(),
      /** câmera deste aparelho: quem segue, fração da tela de cada personagem (projetada), enquadramento e indicador */
      camera: () => ({ ...cena.medirCamera(this.ultimo), indicador: { ...this.indicador.ultimo } }),
      roteiro: (lista: [Input, Input][]) => {
        if (o.modo === 'convidado') return false;
        this.estado = estadoInicial(this.fase); this.roteiro = lista; this.acumulado = 0; this.concluiuEm = 0; this.avisou = false;
        this.lanternaVista = this.estado.checkpoint;
        return true;
      },
      contagem: () => ({ ...this.contagem }),
      /** dupla: intervalo típico (ms) entre as mensagens do outro aparelho e o prazo para "saiu do jogo" (R26) */
      sumico: () => ({ intervalo: this.intervaloDoOutro, prazo: Math.max(SUMIDO_MS, 8 * this.intervaloDoOutro), ultimaEm: this.ultimaDoOutro, ultimaTick: this.tickUltimaDoOutro }),
      /** ?diag=1: custo do painel por quadro (ms) e o relatório que o botão "Copiar" manda */
      diag: () => (this.diag ? { ...this.diag.custo(), gpu: this.diag.gpu, relatorio: this.diag.relatorio() } : null),
      /** programas de shader vivos (nome e começo da chave): para achar compilação no meio do jogo (R38) */
      programas: (cheia = false) => (cena.renderer.info.programs ?? []).map((p) => (cheia ? `${p.name}|${p.cacheKey}` : `${p.name} ${String(p.cacheKey).slice(0, 60)}`)),
      /** convidado: medidas da predição (reconciliações, maior erro em m, saltos, entradas sem confirmação) */
      predicao: () => (this.preditor ? { ...this.preditor.medidas } : null),
      /** posições dos dois no tick t (anfitrião/treino; só os últimos 512 ticks) */
      posicoes: (t: number) => {
        if (o.modo === 'convidado' || t < 0 || t > this.estado.tick || this.estado.tick - t >= 512) return null;
        const k = (t % 512) * 4, h = this.historico;
        return [[h[k], h[k + 1]], [h[k + 2], h[k + 3]]];
      },
      /** balões: opção, os que estão na tela (retângulos), os que já saíram e os obstáculos medidos */
      baloes: () => this.baloes?.medidas() ?? null,
      baloesLugares: (a: Parameters<Baloes['testarLugares']>[0]) => this.baloes?.testarLugares(a) ?? null,
      acelerar: (k: number) => { this.aceleracao = Math.max(1, Math.min(60, Math.round(k) || 1)); },
      /** solo: o companheiro do jogo (o que faz, o que pede, contadores do plano B) e um comando a ele */
      companheiro: () => { const c = this.companheiro; return c ? { temMapa: c.temMapa, papel: c.papelAtual, fala: c.fala ? { ...c.fala } : null, estat: { ...c.estat, trechos: c.estat.trechos.map((t) => ({ ...t })) } } : null; },
      comandar: (c: Comando) => this.comandar(c),
    };
    this.carga.terminar();
    this.anterior = performance.now();
    requestAnimationFrame(this.quadro);
  }

  /** Mensagens de jogo vindas da rede ('in' no anfitrião, 'st' no convidado). */
  receber(m: Mensagem) {
    if (m.t === 'in' || m.t === 'st') this.voltou();
    if (m.t === 'in') this.remota.receber(m);
    else if (m.t === 'st') {
      const s = restaurar(this.fase, m.s);
      // o anfitrião recomeçou a fase (o tick voltou): não interpola entre a fase velha e a nova (R86)
      const ult = this.buffer[this.buffer.length - 1];
      if (ult && s.tick < ult.s.tick) this.buffer = [];
      this.buffer.push({ t: performance.now(), s });
      this.eventosPendentes.push(...s.eventos);
      this.preditor?.receber(s, m.s.sq);
      while (this.buffer.length > 8) this.buffer.shift();
    }
  }

  /** chegou mensagem de jogo do outro aparelho */
  private voltou() {
    const t = performance.now();
    if (this.ultimaDoOutro && !this.pausada) this.intervaloDoOutro += (Math.min(5000, t - this.ultimaDoOutro) - this.intervaloDoOutro) * 0.1;
    this.ultimaDoOutro = t;
    this.tickUltimaDoOutro = this.estado.tick;
    this.recebidas++;
    if (this.sumido) { this.sumido = false; this.o.aoSumir?.(false); }
  }

  /** Estado simulado agora (solo/anfitrião/treino) para gravar a retomada ao sair do app; null no convidado, antes
   *  da fase montar e depois do pedaço da estrela. */
  estadoParaGravar(): Estado | null {
    if (this.o.modo === 'convidado' || !this.cena || this.estado.concluida) return null;
    return this.estado;
  }

  /** Este aparelho vai para segundo plano: solta os controles (o fluxo pausa e avisa o outro). */
  soltar() { this.controles?.limpar(); }

  pausar(on: boolean) {
    this.pausada = on;
    this.desenhouPausada = false;
    // ao pausar, solta os botões, mas o joystick que continua segurado segue valendo; ao continuar, nada é solto: o
    // polegar no joystick (ou que voltou a ele durante a pausa: a sobreposta deixa o toque passar fora do cartão) já
    // vale sem levantar e tocar de novo (R27). Pausada, a entrada local é ignorada de qualquer jeito.
    if (on) { this.controles?.limpar({ manterJoystick: true }); this.remota.limpar(); }
    // o prazo de "sumiu" só conta com o jogo rodando e depois da primeira mensagem do outro
    if (!on && this.ultimaDoOutro) this.ultimaDoOutro = performance.now();
    this.preditor?.limpar();
  }

  destruir() {
    this.vivo = false;
    removeEventListener('resize', this.ajustar);
    this.indicador.esconder();
    this.baloes?.destruir();
    for (const f of this.desligarLeque) f();
    this.leque?.remove();
    this.carga.esconder();
    this.diag?.destruir();
    this.controles?.destruir();
    this.cena?.renderer.dispose();
    this.cena?.renderer.forceContextLoss();
  }

  /** assentos pelo modo: treino [pessoa, parado], solo [pessoa, companheiro], anfitrião [pessoa, remoto] (⇄ troca
   *  quem é a pessoa no treino e no solo). O convidado não simula (os assentos dele não são usados). */
  private montarAssentos(): [ControladorAssento, ControladorAssento] {
    const o = this.o;
    const pessoa = new AssentoEntrada('pessoa', () => this.local);
    if (o.modo === 'anfitriao') return [pessoa, new AssentoEntrada('remoto', () => this.entradaDoConvidado())];
    const outro = o.modo === 'solo' ? (o.companheiro ?? ((f: Fase) => this.criarCompanheiro(f)))(this.fase) : new AssentoParado();
    return this.euControlo === 0 ? [pessoa, outro] : [outro, pessoa];
  }

  /** solo: o Companheiro do jogo; o mapa de apoio do capítulo chega depois (até lá ele só segue). O Quintal não tem
   *  mapa: lá ele segue de forma simples. */
  private criarCompanheiro(f: Fase): Companheiro {
    const c = new Companheiro(f);
    if (f.id === faseDoCap(this.o.cap).id) void carregarApoio(this.o.cap).then((m) => { if (m && this.vivo) c.definirMapa(m); }).catch(() => { /* sem mapa: só segue */ });
    return c;
  }

  /** o companheiro do jogo em campo (solo), seja qual for o assento dele depois do ⇄ */
  private get companheiro(): Companheiro | null {
    const c = this.assentos.find((s) => s instanceof Companheiro);
    return (c as Companheiro | undefined) ?? null;
  }

  /** Comando ao companheiro (rosto do parceiro no HUD; teclas C, V e B). */
  comandar(c: Comando) {
    const comp = this.companheiro;
    if (!comp || this.pausada) return false;
    comp.comandar(c, this.estado.tick);
    const quem = this.assentos.indexOf(comp) as 0 | 1;
    const txt = c === 'vem' ? 'Tô indo!' : c === 'espera' ? 'Tá bom, eu espero aqui.' : 'Deixa que eu ajudo!';
    this.baloes?.falar(quem, `cmd:${c}:${this.estado.tick}`, txt, this.estado.tick);
    this.fecharLeque();
    return true;
  }

  private falaVista = '';
  /** o pedido do companheiro (src/core/companheiro: Fala) vira balão dele, com o botão pedido piscando */
  private mostrarFalaDoCompanheiro() {
    const comp = this.companheiro;
    const fala = comp?.fala;
    if (!comp || !fala) return;
    const chave = `${fala.id}|${fala.acao}|${fala.desde}|${fala.nivel}`;
    if (chave === this.falaVista) return;
    this.falaVista = chave;
    if (fala.acao === 'nada' && fala.id === 'reagrupar' && fala.nivel === 0) return;
    const quem = this.assentos.indexOf(comp) as 0 | 1;
    const botao = fala.botao === 'mao' ? '#bt-mao' : fala.botao === 'pulo' ? '#bt-pulo' : undefined;
    this.baloes?.falar(fala.id === 'atalho' ? 2 : quem, `comp:${chave}`, fala.texto, this.estado.tick, botao);
  }

  /** leque de comandos embaixo do rosto do parceiro (solo) */
  private leque: HTMLElement | null = null;
  private montarLeque() {
    if (this.o.modo !== 'solo') return;
    const hud = document.getElementById('hud');
    if (!hud) return;
    const el = document.createElement('div');
    el.id = 'leque-comp';
    el.className = 'leque-comp';
    el.hidden = true;
    for (const [c, txt] of [['vem', 'Vem!'], ['espera', 'Espera aí'], ['ajuda', 'Ajuda aqui']] as [Comando, string][]) {
      const b = document.createElement('button');
      b.textContent = txt; b.dataset.cmd = c;
      b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.comandar(c); });
      el.appendChild(b);
    }
    hud.appendChild(el);
    this.leque = el;
    // o rosto do parceiro (o personagem do companheiro) abre o leque; tocar de novo fecha
    for (const id of ['#hud-p1', '#hud-p2']) {
      const r = document.querySelector<HTMLElement>(`${id} .rosto`);
      if (!r) continue;
      const fn = (ev: Event) => {
        const quem = id === '#hud-p1' ? 0 : 1;
        if (quem === this.euControlo || !this.companheiro) return;
        ev.preventDefault();
        if (!this.leque!.hidden) { this.fecharLeque(); return; }
        this.leque!.hidden = false;
        this.leque!.classList.toggle('direita', quem === 1);
      };
      r.addEventListener('pointerdown', fn);
      this.desligarLeque.push(() => r.removeEventListener('pointerdown', fn));
    }
    const teclas = (ev: KeyboardEvent) => {
      if (ev.repeat) return;
      const c: Comando | null = ev.code === 'KeyC' ? 'vem' : ev.code === 'KeyV' ? 'espera' : ev.code === 'KeyB' ? 'ajuda' : null;
      if (c) this.comandar(c);
    };
    addEventListener('keydown', teclas);
    this.desligarLeque.push(() => removeEventListener('keydown', teclas));
  }
  private desligarLeque: (() => void)[] = [];
  private fecharLeque() { if (this.leque) this.leque.hidden = true; }

  private tipos(): [TipoAssento, TipoAssento] {
    if (this.o.modo === 'convidado') return ['remoto', 'pessoa'];
    return [this.assentos[0].tipo, this.assentos[1].tipo];
  }

  private seguirCamera: (() => void) | null = null;

  /** ⇄ (treino e solo): este aparelho passa a controlar o personagem `eu`; o jogo assume o outro no estado em que
   *  ele está (a memória do companheiro é limpa). No solo, bloqueado com alguém no fio, na argola ou no ar. */
  trocar(eu: 0 | 1): boolean {
    if (!podeTrocar(this.o.modo) || eu === this.euControlo) return false;
    if (this.o.modo === 'solo' && this.estado.jogadores.some((j) => j.pendurado || j.segurando || j.argola >= 0 || !j.noChao)) return false;
    const [a, b] = this.assentos;
    this.assentos = [b, a];
    this.euControlo = eu;
    for (const s of this.assentos) s.reiniciar?.();
    this.o.hud.eu(eu);
    this.seguirCamera?.();
    return true;
  }

  /** Quintal: bonecos derrotados voltam ao lugar depois de VOLTA_BONECO s */
  private voltarBonecos() {
    const e = this.estado;
    let novos: ReturnType<typeof inimigosIniciais> | null = null;
    e.inimigos.forEach((n, k) => {
      if (n.vivo) { this.bonecos[k] = 0; return; }
      if (!this.bonecos[k]) { this.bonecos[k] = e.tick; return; }
      if (e.tick - this.bonecos[k] >= VOLTA_BONECO * 60) {
        novos ??= inimigosIniciais(this.fase);
        e.inimigos[k] = novos[k];
        this.bonecos[k] = 0;
      }
    });
  }

  /** anfitrião: a entrada do convidado para este tick; repetir a última só vale por TICKS_ENTRADA_VALIDA ticks */
  private entradaDoConvidado(): Input {
    if (this.remota.tamanho > 0) { this.semEntrada = 0; return this.remota.consumir(); }
    if (++this.semEntrada === TICKS_ENTRADA_VALIDA) this.remota.limpar();
    return this.remota.consumir();
  }

  private anterior = performance.now();
  private acumulado = 0;
  private fps = { n: 0, t: performance.now() };

  /** no máximo 60 quadros por segundo (30 com ?fps=30) mesmo em tela de 90/120 Hz (R39) */
  private limitador = new Limitador(metaDeFps());

  private quadro = (agora: number) => {
    if (!this.vivo || !this.cena || !this.controles) return;
    const cena = this.cena, controles = this.controles;
    if (!this.limitador.quadro(agora)) { requestAnimationFrame(this.quadro); return; }
    // pausada e já desenhada: não redesenha a mesma cena a cada quadro (bateria; a tela da pausa responde na hora)
    if (this.pausada && this.desenhouPausada) { this.anterior = agora; requestAnimationFrame(this.quadro); return; }
    this.desenhouPausada = this.pausada;
    const o = this.o;
    const dt = Math.min(0.1, Math.max(0, (agora - this.anterior) / 1000));
    this.anterior = agora;
    // o convidado lê a entrada uma vez por tick, dentro da predição
    const local = this.pausada || o.modo === 'convidado' ? INPUT_NEUTRO : controles.ler();
    let mostrar: Estado = this.estado;
    let eventos: string[] = [];
    const tSim = this.diag ? performance.now() : 0;

    if (o.modo === 'convidado') {
      const proprios = this.pausada ? [] : this.preditor!.quadro(dt, () => controles.ler());
      const alvo = agora - 100;
      const buf = this.buffer;
      let a = buf[0], b = buf[buf.length - 1];
      for (let i = 0; i < buf.length - 1; i++) if (buf[i].t <= alvo && buf[i + 1].t >= alvo) { a = buf[i]; b = buf[i + 1]; }
      if (a && b) {
        const k = b.t === a.t ? 1 : Math.max(0, Math.min(1, (alvo - a.t) / (b.t - a.t)));
        mostrar = interpolar(this.fase, a.s, b.s, k);
        eventos = [...this.preditor!.filtrarEventos(this.eventosPendentes), ...proprios]; this.eventosPendentes = [];
        this.preditor!.aplicar(mostrar, this.pausada ? 0 : dt);
        mostrar.eventos = eventos;
      } else mostrar = this.ultimo;
    } else if (!this.pausada) {
      this.acumulado += dt * this.aceleracao;
      while (this.acumulado >= DT) {
        this.local = local;
        const ent: [Input, Input] = this.roteiro ? (this.roteiro[this.estado.tick] ?? [INPUT_NEUTRO, INPUT_NEUTRO])
          : [this.assentos[0].entrada(this.fase, this.estado, 0), this.assentos[1].entrada(this.fase, this.estado, 1)];
        passo(this.fase, this.estado, ent);
        if (this.estado.checkpoint !== this.lanternaVista) {
          const nova = this.estado.checkpoint > this.lanternaVista;
          this.lanternaVista = this.estado.checkpoint;
          if (nova) o.aoLanterna?.(this.estado);
        }
        if (this.fase.id === ID_QUINTAL) this.voltarBonecos();
        { const k = (this.estado.tick % 512) * 4, [j0, j1] = this.estado.jogadores; this.historico.set([j0.x, j0.y, j1.x, j1.y], k); }
        eventos.push(...this.estado.eventos);
        this.eventosParaEnviar.push(...this.estado.eventos);
        this.acumulado -= DT;
        if (o.modo === 'anfitriao' && this.estado.tick % 3 === 0) {
          // sq: a última entrada do convidado aplicada (sem ela no roteiro de teste, que ignora o convidado)
          o.con?.enviar({ t: 'st', s: instantaneo(this.fase, this.estado, this.eventosParaEnviar, this.roteiro ? undefined : this.remota.aplicada) });
          this.eventosParaEnviar = [];
        }
      }
      mostrar.eventos = eventos;
    } else {
      this.acumulado = 0;
      mostrar.eventos = [];
    }

    // dupla: o outro aparelho sumiu (página congelada, app em segundo plano sem aviso, sinal ruim)?
    // o prazo cresce se o outro aparelho já vinha mandando devagar (aparelho muito lento, máquina de teste sem GPU):
    // assim só a parada de verdade pausa; acima de 7 s a rede declara a conexão caída
    if ((o.modo === 'anfitriao' || o.modo === 'convidado') && !this.pausada && !this.sumido && this.recebidas >= 10 && agora - this.ultimaDoOutro > Math.max(SUMIDO_MS, 8 * this.intervaloDoOutro)) {
      this.sumido = true;
      o.aoSumir?.(true);
    }

    const tDes = this.diag ? performance.now() : 0;
    cena.desenhar(mostrar, this.pausada ? 0 : dt);
    if (this.diag) {
      const fim = performance.now();
      this.diag.quadro(agora, tDes - tSim, fim - tDes, { qualidade: o.qualidade, ping: o.con?.ping, cargaMs: this.carga.pronta - this.carga.inicio });
    }
    this.indicador.atualizar(mostrar, eventos, cena, this.pausada ? 0 : dt);
    this.baloes?.atualizar(mostrar, eventos, cena, this.pausada ? 0 : dt);
    if (o.modo === 'solo') this.mostrarFalaDoCompanheiro();
    this.ultimo = mostrar;
    o.hud.atualizar(mostrar, eventos);
    for (const ev of eventos) { const tipo = ev.split(':')[0]; this.contagem[tipo] = (this.contagem[tipo] ?? 0) + 1; }
    som.eventos(eventos);
    // música do chefe enquanto o Rei-Pesadelo está vivo e alguém chegou perto da arena
    if ((this.fps.n & 15) === 0) {
      const rei = mostrar.inimigos.find((n) => n.tipo === 'rei' && n.vivo);
      som.tocarMusica(rei && mostrar.jogadores.some((j) => Math.abs(j.x - rei.x) < 16) ? 'chefe' : o.cap);
    }

    this.fps.n++;
    // fps, ping e contagens só com ?debug (R34: o jogador via "24 fps" e achava que estava quebrado)
    if (DEPURAR && agora - this.fps.t > 1000) {
      const inf = cena.info();
      const ping = o.con ? ` · ${Math.round(o.con.ping)} ms` : '';
      $('#hud-info').textContent = `${Math.round((this.fps.n * 1000) / (agora - this.fps.t))} fps${ping} · ${inf.chamadas} ch · ${inf.triangulos} tri`;
      this.fps = { n: 0, t: agora };
    } else if (!DEPURAR && agora - this.fps.t > 1000) this.fps = { n: 0, t: agora };

    // fim do capítulo: deixa a festa do pedaço da estrela aparecer um instante e avisa o fluxo
    if (o.modo !== 'convidado' && this.estado.concluida && !this.avisou) {
      if (!this.concluiuEm) this.concluiuEm = agora;
      else if (agora - this.concluiuEm > 1600) { this.avisou = true; o.aoConcluir(this.estado); }
    }
    requestAnimationFrame(this.quadro);
  };
}
