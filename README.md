# Entre Dois Mundos

Aventura cooperativa para dois jogadores, no navegador, pensada para celular na horizontal (Android e iOS) e instalável como PWA.

Natan e Bruna atravessam sete mundos de sonho para juntar os pedaços da estrela do primeiro encontro. Ninguém
vence sozinho: cada capítulo tem trechos em que um precisa do outro.

Jogar: **https://natan130905-spec.github.io/Jogo-casal/** (no celular, deite o aparelho; dá para instalar como
aplicativo pelo menu do navegador, "Adicionar à tela inicial").

## Como jogar
1. O menu tem três modos:
   - **Jogar sozinho**: a campanha sem sala; o outro personagem é o **companheiro do jogo**, que joga de verdade:
     segue sem passar na frente, pula buracos e degraus, fica na placa enquanto você passa, dá impulso (mãos dadas) e
     puxa de cima, ancora o Fio Vermelho, luta com o Estilingue e a Espada e espera você em bolha. Se você aperta ✋ do
     lado dele diante de uma parede alta, ele pula com o impulso e depois te puxa. Quando ele precisa de você, fala
     num balão e o botão pedido pisca (✋, pular, "fica na placa"). Se um trecho não sai: dica aos 20 s, ele tenta
     outra manobra aos 45 s e, aos 60 s, o **Atalho da Dona Lume** leva os dois adiante sem perder nada. Tocar no
     **rosto do parceiro** (canto de cima) abre os comandos **Vem! · Espera aí · Ajuda aqui** (teclado: C, V, B).
     ⇄ troca de personagem (o jogo assume o outro). **Continuar** (aparece depois de jogar) volta à última lanterna
     acesa.
   - **Jogar juntos online**: **Criar sala** (quem cria joga com o Natan/P1 e escolhe os capítulos) → código de 5
     letras e o botão de compartilhar convite (manda um **link** que já entra na sala). A outra pessoa abre o link, ou
     digita o código e toca em **Entrar** (joga com a Bruna/P2). Quem criou pode sair para mandar o link: ao voltar, a
     sala reabre com o mesmo código, e quem está entrando espera até 60 s. Entre redes diferentes (Wi-Fi × 4G) é
     preciso um servidor TURN em `public/rede.json` (veja "Rede" abaixo); **Testar conexão** (menu e sala) mostra o que
     o celular consegue. A jornada é do casal: os dois celulares guardam a mesma e se acertam ao conectar
     (tanto faz quem cria a sala).
   - **Treino**: todos os capítulos liberados e o **Quintal de Treino** (oficina de mecânicas com bonecos que voltam);
     nada do treino conta para a jornada.

   O jogo grava ao acender cada lanterna e ao sair do app (`edm-salvo-v2`; o formato antigo `edm-progresso-v1` é
   migrado uma vez e não é apagado).
2. **Prólogo** em quadrinhos (toque avança, "Pular ››" pula) e o **mapa da jornada**: sete ilhas, uma por capítulo.
   Quem criou a sala escolhe e toca em **Jogar ▶**; o outro vê a mesma tela.
3. Na fase: chegue com os dois ao **pedaço da estrela** no fim e toquem nele juntos. Pelo caminho, pegue
   **estrelinhas** (★ no alto da tela) e devolva a lembrança aos **bichinhos-pesadelo** com as armas de brinquedo ou
   com um pisão (eles estouram em brilho e viram estrelinha). As **lanternas** guardam o ponto de volta (e o jogo grava
   nelas). Balões de fala curtos (Natan, Bruna e a Dona Lume) contam a história e dão a dica da primeira vez de cada
   mecânica; na pausa, **Balões: todos / só história / desligados**.
4. **Vida:** 3 corações cada. Sem corações você vira **bolha**: flutue até o parceiro e encoste para voltar. Se os
   dois virarem bolha, voltam à última lanterna acesa. Cair num vão não tira coração: volta ao chão seguro.
