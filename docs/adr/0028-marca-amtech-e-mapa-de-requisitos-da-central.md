# 0028 · Marca AMTECH na Central e mapa de requisitos: toda camada, receita e jornada tem tela

- **Status:** aceita ao juntar o PR (pedido do Alan em 30/11/2026: "leia todas as camadas, siga os 15 papéis e use a logo da empresa de TI")
- **Data:** 2026-11-30
- **Rever em:** depois da fase A1, junto com as ADRs 0026 e 0027

## Contexto

1. O protótipo das ADRs 0026 e 0027 nasceu das telas, não do setup. As **23 camadas** de `data/ecossistema.json` (481 blocos e 850 conexões),
   as **70 receitas** de `data/central.json` e os **22 fluxos** de ponta a ponta não tinham lugar garantido na Central. Faltavam,
   por exemplo, o cofre (ADR 0025), os custos, o marketing, a Editora e a casa.
2. A logo da empresa de TI foi criada em 23/11/2026: símbolo de neurônio com placas de computador quântico, nome **AMTECH** em
   Space Grotesk Bold e paleta fixa: Azul `#1D3BFF`, Marinho `#0B1437`, Gelo `#EEF2FA` e Branco. Suas regras são respiro da altura do
   "A", símbolo de no mínimo 24 px (abaixo disso, o ícone), e nunca esticar, girar, trocar a cor ou usar gradiente. O kit de 45 arquivos
   ficou num zip e **não está no repositório**.
3. Havia três versões de cor da marca: o Aura (`#0E3A45`), `data/marcas/amtech.json` (`#9A6A26`) e a CSS da Central v1 (`#1f4e79`).
   As regras da logo proíbem trocar a cor dela, e a logo azul ao lado da paleta Aura verde-petróleo ficaria com dois azuis disputando.

## Decisões

### 1. A Central usa a marca AMTECH

| Token | Valor | Uso | Contraste |
|---|---|---|---|
| Marinho | `#0B1437` | trilho, cartão de destaque, texto | 16:1 sobre Gelo |
| Azul AMtech | `#1D3BFF` | ação principal, item ativo, progresso | 6,7:1 com texto branco |
| Gelo | `#EEF2FA` | fundo | — |
| Branco | `#FFFFFF` | cartões | — |
| Texto secundário | `#3B4668` (claro) e `#A9B6DA` (sobre Marinho), do quadro da marca | legendas | 8,3:1 e 8,9:1 |

- **Cores semânticas do Aura continuam:** erro, sucesso, alerta, informação e foco `#4A9DD6`, porque comunicam estado, não marca.
- **Tipografia:** Space Grotesk (títulos e nome), Inter (texto), JetBrains Mono (números e comandos). As três têm licença OFL.
  Na Central de verdade, as fontes são servidas pelo próprio servidor (a CSP não deixa buscar fora).
- **Logo:** o símbolo no trilho (branco sobre Marinho), o ícone no topo do celular, no favicon, no PWA e na Central v1 (`tools/central/static/icone.svg`).
- **O Aura continua** como design system dos **produtos para clientes** (AM Gestão e suítes, RNFT-D01 a D07). A Central é a ferramenta da
  própria AMtech, então leva a marca AMTECH.
- **A fase A0 muda de nome:** de "tokens Aura" para **tokens da marca**. Os valores acima saem de um arquivo só, que gera a CSS da Central.
  No mesmo PR entram as SVGs oficiais da logo no repositório e a unificação de `data/marcas/amtech.json` (hoje com `#9A6A26`).

### 2. `data/central-telas.json`: o mapa da Central

Cada tela declara **as camadas, as receitas e as jornadas** que atende. Esse arquivo gera `docs/central/requisitos.md` (pelo `tools/central/prototipo.py`).
O teste **falha** se alguma camada ou jornada ficar sem tela, se uma receita permitida faltar, se uma proibida aparecer, ou se a barra do celular passar de 5 destinos.

| Tela | Antes | Camadas |
|---|---|---|
| Início | Início | resumo de todas |
| Delegar | Delegar | agentes de IA, assistentes, Claude |
| Estudar | Estudar | estudo e carreira |
| **Criar** | Ensinar | conteúdo, Editora, produtos |
| **Negócios** | Rendas | negócios, vendas, marketing, público, sites, finanças PF, operação do grupo |
| Sistemas | Sistemas | aplicação, nuvem, containers, observabilidade, dados |
| **Setup** | Modo técnico | hardware, segurança e cofre, Windows, Linux |

- **Renomeações:** "Ensinar" virou **Criar** (aulas, conteúdo, livros e produtos saem do mesmo estudo), "Rendas" virou **Negócios** (rendas são
  uma aba; clientes, vendas e marketing também) e "Modo técnico" virou **Setup**, com Visão geral, Cofre, Custos e Requisitos. Os
  endereços antigos (`#ensinar`, `#rendas`, `#tecnico`) levam à tela nova.
- **Abas comuns a toda tela:** **Comandos** (as receitas da tela, com o nível de cada uma: as `pede-ok` vão para "Para você decidir"),
  **Camadas** (os blocos de verdade, com filtro) e **Jornadas** (os fluxos passo a passo, com "Pedir o próximo passo" no Delegar).
  O Ctrl K também procura nos 481 blocos e abre a tela certa já filtrada.
- **Papéis:** os 15 papéis do `CLAUDE.md` têm o requisito de cada um para a Central e o estado no protótipo (atendido, parcial ou falta),
  visíveis no Setup → Requisitos e em `docs/central/requisitos.md`. Hoje: 6 atendidos, 5 parciais e 4 que só a Central de verdade resolve.

### 3. Teste ponta a ponta no repositório

`tools/central/e2e_prototipo.py` roda no Chrome em 390 px e em 1366 px. Ele confere a marca, as 10 telas, as rotas antigas, as abas comuns, o filtro, as jornadas, o Ctrl K nos blocos, o menu fixo lembrado, o Guardar, o laboratório (certo e laço infinito), o modo foco e a aprovação com número.

Fica **fora do CI**, porque precisa de navegador; roda no notebook com `python3 tools/central/e2e_prototipo.py`.

## Consequências

- Ordem: **A0 (tokens da marca e SVGs da logo)** → `just guardar` → A1 (casca com menu opcional, em Jinja2, lendo `data/central-telas.json`) → caixa postal.
- Toda receita nova em `data/central.json` precisa ganhar uma tela em `data/central-telas.json`, ou o `just check` falha. É o que mantém a Central em 100% do setup.
- O artefato da logo no claude.ai continua sendo a referência visual; o repositório passa a ser a fonte da verdade a partir da A0.

## Alternativas descartadas

- **Manter o Aura na Central e pôr só a logo:** a regra da logo proíbe trocar a cor dela, e dois azuis diferentes no mesmo painel parecem erro.
- **Uma tela por camada (23 destinos):** contraria a regra de uma porta só (TDAH). As 23 camadas cabem em 7 destinos, com abas.
- **Gerar as telas sozinhas a partir do ecossistema:** listaria ferramentas, não o trabalho do dia. O mapa é escrito à mão, e só a cobertura é conferida por teste.