5. Ao concluir: estrelinhas do capítulo (até 3 estrelas grandes), a **lembrança** do casal e o próximo capítulo no
   mapa. No capítulo 7, ao tocarem o pedaço, o Rei-Pesadelo o arranca e foge para a **Arena do Coração** (luta em 3D,
   abaixo); vencendo, vêm a lembrança, o final e os créditos. O capítulo 7 só conta depois da arena (se saírem antes,
   o mapa oferece **Arena do Coração ⚔** no capítulo 7). A jornada fica salva nos dois celulares.

### Controles
| Ação | Celular | Teclado |
|---|---|---|
| Andar (e ⬆/⬇ no fio e na argola) | joystick à esquerda | setas ou WASD |
| Pular (segure para ir mais alto) | ⬆ grande à direita | Espaço, ↑ ou W |
| Atacar com a arma na mão (o botão mostra o ícone dela) | ATACAR | J |
| Próxima arma | ⇆ (toque) | Q |
| Espaço direto da arma (1–4) | — | 1, 2, 3, 4 |
| Mochila do casal (perto de uma lanterna acesa) / dar ao parceiro (longe dela) | ⇆ (segure) | Tab / G |
| Mão: dar a mão (impulso), puxar, ancorar ou soltar o Fio Vermelho, agarrar argola, empurrar | ✋ | E ou Shift |
| Trocar de personagem (só sozinho e no treino) | ⇄ no alto | — |
| Comandos ao companheiro (só sozinho): Vem! · Espera aí · Ajuda aqui | toque no rosto do parceiro | C · V · B |
| Pausa (os dois param) | ❚❚ | Esc ou P |

Os botões respondem ao encostar o dedo, então dá para pausar ou trocar com o polegar ainda no joystick. ✕, Sair e
"Mapa da jornada" pedem um segundo toque para confirmar. Se um dos dois sai do app, o jogo pausa e o outro vê o aviso.

**Armas de brinquedo** (cada um tem 4 espaços; não há fogo amigo):
- **Estilingue de Xuxinha**: 3 pedrinhas que voltam sozinhas (nunca acaba). Atira em arco com mira assistida;
  segurar carrega um tiro mais forte. Um tiro que bate no Rei de escudo fechado vira miçanga.
- **Espada de Papelão**: corpo a corpo, combo de 3 golpes (o último mais forte). Corta o barbante.
- **Martelo de Brinquedo** (no baú do cap. 1): quebra o bloco rachado; no ar, ATACAR faz a martelada em área.
- **Miçangas** (de bichinhos, lanternas e tiros defendidos) recarregam a arma de munição mais vazia.
- No cap. 1: o **alvo-sino** (acerte com o Estilingue) e o **barbante** (corte com a Espada) soltam estrelinhas, o
  **baú** no topo da pirâmide guarda o Martelo e o **bloco rachado** logo depois se quebra com ele. Todos são opcionais: tudo o que é obrigatório se vence com o
  Estilingue e a Espada.

Truques de casal: **de mãos dadas** (✋ perto do outro) um pulo vira impulso para alcançar o que é alto; quem está em
cima segura ✋ e puxa o parceiro. No **Fio Vermelho**, quem está firme segura ✋ (âncora) e o outro pendura, balança
com o joystick, sobe com ⬆ ou segurando o pulo e solta com ✋.

### Controles da Arena do Coração (3D, fim do capítulo 7)
| Ação | Celular | Teclado |
|---|---|---|
| Andar (relativo à câmera, que trava no Rei) | joystick à esquerda (a base vai até o polegar) | WASD ou setas |
| Golpe: Espada da Aurora / Lança de Pétala (toques seguidos = combo de 3) | ⚔ grande à direita | J |
| Lança-Estrelas (segure: 3 por segundo) | ✨ | K |
| Pular (a onda de choque passa por baixo) | ⬆ | Espaço |
| Esquiva (rolamento com invencibilidade curta) | ↻ | Shift |
| Poder da arma (barra em volta do ★; acende cheia). Os dois a até 3 s = Golpe do Fio Vermelho | ★ | Q |

HUD da arena: rostos, corações e barra de poder de cada um, vida do Rei com as 3 fases marcadas e o aviso "Usem o
poder juntos!". Um pilar de cristal entre a câmera e você fica pontilhado, para não esconder o personagem. Detalhes
da luta: `docs/ARENA_FINAL.md`.

### Capítulos
| # | Capítulo | O que tem de novo |
|---|---|---|
| 1 | Pequenos em um mundo gigante (brinquedos) | placas dos dois lados da tampa, mãos dadas, trenzinho, portão de prateleira |
| 2 | A floresta dos sonhos | dois abismos com o Fio Vermelho (um segura, o outro balança), folhas que caem |
| 3 | A cidade do tempo | ponteiros que giram (pulo na hora certa), portas duplas, portão do tempo |
| 4 | O oceano das lembranças | bolhas-elevador, argolas de pêndulo, fio entre o píer e a jangada, barquinho |
| 5 | O reino dos doces | gelatinas que quicam, biscoitos que caem, chuva de bichinhos, muro de chocolate |
| 6 | O labirinto dos espelhos | dois corredores (em cima e embaixo): a placa de cada porta está no corredor do outro |
| 7 | O coração do universo | o Fio Vermelho o tempo todo, ilhas que se movem e o Rei-Pesadelo (3 fases, ponto fraco) |

Cada capítulo tem de 184 a 220 m, 33 a 46 estrelinhas e trechos secretos; os bots de teste levam de 54 a 123 s
(um casal de verdade, de 2 a 4 minutos — estimativa, falta medir com gente).

## Tecnologia (decisões da equipe)
| Parte | Escolha | Por quê |
|---|---|---|
| 3D | Three.js | leve, maduro, roda em WebGL no Redmi e no iPhone; a equipe já domina |
| Linguagem/build | TypeScript + Vite | tipos, build rápido, divisão de código |
| Física | própria, determinística, passo fixo de 60 Hz (`src/core/sim.ts`) | plataforma 2.5D não precisa de motor físico pesado; testável em Node |
| Multiplayer | WebRTC (PeerJS): sala por código, anfitrião roda a simulação, convidado envia comandos e interpola instantâneos (100 ms) | sem servidor próprio; sinalização pública do PeerJS; STUN público + TURN configurável (`src/net/ice.ts`, `public/rede.json`) para redes diferentes |
| PWA | manifesto (tela cheia, paisagem) + service worker | adicionar à tela inicial e abrir como aplicativo |

## Arte
- Referência oficial: `docs/arte/conceito.png` (floresta mágica crepuscular roxo/dourado, personagens chibi).
- Tudo é procedural (geometria, shaders e texturas em canvas): nenhum arquivo de terceiros e nenhum crédito pago gasto.
  Se um recurso CC0 for usado no futuro, registre-o em `docs/arte/LICENCAS.md`.
- Cenário: `src/render/cenario.ts`, `ceu.ts`, `agua.ts`, `efeitos.ts`, `materiais.ts`. Personagens: `src/render/personagem.ts`.
- Qualidades: **alta** = sombras reais (só dos personagens e porteiras, 1024², câmera de sombra justa ao quadro) +
  bloom seletivo, com MSAA 4× no alvo do compositor; **média** e **baixa** = sombra-bolha (a média com MSAA no canvas;
  a baixa sem névoa em camadas). Resolução dinâmica abaixo de 40 fps (`?resfixa` desliga). `?debug=1` mostra fps,
  ping, chamadas e triângulos no HUD (sem ele, nada de fps na tela). `?diag=1` abre o painel de diagnóstico para medir
  no celular (fps, tempo de quadro, GPU real, memória, carga; toque para abrir e "Copiar relatório"). `?fps=30` limita a
  30 quadros/s (o padrão é 60, também em telas de 90/120 Hz).
- Carga da fase: a tela de carregamento é pintada antes de montar a fase; a montagem é feita em etapas e os shaders são
  compilados com `compileAsync` atrás dela (nenhuma compilação no meio do jogo).
- Orçamento (Redmi Note 11, média): ≤ 80 chamadas e ≤ 250 mil triângulos. Medido em 2026-11-23 percorrendo a fase
  (Pixel 7 em paisagem): baixa ≤ 23 chamadas / 65 mil tri; média ≤ 26 / 144 mil; alta ≤ 45 / 320 mil.
- Comparação conceito × jogo: `test-out/final_comparacao.png`. Página de poses: `test/retrato/` (só no `npm run dev`).
- Elementos de jogo (2026-11-24): bichinhos-pesadelo (`bichinhos.ts`: bolotinha, morcego-sono, cogumelo-bravo,
  espinhudo e Rei-Pesadelo, com piscada, cara de dor e estouro em brilho), estrelinhas, lanternas, argolas,
  plataformas especiais e o Fio Vermelho em catenária (`elementos.ts`), partículas instanciadas em 2 chamadas
  (`particulas.ts`), temas dos 7 capítulos (`tema.ts` + adereços em `aderecos.ts`; `fase.tema` ou o capítulo escolhe;
  `?tema=` força para conferir). Medido na vitrine (Pixel 7 paisagem, oficina de mecânicas e capítulo 1): média
  ≤ 45 chamadas / 158 mil tri; baixa ≤ 33 / 65 mil; alta ≤ 59 / 355 mil (Rei na tela).
- **Medido nos 7 capítulos de ponta a ponta** (2026-11-24, `test/e2e/capitulos.mjs`, Pixel 7 em paisagem, máximo de
  chamadas / triângulos por capítulo). Padrão do jogo: **média** (a alta é só por escolha no menu).

  | Qualidade | Cap. 1 | Cap. 2 | Cap. 3 | Cap. 4 | Cap. 5 | Cap. 6 | Cap. 7 |
  |---|---|---|---|---|---|---|---|
  | baixa | 31 / 48 mil | 33 / 100 mil | 42 / 67 mil | 33 / 57 mil | 38 / 59 mil | 39 / 62 mil | 34 / 57 mil |
  | **média** (≤ 80 / 250 mil) | 35 / 64 mil | 37 / 217 mil | 46 / 114 mil | 38 / 93 mil | 42 / 98 mil | 42 / 79 mil | 42 / 91 mil |
  | alta (sombras + brilho) | 56 / 149 mil | 59 / 488 mil | 70 / 234 mil | 60 / 218 mil | 65 / 222 mil | 68 / 185 mil | 64 / 204 mil |
- Vitrine dos elementos (só no `npm run dev`): `test/vitrine/?fase=<id>&tema=<chave>`; capturas automáticas:
  `PORTA=4821 node test/vitrine/capturar.mjs [cena…]` → `test-out/vitrine/`.

## Desenvolvimento
```
npm install
npm run dev          # servidor local
npm test             # testes da simulação (vitest)
npm run build        # gera dist/ (site estático)
node test/e2e/dupla.mjs   # dois "celulares" (Pixel 7 × iPhone 14) conectando por código (servidor PeerJS local)
node test/e2e/capitulos.mjs treino baixa,media,alta   # os 7 capítulos de ponta a ponta, medindo o orçamento
node test/e2e/capitulos.mjs dupla                     # os 7 capítulos em dupla, conferindo a sincronia
node test/e2e/arena.mjs [treino|dupla]                 # Arena do Coração: controles, HUD, luta inteira, final e créditos
node test/e2e/interface.mjs [--so treino|dupla]        # L1: botões com o polegar no joystick, confirmações, carga, ?diag, iPhone, segundo plano
node test/e2e/solo.mjs                                # L2b: campanha sem sala, salvar/recarregar/Continuar, Quintal (T12), quem cria a sala
node test/e2e/companheiro.mjs                         # L6: solo com o companheiro no navegador (tampa, caixa alta, balões, comandos)
node test/e2e/baloes.mjs                              # L8a: balões fora dos controles nos 4 tamanhos, falas iguais na dupla, opção na pausa
node test/e2e/rede.mjs [socket|congelado|link|teste|relay]  # rede: quem criou a sala fora do jogo 30 s, link de convite, Testar conexão, TURN local (TURN_MODULO=…/node-turn)
npm run test:lento                                    # busca completa de alcance, janela e visibilidade (≈ 15 min)
node tools/revisao/qa/fatia1_toque.mjs                # QA: joga pelo toque (CDP, vários dedos) em 844×390 e 915×412
```
Os testes e2e usam o `dist/` (rode `npm run build` antes). Para jogar um capítulo inteiro no navegador, eles gravam as
entradas dos bots cooperativos (`test/fases/bot.ts` e `test/fases/planos/`) na simulação em Node e as reproduzem no
jogo com `window.__edm.roteiro(lista)` (a simulação é determinística); `window.__edm.acelerar(k)` encurta o tempo.
O `dupla.mjs` confere: sala, prólogo, mapa, andar, pular, ataque do convidado, pausa, o capítulo 1 inteiro (tiro em
bichinho, estrelinhas, mesmo placar e posições nos dois, capítulo concluído, progresso salvo) e a conexão perdida.
Capturas em `test-out/` e `test-out/capitulos/`. Portas: `PORTA` (preview) e `PORTA_SINAL` (PeerJS; `0` = porta livre).

Arena do Coração (3D): o `arena.mjs` segura as teclas por ticks de jogo (não por milissegundos), mede o fps e aceita
`LIMITE_LUTA` (segundos reais por luta gravada, padrão 900): sem GPU (SwiftShader) a arena roda a poucos quadros por
segundo e a luta inteira leva minutos. Vitrine da arena: `/test/vitrine/arena.html` no `npm run dev` (bots lutando;
WASD/J/K/Espaço/Shift/Q assumem, Tab troca, B liga/desliga os bots); capturas por fase, poder e pose:
`PORTA=4822 Q=baixa|media|alta W=844 H=390 node test/vitrine/capturar_arena.mjs [inicio recorte fase1 fase2 fase3
poderes vitoria …]` → `test-out/arena/<q>/`. Orçamento, balanceamento e limites: `docs/ARENA_FINAL.md`.

## Rede (jogar em casas diferentes)

O TURN padrão do PeerJS (`eu-0/us-0.turn.peerjs.com`) não existe mais (REGISTRO R91). Sem TURN, entre um celular no
4G e outro num Wi-Fi a conexão pode não passar. Para ligar um TURN gratuito:

1. Crie uma conta gratuita na Metered (Open Relay, 20 GB/mês, https://www.metered.ca/tools/openrelay/) e um app.
2. Copie o endereço de credenciais: `https://<app>.metered.live/api/v1/turn/credentials?apiKey=<chave>`. Essa chave é
   feita para ir no navegador.
3. Ponha em `public/rede.json`, no campo `"turnApi"`, e publique. Também aceita `"iceServers": [{ "urls": "turn:…",
   "username": "…", "credential": "…" }]` ou as variáveis de build `VITE_TURN_URLS`, `VITE_TURN_USUARIO`,
   `VITE_TURN_SENHA` e `VITE_TURN_API`.
4. No celular, abra **Testar conexão**: "Retransmissão (TURN): funciona" quer dizer que o jogo passa entre redes
   diferentes.

Para diagnóstico, `?ice=relay` força a retransmissão e `?debugrede=1` liga o log do PeerJS.

