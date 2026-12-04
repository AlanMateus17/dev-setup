# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [2.89.0] - 2026-12-04

### Adicionado
- **N5 parte 1 (ADR 0031): a tela da Central em Next.js 16 + TypeScript + Tailwind 4** (`apps/central-web`, `127.0.0.1:8710`), no desenho do canvas aprovado em 04/12 ("Minha AMtech — tela Ajustes (N5)"):
  - Entrar, Boas-vindas (perfis Estudar, Ensinar, Cuidar de um negócio e Organizar a vida; Texto maior e Alto contraste valem na hora), casca com trilho de 6 áreas no computador e barra de 5 no celular.
  - Início com saudação no fuso de Brasília, caixa "O que você quer fazer hoje?" (o assistente chega na N7, e a caixa diz isso sem fingir), "Precisa da sua resposta" com as aprovações reais do motor ("Agora não" e "Pode fazer"; a pessoa comum vê "Esperando o dono aprovar") e cartões só das áreas escolhidas.
  - Ajustes com perfis e conforto (Modo simples, Texto maior, Alto contraste), gravados na hora, e Sair. Aparência, silêncio, aparelhos, conta e pessoas ficam para a parte 2; os dados dos cartões do Início, para a parte 3.
  - Segurança: o navegador nunca fala com o motor (só o servidor do Next, repassando o cookie HttpOnly + SameSite=Strict); CSP com nonce novo a cada página, sem `unsafe-inline`; nenhum atributo `style=`.
- `/api/eu` no motor (GET e PUT), com contrato em Zod e no OpenAPI: perfis e conforto por pessoa, em qualquer aparelho. Migração do Prisma `0002_conforto` (tabela `central_conforto`, com CHECK dos 4 perfis).
- Alto contraste com tokens próprios em `data/tokens-marca.json`, conferidos a 7:1 (WCAG AAA); `tools/central/tokens.py` gera `apps/central-web/app/marca.css` e copia as fontes.
- `just central-web instalar | testar | iniciar | e2e` (`tools/central/nextweb.py`); o `just check` roda o build, o tsc, o Vitest (36 testes) e o Playwright de ponta a ponta (12 cenários no computador e no celular, com Postgres descartável, motor compilado e usuários de teste). O CI instala o Chromium do Playwright.
- Teste de linguagem da N5: toda tela comum é conferida contra os termos proibidos de `data/coerencia.json` (texto, rótulos de acessibilidade e placeholders), no Vitest e no navegador.

### Corrigido
- Motor compilado (`dist/`) procurava `data/central.json` uma pasta acima: `/api/aprovacoes` e `/api/rodar` davam erro 500 fora dos testes. Agora a raiz é achada subindo até o arquivo (teste novo cobre `src/` e `dist/src/`).
- `just central-api testar` gera o cliente do Prisma de novo quando o esquema é mais novo (depois de um `git pull` com migração, o tsc falhava sem dizer por quê).
- `/api/aprovacoes` traz a descrição em português de cada pedido; a tela mostra a primeira frase, nunca o nome técnico.

## [2.87.0] - 2026-12-02

### Adicionado
- **N4 da ADR 0031: executor, allowlist, aprovações e cofre no motor NestJS, com as mesmas regras do FastAPI.**
  - **Allowlist** (`apps/central-api/src/receitas/allowlist.ts`): o mesmo `montar()` do Python, lendo o `data/central.json` a cada pedido. Os padrões casam com o valor inteiro, o corte e o espaço em branco contam como no Python, o nome que começa com "-" é recusado, o campo desconhecido também, e opção pode subir ou baixar o nível.
  - **Teste cruzado da allowlist:** 3.990 pedidos montados a partir do `data/central.json` de verdade (todas as receitas, campos, subcomandos e opções, mais injeção, emoji e caracteres de controle). Para cada pedido, a decisão do NestJS (roda ou não, com que argumentos e em que nível) é comparada com a resposta ao vivo do Python (`allowlist.py --montar-lote`), e todas são iguais.
  - **Executor:** roda o just como lista de argumentos, sem shell, num grupo de processos próprio. O ambiente é mínimo (sem `GH_TOKEN` nem a URL do banco). O tempo esgotado para o grupo inteiro, e um filho que escapou não prende a receita (no máximo 2 s depois do fim). A memória guarda até 5.000 linhas, o banco guarda 20.000 caracteres, e rodam no máximo 4 ao mesmo tempo, nunca a mesma receita duas vezes. A ação Python `fila.adicionar` passa pelo `python3`.
  - **Rotas:** `GET /api/receitas` (as proibidas nunca aparecem, e cada receita diz se o seu papel pode pedir), `POST /api/rodar` (automático e avisa rodam; pede-ok vira aprovação, com 202), `GET /api/aprovacoes`, `POST /api/aprovacoes/:id` e `GET /api/execucoes/:id?desde=`.
  - **Aprovações:** uso único, com validade e confirmação dupla no merge. Na hora de aprovar, a allowlist é conferida de novo. Sem vaga, nada é gasto e a aprovação volta para pendente.
  - **Cofre KeePassXC** (`/api/cofre/*`, só o dono): desbloqueio por sessão de 5 a 60 min, com a senha mestra só na memória e pela entrada padrão do `keepassxc-cli`. Cinco erros bloqueiam por 15 min. Pelo celular (Host do Tailscale), cada segredo pede a senha mestra de novo. Sair tranca o cofre. A auditoria registra a entrada e o campo lidos, nunca o segredo. "O que guardar" lê o inventário do `tools/senhas/senhas.py`.
  - **Testes portados:** os do `/rodar` e do `/aprovar` (`test_web.py`), os do executor (`test_allowlist.py`) e os do cofre (`test_cofre.py`, unidade e web). São 75 testes do motor no total, contra o Postgres de verdade, com um just falso e uma fila de teste: nada de verdade roda.
- `tools/central/allowlist.py --montar-lote` e o passo `central-n4-voce` no roteiro.

### Alterado
- A sessão do motor passa a levar o `nivel_max` do papel (quem pode pedir o quê).

## [2.86.0] - 2026-12-02

### Adicionado
- **N3 da ADR 0031: a segurança da Central no motor NestJS, igual à do FastAPI, no Postgres.**
  - **Login (`POST /api/login`):** a senha usa o mesmo scrypt e o mesmo formato do Python, então uma senha gravada por um confere no outro. São 5 erros para bloquear por 15 minutos, e um usuário que não existe leva o mesmo tempo para responder.
  - **Sessão:** cookie `central_sessao` HttpOnly, SameSite=Strict e Path=/, com Secure quando a conexão é https. O banco guarda só o SHA-256 do token. A sessão cai depois de 12 h parada ou de 7 dias, e trocar a senha derruba todas as sessões.
  - **CSRF:** todo POST, PUT, PATCH e DELETE exige o código da sessão no cabeçalho `X-CSRF-Token`. A API só aceita corpo em JSON (415 para formulário), e isso substitui o cookie "pre" do login antigo.
  - **Proteção geral:** Host só da lista (127.0.0.1, localhost e `AMTECH_CENTRAL_HOSTS`). Origin de outro site, de outra porta ou `null` é recusado. Cabeçalhos de segurança e `no-store` em toda resposta, sem `X-Powered-By`.
  - **Papéis:** guarda global. Toda rota exige sessão, menos `@Publico()` (saúde e OpenAPI). `@Papeis("dono")` e `@PodeAprovar()` limitam a rota. `GET /api/auditoria` é só do dono.
  - **Auditoria HMAC no Postgres:** a mesma corrente, a mesma chave (`~/.config/amtech/central-auditoria.key`) e a mesma conferência. Uma gravação por vez, pela trava `pg_advisory_xact_lock`. A âncora do Postgres é outra (`central-auditoria-pg.ancora`), para não brigar com a do `nucleo.db` enquanto o FastAPI estiver no ar.
  - **Teste cruzado Python × NestJS:** `tools/central/test_seguranca_cruzada.py --gerar` escreve uma fixture com uma corrente assinada pelo `banco.py`: linhas v1 e v2, emoji, acentos, caracteres de controle, U+2028 e corte em 500 caracteres. O Vitest confere cada hash, a âncora e a corrente inteira, e mostra que ela continua no Postgres. A senha é conferida nos dois sentidos. O teste Python falha se o `banco.py` mudar e a fixture ficar velha.
  - **Testes do FastAPI portados:** 25 testes de ponta a ponta (Vitest + Supertest), que cobrem login, bloqueio, sessões, auditoria e as tentativas de adulteração, cada um num banco descartável criado no mesmo Postgres. O banco `central` de verdade nunca é tocado.
  - **`just central-api usuario alan [--papel leitor]`:** cria ou troca a senha no Postgres. A senha é pedida sem aparecer e vai por stdin, nunca por argumento. Fica registrado como `usuario.salvo` na auditoria.
- Passo `central-n3-voce` no roteiro.

### Alterado
- `apps/central-db/prisma/schema.prisma`: corrigidos os comentários velhos ("o código Python não muda de SQL na N2" e a hora local, que no Prisma é UTC).
- `apps/central-api`: `pg` e `@types/pg` só para os testes (a ajuda `teste/banco.ts`, fora de `src/`); `lib` ES2024 no TypeScript.

## [2.85.0] - 2026-12-02

### Adicionado
- **N2 da ADR 0031: o motor da Central em NestJS existe.** Ele roda ao lado do FastAPI, que continua servindo a Central na 8700 até a N8.
  - **`apps/central-api`:** NestJS 12 + TypeScript 5.9, com as versões fixas e `package-lock.json`. Escuta só em `127.0.0.1:8701` e não manda o cabeçalho `x-powered-by`.
  - **`GET /api/saude`:** consulta o Postgres da N1 pelo Prisma (`SELECT 1`). Devolve 200 quando o banco responde e 503 quando não responde, em até 2 s. A resposta nunca traz host, usuário nem senha.
  - **Contratos em Zod e `GET /api/openapi.json`:** o OpenAPI 3.1 é gerado dos esquemas Zod, que também validam a resposta.
  - **Prisma como único acesso ao banco:** o cliente é gerado do `schema.prisma` de `apps/central-db` para `apps/central-api/gerado/prisma`, com o adapter `pg`. O teste falha se aparecer SQL solto.
  - **`just central-api instalar | testar | iniciar`** (`tools/central/api.py`): monta a URL do banco pelo `pg.py`, sem mostrar a senha, e instala só o que falta.
  - **Vitest no `just check`:** tipos (`tsc`) e testes com SWC, porque o NestJS precisa dos metadados de decorator. Há 5 testes da API, mais 1 contra o Postgres de verdade: o da N1 no notebook, quando está no ar, e o de serviço no CI.
- Porta 8701 reservada em `data/portas.json` (motor da N2 à N7) e receita `central-api` na allowlist como `so-terminal`.

### Alterado
- `apps/central-db/prisma/schema.prisma`: o cliente gerado vai para o motor NestJS (ESM, imports com `.js`).
- CI: o job do `just check` instala o Node 22.

## [2.84.0] - 2026-12-01

### Adicionado
- **ADR 0031: a Central para qualquer pessoa.** Visual aprovado pelo Alan em 01/12/2026 (canvas "Minha AMtech — novo visual para todos").
  - **Perfis nas boas-vindas** (Estudar, Ensinar, Cuidar de um negócio, Organizar a vida); o Início mostra só as áreas escolhidas.
  - **Modo simples** (padrão), **Texto maior** e **Alto contraste**, gravados por usuário. Nenhuma tela comum mostra comando, arquivo ou sigla técnica.
  - **Técnico em Ajustes › Avançado** (Comandos, Setup, Auditoria), só para o papel dono. Caixa "O que você quer fazer hoje?" no topo do Início.
  - **100% da stack do mapa-de-estudo:** motor em NestJS + TypeScript no lugar do FastAPI, Zod e OpenAPI, Prisma como único acesso ao banco, Vitest; Python só em `tools/`. O FastAPI só sai quando os testes de segurança portados estiverem verdes.
  - **De onde vem o desenho:** primeiro os desenhos do Alan, depois referência de mercado com fonte; toda tela é aprovada no canvas antes do código.
  - **Fases N2–N9** substituem as N2–N8 da ADR 0030; a paridade passa a ser com o canvas aprovado.
- `docs/central/referencias.md`: fontes de desenho da Central. A busca por `*.canvas` no vault, nos clones de `~/dev` e nos 10 repositórios do GitHub não achou nenhum arquivo, e isso fica registrado.
- Passos N2 a N9 no roteiro (`data/implantacao.json`, fase da Central).
- `data/coerencia.json`, bloco `telas_comuns`: termos proibidos nas telas comuns (`just `, `data/`, `.json`, `tokens`, `nucleo.db`), fora de Ajustes › Avançado. O teste de linguagem da N5 lê essa lista; até lá não há tela em `apps/central-web` para conferir.

### Alterado
- `CLAUDE.md`: papéis 3 (UX/UI: como qualquer pessoa usa), 4 (Back-end: NestJS na API, Python só em `tools/`), 5 (Front-end: Next.js + Tailwind, WCAG 2.2 AA, Playwright) e 6 (DBA: PostgreSQL via Prisma) atualizados para a stack nova, como manda o item 8 da ADR; plano em vigor com N0–N9.
- ADR 0030 marcada como atualizada pela 0031; `docs/central/README.md` aponta para a 0031.

## [2.83.0] - 2026-12-01

### Adicionado
- **N1 da ADR 0030: o Postgres da Central existe, com esquema do Prisma, backup e teste de restauração.** A Central continua usando o `nucleo.db` até a N2.
  - **Banco:** `infra/central/compose.yaml`, PostgreSQL 17 só em `127.0.0.1:5434`, com 256 MB de limite e volume nomeado. A senha vem do `bash scripts/wsl/gerar-env.sh central` e vai para o KeePassXC.
  - **Esquema:** `apps/central-db/` (Prisma 7.10.1). Traz o `schema.prisma` e a migração `0001_central_v1`, com as 10 tabelas `central_*` das 5 migrações SQLite, os papéis e a organização. As datas viram `TIMESTAMP(0)`, os flags viram `BOOLEAN` e os JSON viram `JSONB`. O `quando` da auditoria continua texto, porque entra no hash assinado.
  - **`just central-db estado | migrar | restaurar-teste | dump ARQUIVO`** (`tools/central/pg.py`). Fala com o container, sem precisar de cliente Postgres no notebook. Nunca mostra a senha.
  - **`just ligar`:** o perfil sempre agora também sobe o Docker do perfil sempre, ou seja, o Postgres da Central. O `just ligado` mostra se ele responde, e o `just desligar` para o container. Os dados ficam no volume.
  - **Backup:** o `scripts/wsl/backup.sh` faz `pg_dump` para a mesma pasta da cópia do `nucleo.db`, e ela vai para o restic. Com o banco fora do ar, avisa e segue.
  - **`just validar`:** mostra o Postgres no item 5 (no ar e migrações do Prisma em dia). Com `--restaurar`, faz o dump, restaura num banco temporário, confere linha por tabela e apaga o temporário.
  - **CI:** o `just check` roda contra um Postgres 17 de serviço, com migração, regras CHECK, chave estrangeira e restauração de ponta a ponta. Um job novo roda `prisma validate`, `migrate deploy` e `migrate diff --exit-code`, que falha se o `schema.prisma` e a migração divergirem.
- Registros: porta 5434 em `data/portas.json`, `docker-central-central-db` em `data/ferramentas.json` (obrigatória, perfil sempre), receita `central-db` na allowlist (`estado` automático; `migrar` e `restaurar-teste` pedem ok) e na tela Setup, e o passo `central-n1` no roteiro.

## [2.82.0] - 2026-12-01

### Adicionado
- **ADR 0030: a Central migra para a stack definitiva da ADR 0017.** Decidido pelo Alan em 01/12/2026.
  - **Tela:** Next.js (App Router) + TypeScript + Tailwind + Zod, testada com Vitest e Playwright, em `apps/central-web/`. O tema sai de `data/tokens-marca.json`.
  - **Motor:** o FastAPI continua, agora como API JSON (login, CSRF, papéis, allowlist, executor, cofre e auditoria seguem em Python, já testados).
  - **Banco:** PostgreSQL 17 num container Docker, só em `127.0.0.1`, com Prisma como dono do esquema e backup diário no restic. É compatível com o Supabase, mas ir para a nuvem seria outra ADR.
- **Plano em 9 fases, uma por PR:** N0 (esta ADR), N1 (Postgres e Prisma), N2 (FastAPI no Postgres), N3 (API JSON), N4 (casca e Início em Next.js), N5 (Estudar), N6 (Delegar, Criar, Negócios e Sistemas), N7 (Setup, troca de porta e saída do Jinja2) e N8 (Núcleo no Postgres). Cada tela só troca quando o `just paridade` der 0 no Next.js.

### Alterado
- `docs/central/README.md`: sai o "Por que não Next.js?". A seção agora aponta para a ADR 0030.
- `CLAUDE.md`, plano em vigor: a A1 aparece como feita, e as fases N0–N8 entram antes da M1.

## [2.81.1] - 2026-12-01

### Corrigido
- **`just paridade` não conta mais nome de assunto do mapa como item faltando.** Na sua Central de verdade, o resultado deu 5, todos nomes de assunto ("0.2 · Linguagem…", "0.4 · Como o computador funciona"). O protótipo simula você no 0.2; o seu `nucleo.db` diz 0.1. Qual assunto aparece como atual ou liberado depende do seu progresso, não da tela, então esse caso não é falta. Botão, campo, aba e título continuam contando.
- Teste `test_paridade.py`: falha sem a correção e passa com ela. Confere também que número diferente (Comandos (13) × (19)) não conta.

## [2.81.0] - 2026-12-01

### Adicionado
- **Paridade, passo 4: o Setup com tudo do protótipo. O `just paridade` dá 0 na Central inteira.** São 56 telas e abas completas: os 1.263 itens que faltavam em 01/12 estão todos na Central.
  - **Visão geral:**
    - as receitas por nível;
    - Backup ("Conferir agora" roda `just validar`) e Serviços ("Ver o que está ligado" roda `just ligado`);
    - o Modo técnico, com Auditoria, Configurações e as telas antigas.
  - **Cofre:** abre o cofre de verdade (`/cofre`).
  - **Custos:** os itens de `data/custos.json`, com a contagem por decisão.
  - **Ferramentas:**
    - as ferramentas por perfil e grupo, com filtro na URL (sempre, trabalho, laboratório, sob demanda, paradas por decisão);
    - "Conferir" (`just validar`) e "Instalar o que falta" (`just instalar`, pede ok).
  - **Implantação:** a trilha rápida, "Marcar um passo como feito" (`just feito`) e as fases do roteiro.
  - **Recursos:** principal, reserva e portão de cada tarefa, e "Estimar um modelo" (copia o comando do `tools/ia/cabe.py`).
  - **Ideias:** as 25 ideias por horizonte, com filtro. "Levar para o plano" avisa que a decisão é sua e que a Central não muda o plano sozinha.
  - **Requisitos:** papéis, cobertura de `tools/` e `data/`, requisitos funcionais e não funcionais com filtro por estado, e páginas e elementos.
- As telas antigas montadas em texto para os destinos (`hub`, `tela_destino`, `caixa_pedido`) saem do código: todos os 7 destinos agora usam templates. As rotas antigas (`/comandos`, `/servicos`, `/cofre`, `/roteiro`, `/nucleo`, `/ajuda`, `/estudo`, `/empresas`, `/auditoria`) continuam no ar.
- Teste `test_setup_do_prototipo`: falha sem a mudança e passa com ela. Confere os filtros na URL e que aba ou filtro inválido cai no padrão.
- Conferido no navegador: as telas principais em 390 px e 1366 px, sem rolagem lateral.

## [2.80.0] - 2026-12-01

### Adicionado
- **Paridade, passo 3: Negócios e Sistemas com tudo do protótipo.** O `just paridade` dá **0** nas duas telas e em todas as abas. O total cai de 935 para 405.
  - **Negócios › Rendas:** as regras do plano (hora mínima R$ 45, teto de 7 h por semana, portão de 3 meses) e o quadro das ofertas de `data/portfolio.json`, por estágio, com a onda e a métrica.
  - **Negócios › Empresas, Sites de clientes, Radar, Investimentos e Clientes:** do catálogo.
    - "Novo site de cliente" é a receita `site`, que pede o seu ok.
    - Laudo, avaliador, radar e investimentos copiam o comando para o notebook. Valores e carteira nunca passam pela tela, e um teste confere isso.
  - **Sistemas › Projetos:**
    - "Fila e PRs" mostra a sua fila de decisão real. "Decidir" abre a gaveta, e "Ver a fila" roda `just fila`.
    - Os PRs do GitHub entram na fase M4.
  - **Sistemas › Garimpo:** o formulário, os 5 indicadores, a regra de uso por licença e o caminho G2. Garimpar e Testar avisam que as fases G1 e G2 ainda faltam.
  - **Sistemas › Segurança:** escopo, CVSS (copia o comando) e o laboratório de segurança.
  - As abas Comandos, Camadas e Jornadas das duas telas.
- Teste `test_negocios_e_sistemas_do_prototipo`: falha sem a mudança e passa com ela.

## [2.79.0] - 2026-12-01

### Adicionado
- **Paridade, passo 2: Delegar e Criar com tudo do protótipo.** O `just paridade` dá **0** nas duas telas e em todas as abas delas. O total cai de 1.209 para 935.
  - **Delegar › Conversa:** a conversa é o histórico real do `/prompt`, com os 8 últimos pedidos. Cada resposta mostra o degrau (regra fixa, IA local, decisão sua) e o custo, e "Executar plano" abre o pedido. Também a caixa e os chips do protótipo.
  - **Delegar › Celular e contexto:** o Bot do Telegram (parcial), a Fila (`just fila` pelo `/rodar`) e o comando do contexto para outra IA.
  - **Criar › Aulas:** os assuntos que já têm texto escrito. "Liberar" roda `just colher <etapa>`, que pede o seu ok. "Suas turmas" mostra "sem dados ainda" e nunca dado de aluno. "Gerar documento da escola" copia o comando da fábrica.
  - **Criar › Conteúdo:** o mesmo do protótipo. **Criar › Livros:** o estado da editora e os livros do catálogo.
  - As abas Comandos, Camadas e Jornadas das duas telas, iguais às do Estudar.
- Roteador comum das telas de destino (`PAGINAS_DESTINO` em `web.py`): cada destino tem abas próprias, um montador com dado real e um template. Negócios, Sistemas e Setup entram nos próximos PRs.
- Teste `test_delegar_e_criar_do_prototipo`: falha sem a mudança e passa com ela.

## [2.78.0] - 2026-12-01

### Adicionado
- **Paridade, passo 1: a casca, o Início e o Estudar com tudo do protótipo, mais as páginas Guardar, Perguntar e Configurações.** O `just paridade` dá **0** nessas 9 telas. O total cai de 1.263 para 1.209; o resto está em Delegar, Criar, Negócios, Sistemas e Setup.
  - **Casca:**
    - no trilho, Guardar material e Perguntar;
    - na busca, o atalho Ctrl K;
    - o aviso "Silêncio até 6h30" das 22h30 às 6h30 e no domingo;
    - o botão Menu fixo;
    - o sino e "Para você decidir", que abrem a **gaveta**;
    - o avatar, que leva às Configurações.
  - **Paleta Ctrl+K:** procura telas, páginas, os 180 assuntos do mapa e os blocos das camadas (`/paleta.json`).
  - **Gaveta "Para você decidir"** (`/gaveta`): as aprovações de verdade, com os mesmos formulários de sempre (CSRF, papel, allowlist e auditoria).
  - **Modo foco:** 25 minutos e o protocolo de fim de bloco, com os 5 itens. "Fechar o bloco" roda `just professor fechar <módulo> <minutos>` de verdade, pelo `/rodar`.
  - **Início:** os chips do protótipo (guardar um material, perguntar aos materiais e abrir rendas abrem a tela), Modo foco, Ver e decidir, o cartão Hoje com a sua rotina e o Continuar, que abre o assunto.
  - **Estudar:**
    - Modo foco;
    - Revisar 10 cartões (`professor cartoes`);
    - Fazer simulado intercalado (avisa que falta, A3);
    - Registro de leitura, com Ver a biblioteca, Livros lidos e O que comprar;
    - Validar uma nota (avisa que falta, P0) e Glossário;
    - Simular (`recrutador formatos`);
    - "Ver" nas receitas que só rodam no terminal;
    - no assunto, as **notas** (ficam no navegador, por assunto) e "Anterior".
  - **Laboratório de JS na própria Central:** o código roda num Web Worker (`/static/lab-worker.js`). Só esse arquivo tem `unsafe-eval`, e nada ali fala com a rede (`connect-src 'none'`). O resto da Central segue sem `unsafe`. Nos laboratórios do notebook, Subir e Limpar copiam o comando.
  - **Guardar material** (`/guardar`):
    - sugere o destino pelo nome (os sinais de `data/materiais.json`), e você pode trocar;
    - "Guardar" envia para `~/AMtech/entrada-central` (no máximo 25 MB por arquivo, com CSRF, papel e auditoria);
    - mover para a pasta certa continua com o `just guardar`, depois do seu ok;
    - a aba Varredura mostra as fontes, e os botões da fase M1/M2 avisam que ainda faltam.
  - **Perguntar** (`/perguntar`): roda `just fontes buscar` de verdade. A resposta citando `~/AMtech` é a lacuna P0, e a tela diz isso.
  - **Configurações** (`/configuracoes`): menu fixo deste aparelho, os usuários e papéis do banco, as sessões abertas e as conexões que faltam.
  - **Auditoria:** cabeçalho e selo como no protótipo.
- O Início passa a ter os 6 blocos do protótipo (pedido, continuar, decidir, semana, hoje, rendas), e não mais 5. "Para você decidir" continua subindo quando há algo esperando.
- Classes que os templates usavam e a `amtech.css` não tinha (`mt12`, `mt16`, `mt24`, `alinha-topo`, `estreito`...) passam a existir.
- Teste `test_paginas_e_recursos_do_prototipo`, que falha sem a mudança:
  - as páginas novas pedem login, e o Guardar exige CSRF;
  - o arquivo enviado fica na pasta certa, e um nome com `../` não sai dela;
  - a paleta traz assuntos e blocos, e a gaveta traz os formulários.
- O teste do laboratório confere a CSP do worker.
- Conferido no navegador, sem erro no console: a paleta acha "linguagem", a gaveta aprova, o foco monta o `professor fechar mat-linguagem`, o laboratório passa 4 de 4, a nota volta depois de recarregar, o Guardar envia e o aviso aparece.

## [2.77.0] - 2026-12-01

### Adicionado
- **`just paridade` (`tools/central/paridade.py`): o que o protótipo tem e a Central ainda não.** Abre o protótipo (`/prototipo/`) e a Central lado a lado no navegador. Compara, tela por tela e aba por aba, os títulos, as abas, os botões, os links e os campos. O resultado vai para `docs/central/paridade.md`, gerado e sem edição à mão. O comando sai com 1 enquanto faltar algo. Roda no notebook, com a Central no ar, fora do CI, como o `e2e_prototipo.py`.
- **`docs/central/paridade.md`, primeira medição: faltam 1.263 elementos.**
  - Início e Estudar: faltam poucos, entre eles Modo foco, Ver e decidir, Guardar material, Perguntar aos materiais, simulado, registro de leitura, glossário, validar uma nota, as notas do assunto e o laboratório de JS na própria página.
  - Guardar, Perguntar e Configurações: não existem na Central.
  - Delegar, Criar, Negócios, Sistemas e Setup: ainda estão no formato antigo (B3 a B5).
- **Critério de pronto da migração das telas:** a paridade chega a 0, sem perder campo, botão nem funcionalidade do protótipo. Dado simulado vira dado real ou "sem dados ainda".

## [2.76.0] - 2026-12-01

### Adicionado
- **B2: o Estudar do protótipo na Central, com dado real.** A página `/estudar` tem as abas do protótipo:
  - Hoje, Trilhas, Conteúdos, Revisar, Leituras, Validar notas, Carreira e Progresso;
  - mais Comandos, Camadas e Jornadas.

  O assunto atual, o progresso das trilhas, as revisões vencidas e os níveis vêm da tabela `dominio` do `nucleo.db`. Sem dado, a tela diz isso e não inventa número. Os livros, as trilhas, os vídeos indicados e as certificações vêm do mesmo catálogo de `data/*.json` que gera o protótipo.
- **Trilha (`/estudar/trilha/ID`):** os assuntos na ordem do mapa. Os trancados dizem de qual prova dependem.
- **Assunto (`/estudar/aula/ID`):** o player do protótipo, com os 8 passos. Os passos feitos seguem o nível do Professor. Os botões rodam receitas da allowlist pelo mesmo `/rodar`, com CSRF:
  - Gerar a prova (`professor prova`), com o módulo certo;
  - Ver a aula (`professor aula`);
  - Colher, que pede o seu ok.
- **Laboratório (`/estudar/lab/ID`):** o de JS abre no protótipo isolado (`/prototipo`). O do notebook mostra os comandos de subir e de limpar.
- `minha.estudo()` funciona sem o `nucleo.db`. As globais dos templates (`nivel_rot`, `nivel_cor`) passam a valer também nos macros importados.
- A tela antiga `/estudo` continua no ar.
- Teste no `test_web`:
  - todas as abas abrem, sem o selo de dado simulado;
  - o assunto atual muda com o `nucleo.db`;
  - a trilha marca o feito, e uma trilha inexistente dá 404;
  - o botão da prova leva o módulo certo e passa na allowlist.
- Conferido no navegador: 15 telas do Estudar, em 390 px e 1366 px, sem rolagem lateral.

## [2.75.0] - 2026-12-01

### Adicionado
- **O protótipo inteiro dentro da Central, em `/prototipo/`, para comparar com as telas reais.** É o mesmo `docs/central/prototipo`, com os dados simulados. Pede login e aparece no fim do Menu, avisando que nada ali roda de verdade.
- **Isolado do resto da Central.** A página roda em origem opaca: `sandbox` sem `allow-same-origin`, sem cookie, sem rede (`connect-src 'none'`) e sem formulário. O `unsafe-eval` e o estilo inline valem só ali: o primeiro para o laboratório de JS no Web Worker, o segundo para o HTML que o protótipo gera. O resto da Central segue sem `unsafe`.
- Teste no `test_web`:
  - login pedido;
  - CSP com sandbox, sem cookie e sem rede;
  - a Central sem `unsafe`;
  - tipos certos e caminhos fora da pasta dando 404.
- Conferido no navegador:
  - em 390 px e 1366 px, sem rolagem lateral e sem erro no console;
  - o laboratório de JS roda (4 de 4);
  - a página do protótipo não lê o cookie da Central.

## [2.74.0] - 2026-12-01

### Adicionado
- **Fase B1: o visual do protótipo na Central do notebook.** Pedido do Alan em 01/12: as telas do protótipo passam para a Central, em 5 PRs, mostrando só dado real. Este é o primeiro dos 5.
  - **Visual em um arquivo só:** a CSS do protótipo saiu do `index.html` e virou `tools/central/static/amtech.css`, que serve à Central e ao protótipo. O `tools/central/tokens.py` copia o arquivo para `docs/central/prototipo/amtech.css`, e o `--check` confere a cópia.
  - **Casca igual à do protótipo:**
    - trilho com a logo AMTECH e o rodapé "Para você decidir" e "Sair";
    - topo com busca (`/menu?q=`), botão do menu fixo, sino com o número de pendências e avatar;
    - barra inferior no celular.
  - **Ícones:** os 33 ícones e a logo do protótipo estão em `casca.py`, e um teste confere que são os mesmos.
  - **Início como no protótipo:**
    - saudação e caixa de pedido com atalhos;
    - "Continue de onde parou", com o anel de nível;
    - "Para você decidir", com aprovar e recusar ali mesmo;
    - "Sua semana";
    - "Rendas da onda 0".

    São 5 blocos. Com algo esperando você, "Para você decidir" sobe para logo depois da caixa de pedido.
  - **Só dado real (`tools/central/minha.py`):**
    - o catálogo vem do `prototipo.montar()`, o mesmo do protótipo;
    - o assunto para continuar e o nível vêm da tabela `dominio` do nucleo.db;
    - as horas, os dias e a sequência vêm dos eventos `professor.bloco`.

    Sem dado, a tela diz "Sem dados ainda", nunca "exemplo".
- **Telas antigas:** ficam na casca nova, com o CSS delas preso em `.v1` (`central.css`), até virarem tela do protótipo nos próximos PRs.
- **Sem estilo inline:** o que o protótipo fazia com `style=` virou classe, porque a CSP não deixa. A barra de progresso agora é o elemento `<progress>`, e o anel é um SVG.
- **Testes novos:**
  - Início com dado real e sem "exemplo";
  - nível e semana lidos do nucleo.db;
  - ícones e CSS iguais aos do protótipo;
  - regra do assunto para continuar.

  Os testes antigos foram ajustados ao markup novo. Conferido no navegador em 390 px e 1366 px, sem rolagem lateral e com o botão Aprovar à vista.

## [2.73.0] - 2026-12-01

### Adicionado
- **Fase A1, parte 3 (o Início, ADR 0027).** A tela Hoje vira **Início**, com no máximo 5 blocos:
  1. **Para você decidir**, primeiro e em destaque, com:
     - as aprovações (até 3), com ✅ Aprovar e ❌ Recusar ali mesmo;
     - os pedidos das últimas 24 h que esperam o seu clique;
     - as sugestões de "virar regra".
  2. A caixa de pedido.
  3. **Continuar**: as revisões vencidas e o atalho para o estudo.
  4. Agora: os botões rápidos.
  5. As últimas 5 execuções.
- Recusar no Início volta para o Início. Quem tem o papel de leitor vê quantas decisões esperam, mas não ganha botão.
- "Guardar no núcleo" sai do Início e continua no Núcleo.
- Testes novos no `test_web`:
  - Início com até 5 blocos, "Para você decidir" antes da caixa de pedido, aprovar e recusar sem trocar de tela;
  - o leitor não aprova.
- Conferido no navegador: em 390 px, o botão Aprovar aparece sem rolar e não há rolagem lateral. Esse é o critério de 1 minuto da A1.

## [2.72.0] - 2026-12-01

### Adicionado
- **Fase A1, parte 2 (trilho, barra e menu fixo, ADR 0027).** A Central do notebook ganha os 7 destinos de `data/central-telas.json`: Início, Delegar, Estudar, Criar, Negócios, Sistemas e Setup.
  - No notebook, um trilho lateral com os 7 destinos.
  - No celular (até 899 px), uma barra inferior com os 5 primeiros. Sistemas e Setup ficam no botão Menu.
  - Cada destino tem página própria (`/delegar`, `/estudar`...): o trabalho dele, as telas que moram nele e o que ainda vai ter, com o estado de cada elemento ("pronto", "em parte", "ainda não").
  - Delegar traz a caixa de pedido e os 10 últimos pedidos.
- **As telas antigas continuam no ar, com as mesmas rotas, o login, o CSRF, a auditoria e a allowlist.** Cada uma acende o seu destino (`tools/central/casca.py`):
  - Início: Hoje, Aprovar e Núcleo;
  - Estudar: Estudo;
  - Negócios: Empresas;
  - Sistemas: Auditoria;
  - Setup: Serviços, Comandos, Roteiro, Cofre e Ajuda.

  `/menu` lista tudo.
- **Menu fixo opcional, lembrado por usuário e por aparelho.** O botão "Esconder menu" / "Mostrar menu" fica no topo. A escolha vai para a tabela nova `central_preferencias` (migração 5, no `nucleo.db`, que já entra no backup). Um cookie `central_aparelho` (HttpOnly, SameSite=Strict) diz qual é o aparelho. A troca pede CSRF, fica na auditoria e nunca redireciona para fora da Central.
- Link "Pular para o conteúdo" para quem usa o teclado. "Aprovar" virou "Decidir" no topo.
- Testes novos:
  - `test_web`: os 7 destinos e todas as telas antigas abrem, cada uma no destino certo; a barra leva exatamente os 5 primeiros; o menu fixo é por aparelho, exige CSRF, fica na auditoria e não volta para fora.
  - `test_casca`: as cores do trilho e da barra têm contraste de 4,5:1 no claro e no escuro.
- Conferido no navegador em 390 px e 1366 px, sem rolagem lateral.

## [2.71.0] - 2026-12-01

### Adicionado
- **Fase A1, parte 1 (casca em Jinja2, ADR 0027).** A página da Central do notebook sai de `tools/central/templates/base.html`, com autoescape ligado. As telas ficam iguais: o HTML gerado é o mesmo, conferido byte a byte, sem contar as quebras de linha. O corpo de cada tela ainda vem do código antigo e passa para templates aos poucos.
- Dependências fixas novas no `requirements.txt` da Central: `jinja2==3.1.6` e `markupsafe==3.0.3`.
- Teste `test_casca.py`:
  - nenhum template com script inline, evento `on...=`, `style=` ou `|safe` (CSP da ADR 0023);
  - título, nome e CSRF escapados na página;
  - sem sessão, sem menu.
- `test_tokens.py` passa a conferir a casca no template e as cores dos templates.

## [2.70.1] - 2026-12-01

### Corrigido
- `data/akita/indice.json` ganha os 4 posts do Akita de novembro que o índice ainda não tinha. Eles foram encontrados pelo comando do Akita no notebook:
  - segurança em apps GUI de Linux (06/11);
  - LLM Benchmark v5 (20/11);
  - a suposta prova da hipótese de Riemann (25/11);
  - Jensen Huang (25/11, vídeo).

  São só título, link, etiquetas e tamanho; nenhum texto do blog entra no repositório. Os documentos gerados não mudam.

## [2.70.0] - 2026-12-01

### Adicionado
- **Fase A0 (marca na Central de verdade).** `data/tokens-marca.json` é a fonte única de cores, fontes e medidas da marca AMTECH. `tools/central/tokens.py` gera `tools/central/static/tokens.css` (Central do notebook) e `docs/central/prototipo/tokens.css`, e copia as fontes. O `--check` entrou no `just check` e no CI.
- A Central do notebook (v1) usa a marca: fundo Gelo, cabeçalho Marinho e títulos em Space Grotesk. As fontes são servidas pelo próprio servidor, como a CSP exige, e as telas não mudaram. O modo escuro continua, agora a partir dos tokens.
- Teste `test_tokens.py`:
  - nenhuma cor escrita direto na CSS ou no JS da Central e do protótipo (RNFT-D06);
  - toda variável usada existe;
  - contraste no claro e no escuro de 4,5:1 para texto e 3:1 para botão, borda de campo e foco;
  - a cor do tema no HTML e no manifesto bate com os tokens.
- RNF13 (marca e acessibilidade) no mapa de requisitos.

### Corrigido
- **Acessibilidade que o teste novo encontrou:**
  - a borda dos campos de formulário tinha 1,5:1 e ganhou um tom próprio (3,5:1);
  - o anel de foco foi de `#4A9DD6` para `#3B86C9`, para passar de 3:1 no fundo claro;
  - no modo escuro, o botão Marinho sumia no fundo (1,1:1) e passou a ser um tom do Azul AMtech (3,6:1);
  - o selo de aviso usa texto escuro no modo escuro.
- As fontes saíram do protótipo para `tools/central/static/fontes/`, a cópia única; o protótipo recebe uma cópia gerada.

## [2.69.0] - 2026-12-01

### Adicionado
- **A Central passa a cobrir o setup inteiro.** O teste de cobertura também confere cada pasta de `tools/` e cada `data/*.json`: tudo tem tela e aba, ou um motivo escrito para ficar fora (`cobertura` em `data/central-telas.json`). Ficam fora 4: cockpit (será aposentado), construção civil (fase não começou), finanças pessoais (só no notebook, decisão sua) e tags do Git (tarefa do Claude).
- Abas novas no protótipo:
  - **Setup › Ferramentas:** as 193 de `data/ferramentas.json` por perfil e grupo, com "Conferir o que está instalado" e "Instalar o que falta" (item 1 do plano em vigor).
  - **Setup › Implantação:** a trilha rápida e as fases do roteiro, com "Marcar um passo como feito".
  - **Setup › Recursos:** ferramenta principal e reserva de cada tarefa, e a estimativa "este modelo cabe no meu computador?".
  - **Negócios › Empresas**, **Sites de clientes** (pacotes, checklist de entrega, laudo, vigia, relatório mensal e avaliador de modelos), **Radar de revenda** e **Investimentos**. Este último mostra só as classes e quantas regras há; valores e carteira não saem do notebook.
  - **Sistemas › Segurança:** escopo com termo, nota CVSS 3.1 e relatório.
  - **Delegar › Celular e contexto:** bot do Telegram, fila de pedidos e o pacote de contexto para outra IA (só no terminal).
  - **Guardar:** organizar a pasta Downloads. **Cofre:** trazer as senhas do Chrome para o KeePassXC.
- Requisitos RF34 a RF41 e a seção "Módulos e dados do setup na Central" no `requisitos.md` (gerado). O teste de navegador abre cada tela e aba da cobertura e confere as contagens de ferramentas, fases e empresas.

## [2.68.0] - 2026-12-01

### Adicionado
- **25 ideias para a Central**, em `data/central-telas.json`, separadas do plano em vigor:
  - **Adotar agora:** Jarvis por voz 100% local (Whisper, Wyoming, Home Assistant Assist, Ollama, Piper), agente que opera sites como o DED+ (login sempre seu, isolado), tutor adaptativo com mapa de pontos fracos e revisão em áudio das notas validadas.
  - **Em 2027:** agente observador que propõe script para tarefa repetida 3 vezes, simulador do negócio, agentes noturnos com relatório às 6h10 e aula montada a partir das notas validadas.
  - **Futurista:** AMtech OS, videoaula com a sua voz e avatar, realidade mista na oficina, prova de autoria do conteúdo e o setup como produto.
  - **Por área (adotar agora):** modo dia ruim e resumo da noite em uma frase (Início); modelos de pedido e aviso de pedido repetido 3 vezes (Delegar); um conteúdo em vários formatos e banco de ideias ligado às ofertas (Criar); preço pela hora mínima e alerta de oferta parada há 3 meses (Negócios); custo de rodar cada produto e voltar à versão anterior (Sistemas); o que mudou no setup na semana e aviso de disco e bateria (Setup). Painel do cliente e teste de restauração não entraram como ideia porque já são os requisitos RF14 e RF21.
- Cada ideia diz a tela, o que do setup ela usa, a regra de segurança, o papel responsável, o custo e, quando há, do que depende.
- Seção "Ideias" no `docs/central/requisitos.md` (gerado) e aba **Setup › Ideias** no protótipo, com filtro por horizonte. O botão "Levar para o plano" só cria uma decisão para você; nada muda no plano sem o seu ok.
- Teste: toda ideia nasce "proposta" e sem fase, aponta para tela e papel que existem, e não vira requisito sem aprovação (veto do PO). O teste de navegador cobre a aba.

## [2.67.1] - 2026-12-01

### Corrigido
- **O protótipo buscava as fontes no Google**, e isso mandava o seu IP para fora a cada abertura. As 3 fontes (Inter, Space Grotesk e JetBrains Mono, licença OFL 1.1) agora ficam em `docs/central/prototipo/fontes/`, com a licença ao lado. Um teste novo falha se o protótipo pedir qualquer coisa a um servidor de fora.
- **`docs/central/frontend.md` estava desalinhado da ADR 0028:** falava da paleta Aura e de 6 destinos. Agora diz marca AMTECH na Central, Aura nos produtos para clientes e 7 destinos (Início, Delegar, Estudar, Criar, Negócios, Sistemas, Setup), e a fase A0 virou "Marca".
- **A ADR 0024** ganhou a linha "Substituída em parte" apontando para a ADR 0028; o texto original fica como registro.

## [2.67.0] - 2026-11-30

### Adicionado
- **Estudar ampliado no protótipo**, com 8 abas:
  - **Hoje:** o bloco do dia pela rotina real do `CONTINUAR.md`, o que ler e o curso indicado do currículo; domingo é folga.
  - **Trilhas** e **Conteúdos**, como antes.
  - **Revisar:** cartões vencidos, caderno de erros (`just erro`), fichas a refazer e simulado intercalado.
  - **Leituras:** os 9 livros da biblioteca, com situação e assuntos, o registro de leitura e a regra de direitos.
  - **Validar notas:** as 5 checagens (fonte conferida, glossário, contradições pela IA local, exercícios, revisão de quem sabe), com fila por nota, mais o glossário com "onde você usa".
  - **Carreira:** os 9 formatos do Recrutador, com a escala e a regra de "pronto", e as certificações.
  - **Progresso:** total do currículo e previsão a 20 h por semana (calculada pelo tempo de cada módulo), retenção e estimado × real.
- 8 requisitos funcionais novos de estudo (RF26 a RF33) e os elementos do Estudar atualizados em `data/central-telas.json`.
- Botão "Validar esta nota" no passo Ficha da aula; o teste de navegador cobre as 8 abas.

### Corrigido
- A agenda do protótipo mostrava uma rotina inventada; agora usa a rotina real (seg e qua ofício e setup, ter Akita, qui bloco profundo, sex matemática, sáb ofício leve e física, dom folga).

## [2.66.0] - 2026-11-30

### Adicionado
- **Requisitos completos da Central** em `data/central-telas.json` (fonte única), cada item com estado (pronto, parcial ou falta) e fase do plano:
  - **elementos de cada página**: os 7 destinos e 4 páginas transversais (Guardar e varredura, Busca e perguntar, Auditoria, Configurações);
  - **25 requisitos funcionais** (RF01 a RF25), em núcleo, conteúdo, estudo, negócios, desenvolvimento e operação;
  - **12 requisitos não funcionais** com meta (segurança, LGPD, desempenho, disponibilidade, usabilidade, acessibilidade, backup, manutenção, testes, custo, observabilidade, portabilidade);
  - os elementos comuns a todas as páginas.
- `docs/central/requisitos.md` gerado com páginas, RF e RNF; o teste cobra IDs em sequência, estado e fase de cada um.
- Protótipo: aba Requisitos do Setup com RF, RNF e elementos, filtrável por estado; selo "prontos · parciais · faltam" em cada tela; páginas **Perguntar**, **Auditoria** e **Configurações**. O teste de navegador cobre as três.

## [2.65.0] - 2026-11-30

### Adicionado
- **Avaliação da Central com pesquisa de mercado** (`docs/avaliacao/2026-11-30-central-mercado.md`): comparação com Homepage/Homarr/Glance, Khoj/AnythingLLM/Open WebUI, Backstage, OpenHands Agent Canvas e msgvault/mbsync, e 11 lacunas priorizadas. As P0 são perguntar aos seus materiais com citação, portão de qualidade antes de publicar, ver os passos e o diff do agente e login forte para o acesso de fora; elas esperam a sua decisão.
- Leitura de tudo o que é seu, com os limites de cada fonte: celular só nas pastas escolhidas (iPhone limitado), Drive, e-mails pessoais, e-mail da escola fora por padrão e GitHub.
- ADR 0029 ganha a decisão 1b: **M3** (e-mails pessoais por mbsync + notmuch, só leitura, nunca em IA na nuvem) e **M4** (GitHub pelo `gh` só leitura); `data/materiais.json` com as duas fontes novas.

## [2.64.0] - 2026-11-30

### Adicionado
- **ADR 0029 · mineração:** o setup vasculha sozinho os seus arquivos e o Google Drive e garimpa código aberto no GitHub.
  - Varredura toda noite depois do backup (23h15) e com `just minerar`: Documentos, Área de trabalho, Downloads, Entrada do celular, HD e pendrives, e o Drive pelo rclone **só leitura**; nunca altera, move ou apaga a origem; classifica por regra e IA local, nada vai para IA na nuvem; o resultado vira um lote em "Para você decidir" (partes de até 200).
  - Garimpo em duas etapas: G1 busca e dá nota pelos 5 indicadores sem clonar; G2 testa num Podman sem internet, passa por Syft, ScanCode, OSV-Scanner, Trivy, Semgrep e gitleaks e abre PR em rascunho. GPL só para estudo.
  - Ordem proposta: A0 → M1 (varredura local) → G1 → A1 → M2 (Drive) → G2 → caixa postal.
- `data/materiais.json` → `varredura`: as 6 fontes, todas só leitura (o teste confere, e o Drive só com `drive.readonly`).
- Ferramentas novas no registro e nos instaladores: `rclone`, `syft` e `osv-scanner` (mise), `semgrep` e `scancode-toolkit-mini` (uv).
- Protótipo: aba **Varredura automática** em Guardar e aba **Garimpo** em Sistemas; o teste de navegador cobre as duas.

## [2.63.0] - 2026-11-30

### Adicionado
- **Minha AMtech v2: protótipo navegável** (`docs/central/prototipo/`, ADR 0026), uma casca profissional para a Central, com os padrões das plataformas de ensino (Alura, Rocketseat, DIO, Udemy e Estácio) aplicados ao seu dia:
  - Início com "continue de onde parou", "Para você decidir", a semana contra a meta de 20 h e as rendas da onda 0;
  - Estudar com Minha jornada (5 níveis do Professor), 16 trilhas e 180 assuntos do mapa, que destravam pela prova do que dependem, mais Revisões, Certificações e Agenda;
  - aula no formato player (7 passos do método, notas por assunto) e **modo foco** de 25 min com o protocolo de fim de bloco;
  - **videoaulas** (só suas, tocadas do notebook, com velocidade, legenda .vtt e marcação de momento nas notas; vídeos indicados do Akitando abrem fora), **artigos** (seu texto do mapa-de-estudo, com fontes oficiais, licenças e tempo de leitura) e **laboratórios virtuais** (código no navegador num Web Worker com limite de 2 s; Juice Shop/WebGoat, alvo isolado e terminal do WSL no notebook, subir containers pede o seu ok), juntos na aba Conteúdos;
  - Delegar (regra 0 tokens → IA local R$ 0 → decisão sua), Ensinar (sem nome de aluno), Rendas, Sistemas, Modo técnico e procura com Ctrl K;
  - tokens Aura, ícones Lucide, JavaScript só de arquivo (CSP), 390 px sem rolagem lateral; testado no Chrome no celular e no notebook.
- **ADR 0027**: a Central abre de qualquer lugar sem o notebook ligado (caixa postal na VM grátis da Oracle, só pelo Tailscale, que não executa nada e nunca guarda cofre nem materiais; o notebook busca a fila quando liga); conversa no centro com **menu fixo que você liga e desliga** por aparelho; conteúdo de estudo num formato só para a Central e o Instituto; templates Jinja2 sem build; **entrada única de materiais** (`just guardar`).
- Protótipo: botão **Menu fixo** (lembrado por aparelho; sem menu, o menu fica no ☰ e no Ctrl K), caixa de pedido no topo do Início (abre a tela certa ou responde) e a tela **Guardar material** (sugere o destino pelo nome, mostra a regra de cada destino e só guarda com tudo escolhido).
- **ADR 0028 · marca AMTECH e mapa de requisitos:** a Central usa a logo da empresa de TI (símbolo neurônio + placas, nome AMTECH) e a paleta Azul `#1D3BFF`, Marinho `#0B1437` e Gelo `#EEF2FA`, com Space Grotesk nos títulos; o Aura segue nos produtos para clientes. A Central v1 ganha o mesmo ícone e cor.
- `data/central-telas.json`: 7 destinos (Início, Delegar, Estudar, **Criar**, **Negócios**, Sistemas, **Setup**) cobrindo as 23 camadas, as 59 receitas permitidas e os 22 fluxos; o teste falha se algo ficar sem tela. Gera `docs/central/requisitos.md`, com o que cada um dos 15 papéis exige e o estado no protótipo.
- Protótipo: abas **Comandos**, **Camadas** (os 481 blocos, com filtro) e **Jornadas** (fluxos passo a passo) em toda tela; Setup com Cofre, Custos e Requisitos; Ctrl K procura nos blocos; rotas antigas levam às novas.
- `tools/central/e2e_prototipo.py`: teste no Chrome (390 e 1366 px) dos fluxos de todas as telas; roda no notebook, fora do CI.
- `data/materiais.json`: os 7 destinos (estudo, editora, cursos, aulas, mídia, clientes, pessoal), todos em `~/AMtech` (fora do Git, no backup), cada um com a regra de IA na nuvem; o teste barra destino fora de `~/AMtech` e exige "nunca" para pessoal e cursos.
- `data/laboratorios.json`: registro dos laboratórios virtuais (fonte única; o teste confere arquivos e assuntos).
- `tools/central/prototipo.py` gera `dados.js` a partir de `data/*.json` (inclui fontes oficiais, leituras do Akita e laboratórios); o `--check` entra no `just check` e no CI.

### Mudado
- ADR 0024 aceita para a Minha AMtech (o Instituto AMS continua proposta até a fase I0).

### Removido
- Protótipo v1 (`dados.js` de 254 KB copiado à mão em 21/11, desatualizado); continua no histórico do Git.
## [2.62.3] - 2026-12-01

### Alterado
- CI (`docs.yml`): o job de dados roda `just check` em vez de repetir a lista de verificações. A lista agora vive só no `justfile`; antes as duas já tinham divergido (o CI não rodava `tools/git/versoes.py --check`) e alguns testes rodavam duas vezes.
- Modelos da Fábrica de aulas numa fonte só: `tools/fabrica/modelos/` (cópias idênticas) saiu; o teste e o `plano_semanal.py` usam `infra/templates/repo-aulas/ementas/exemplo.toml` e `regras/alan.toml`.
- Os três `LEIA.md` idênticos do esqueleto `repo-aulas` (`aulas/`, `documentos/`, `modelos-escola/`) agora dizem o que vai em cada pasta.

## [2.62.2] - 2026-11-29

### Corrigido
- `ferramentas.py --estado` dava n8n, Grafana, Uptime Kuma, Postgres de métricas e LiteLLM como não instalados, com os containers rodando: procurava o projeto pela pasta (`automacao`, `ia`), mas os compose.yaml usam `name: amtech` e `name: amtech-ia`. Agora lê o `name:` de cada compose.yaml (sem ele, vale a pasta, como no Compose). Vale também para casa, dados, jarvis e rede. Afetava o item 8 do `just validar` e o `just instalar`.

## [2.62.0] - 2026-11-28

### Adicionado
- **Cofre na Central** (`/cofre`, ADR 0025): buscar, ver e copiar senhas, tokens e códigos 2FA do cofre KeePassXC que já existe.
  - A Central não guarda nada: lê o `.kdbx` pelo `keepassxc-cli`, com a senha mestra pela entrada padrão;
  - desbloqueio por sessão e com prazo (5 a 60 min); sair, trancar ou reiniciar fecha o cofre;
  - a senha e as notas (onde ficam os códigos de recuperação) só saem do servidor no clique; pelo celular, cada uma pede a senha mestra de novo;
  - só o dono; 5 senhas mestras erradas trancam por 15 min; cada leitura vai para a auditoria, sem o valor;
  - aba **O que guardar**: os 266 itens do inventário do setup (contas, segredos dos serviços, chaves, anotações e o que estava no
    caderno), com ✅ para o que já está no cofre e o grupo e o título sugeridos para o que falta.
- `data/senhas.json`: Gmail pessoal e de trabalho, Central AMtech e códigos de recuperação do GitHub no inventário; palavras de busca
  próprias para BitLocker, restic, age, gocryptfs, WhatsApp e códigos de backup (antes "chave" e "senha" achavam entradas erradas).

### Corrigido
- O Gmail principal sumia do inventário: o Google Ads usava a mesma palavra de busca ("google") e o item era descartado como repetido.
- `tools/central/test_cofre.py`: 13 testes (keepassxc-cli falso e de verdade, notebook e celular, papel leitor, auditoria sem segredo).

## [2.61.1] - 2026-11-27

### Segurança
- `python-multipart` 0.0.20 → 0.0.33 em `tools/central/requirements.txt`: fecha os 7 alertas do Dependabot (3 altos, 1 médio, 3 baixos; o último corrigido na 0.0.31). A 0.0.34 ficou de fora por ter menos de 2 semanas. Os 68 testes da Central passam com a versão nova.

## [2.61.0] - 2026-11-27

### Adicionado
- **Central AMtech v1** (`tools/central/`, ADR 0023): `just central` sobe em `http://127.0.0.1:8700`; `just central-usuario NOME` cria o usuário.
  - Telas Hoje, Comandos, Aprovar, Execução (saída ao vivo) e Auditoria; funciona em 390 px e como app instalável.
  - Login com scrypt, bloqueio depois de 5 erros, sessão HttpOnly/SameSite=Strict, CSRF, Host e Origin conferidos, CSP sem script inline.
  - Executor sem shell, com ambiente mínimo (sem tokens) e tempo limite.
  - Aprovação com validade de 30 min e uso único; o merge pede o número do PR.
  - Tabelas `central_*` no `nucleo.db` com migrações, organizações, papéis e usuários; auditoria com corrente de hash.
- **Pedido em português** na tela Hoje ("O que você quer fazer?"), com o mínimo de tokens:
  - regra fixa (0 tokens), depois motor de decisão (o que é decisão sua não vira plano), depois IA local (Ollama, R$ 0, só as 12 receitas mais parecidas);
  - todo plano passa pela allowlist; só o que é de regra fixa e só lê roda sem clique;
  - pedidos guardados em `central_prompts` (migração 2), com sugestão de "virar regra" depois de 3 vezes (regra de três).
- Formulários de `diag`, `erro`, `atrito` e `motor-custo` (argumentos com opção, como `--certo`); só `ficha` e `vitrine` continuam só no terminal.
- `data/central.json`: allowlist única das 70 receitas (automatico, avisa, pede-ok, so-terminal, proibido), com padrão por argumento, subcomandos e opções permitidos.
- `tools/central/allowlist.py --check` no `just check` e no CI: falha com receita não classificada ou que cole argumento no bash.
- Revisão de segurança independente (sem o contexto de quem escreveu) e correções:
  - `site` sem `--checar` recria o site e agora pede aprovação; o pedido em português só usa `--checar`;
  - auditoria assinada com HMAC (chave em `~/.config/amtech`, fora do banco) e âncora da última linha, que detecta linhas apagadas no fim;
  - Origin conferida com a porta, e `null` é recusado;
  - o check barra lista ou opção em receita de parâmetro fixo (o argumento a mais viraria outra receita no `just`);
  - aprovação e plano não se perdem quando não há vaga para rodar;
  - a aprovação reconfere a allowlist com o pedido original;
  - a saída em memória fica limitada; a leitura tem prazo, então um processo que escapou do grupo não prende mais a receita;
  - a âncora da auditoria é assinada e gravada dentro da trava do banco; sem âncora válida, a auditoria acusa alteração.
- `tools/remoto/fila.py`: `@..` não vira mais nome de repositório.
- **Plano do frontend** (`docs/central/frontend.md`, ADR 0024 proposta), feito depois da leitura dos três repositórios:
  - duas superfícies: Minha AMtech (painel do dono, paleta Aura fixa) e Instituto AMS (portal do aluno, separado da Central);
  - o design system Aura como fonte única;
  - as telas, os fluxos, as sugestões por papel e as fases A0–A6 e I0–I4.
- 68 testes em `tools/central` (45 só com a biblioteca padrão; 23 de ponta a ponta com FastAPI, que o CI instala).
- Passo `central-v1` no roteiro e ADR 0023.

### Corrigido
- **Injeção de comando em 40 receitas do `justfile`**: o argumento era colado no texto do bash (`"{{texto}}"`), e um valor com `"` ou `$(…)` executava comando. Agora todas usam `"$1"`/`"$@"` (o `set positional-arguments` já estava ligado). O `aprovar` recusa número de PR inválido.
- **`just check` travava no teste de senhas quando rodado no terminal**: com o `gum` instalado e a entrada sendo um terminal, o `escolher` abria a tela interativa do `gum` escondida (a saída ia para o log) e esperava para sempre. Pelo pre-push não havia terminal, por isso lá passava. Agora o `gum` só aparece quando ninguém passa `ler` (os testes passam). O cofre de teste usa derivação curta (`-t 100`).

## [2.60.0] - 2026-11-26

### Adicionado
- `scripts/wsl/ollama-windows.sh [--simular]`: grava no Windows (variável de usuário, sem administrador) `OLLAMA_HOST=127.0.0.1:11435` para o Ollama do Windows; idempotente, confere depois de gravar. A porta vem de `data/portas.json` (`ferramentas.py --ollama-windows-host`).
- `data/portas.json`: reservadas a 11434 (Ollama do WSL, publicada pelo wslrelay em 127.0.0.1) e a 11435 (Ollama do Windows).
- `just validar`, item 8: confere o `OLLAMA_HOST` do Windows; a 11435 entra nas portas que só podem escutar em 127.0.0.1.

### Corrigido
- O Ollama do Windows escutava em `::` na 11434 (achado do `just validar` em 26/11). Corrigido à mão pelo Alan (fechado, fora da inicialização, `OLLAMA_HOST` na 11435) e agora reproduzível pelo script. Registro `win-ollama-ollama` atualizado.

## [2.59.0] - 2026-11-26

### Adicionado
- **Cofre e chave do age no backup** (P0 G1/G2 da análise de lacunas): o `backup.sh` leva sempre os cofres `.kdbx` achados (os mesmos lugares do `segredos.sh`; no PC, `Documents\Cofre\Cofre.kdbx` e o antigo `cofre senhas.kdbx`) e a chave do age (`SOPS_AGE_KEY_FILE` ou `~/.config/sops/age/keys.txt`), fora das `BACKUP_PASTAS`. A lista sai de `validar.py --criticos`, a mesma que o validar confere.
- `just validar`, item 3: o cofre e a chave do age estão no **último snapshot** (`restic ls latest`); avisa quando a chave ainda não existe ou quando algum dos dois ficou fora. O ensaio do backup confere que o `backup.sh` leva os dois.
- Passo `age-recuperacao` no roteiro, do Alan: cópia da chave do age fora do PC (papel ou segundo YubiKey), testada decifrando um arquivo.

## [2.58.0] - 2026-11-26

### Adicionado
- `scripts/wsl/backup-externo.sh` e `just backup-externo` (P0 B1a da análise de lacunas): cópia do repositório restic do SSD para o HD externo com `restic copy`, a mesma senha e os mesmos parâmetros de blocos (o repositório do HD é criado na primeira vez); depois `forget` com a mesma retenção e `check` de 5%. Recusa destino no C: (o mesmo SSD) e em `/mnt/<letra>` sem disco montado, dizendo como montar o HD. Caminho do HD em `RESTIC_REPOSITORY_EXTERNO` no `backup.env`.
- `just backup-externo --restaurar` (B2): restaura o último snapshot do HD numa pasta temporária e confere que o número de arquivos bate com o snapshot de origem no SSD; grava `backup.externo.restaurado` no núcleo.
- `just validar`, item 3: cópia no HD feita há no máximo 8 dias e restauração do HD testada há no máximo 35; avisa o que rodar quando falta. Passo `restic-hd` no roteiro.
- `tools/git/versoes.py --check` no `just check`: toda versão citada no ESTADO.md tem cabeçalho `## [X.Y.Z] - AAAA-MM-DD` no CHANGELOG.md.

### Corrigido
- Cabeçalho da 2.57.0 no CHANGELOG, que a junção deste PR tinha apagado.

## [2.57.0] - 2026-11-25

### Adicionado
- `docs/avaliacao/2026-11-25-lacunas.md`: análise de lacunas com os 15 papéis, sem instalar nada: o setup contra um setup profissional .NET/TypeScript (nuvem, Kubernetes, SQL Server, mensageria, CD, observabilidade, SAST e dependências, backup fora do SSD, segredos), o que falta para operar uma pequena empresa de TI (e-mail com SPF/DKIM/DMARC, Pix com cobrança, NFS-e, contrato e LGPD, financeiro, CRM, monitoramento e backup de sites de clientes) e o `mapa-de-estudo` contra os fundamentos, com onde cada ferramenta do setup é estudada. Cada lacuna com prioridade (P0–P3), esforço e fase (F0–F3); plano de ativação das contas de nuvem só no papel; 7 PRs pequenos de F0 em ordem.

## [2.56.1] - 2026-11-25

### Corrigido
- **GlitchTip 7 não tem mais worker separado:** o `glitchtip-worker` chamava `./bin/run-celery-with-beat.sh`, que não existe na 7.0.0 (o `run-worker.sh` recusa rodar e explica que o processo web serve o HTTP e consome a fila). O serviço saiu do compose e do registro (187 ferramentas); o `glitchtip-web` subiu o limite para 640 MB.
- **n8n estourava a memória** ("JavaScript heap out of memory", 12 reinícios) com o `mem_limit` de 512 MB do PR 3; agora 1536 MB (usa ~375 MB em repouso; o pico é a migração do banco na primeira subida).
- Achados ao subir o perfil trabalho (`just ligar trabalho`) e testar os 22 serviços: todos rodando, portas só em 127.0.0.1 e resposta HTTP (o Akaunting responde 404 na raiz até o assistente de instalação, o soft-serve é SSH e foi testado por TCP, o Postgres de métricas por TCP).

## [2.56.0] - 2026-11-25

### Adicionado
- **`just aprovar N`:** marca o PR como pronto, faz o merge e só termina com sucesso se o GitHub disser MERGED (confere por até 1 minuto). É o jeito do Alan aprovar; para o Claude, `just aprovar` está na lista `deny` do `.claude/settings.json` (testado: bloqueado).
- **Hook `pre-push`:** roda o `just check` e bloqueia o push se falhar; push só de tag ou só apagando branch passa direto. Ligado no PC (`core.hooksPath`), e o `just validar` (item 6) confere. Testado com um `just` falso que falha (bloqueia) e outro que passa (libera). 1 teste novo.
- `.claude/settings.json`: `git push --no-verify` também na lista `deny`.
- `CLAUDE.md`: merge com `just aprovar N`; ao fim de cada PR, uma linha só ("pronto para aprovar: ! just aprovar N"); pós-merge só depois de conferir MERGED.

### Alterado
- O `pre-push` não cria mais a tag no push (ela ficava no commit da branch); a tag é criada depois do merge, no commit do merge. Passo `el-hook-tags` do roteiro e `docs/boas-praticas.md` atualizados.

## [2.55.1] - 2026-11-25

### Corrigido
- **headscale** volta a ter configuração: `infra/soberania/headscale/config.yaml.example` (sem segredo; `server_url` em 127.0.0.1:8085; validado com `headscale configtest` na v0.29.7, sem avisos) e `scripts/wsl/headscale-config.sh`, que copia o modelo para `config.yaml` e avisa quando o Docker deixou uma pasta de dono root no lugar. O `just instalar` roda esse passo antes do headscale. `LEIA.md` atualizado. 1 teste novo.

## [2.55.0] - 2026-11-25

### Adicionado
- `scripts/wsl/gerar-env.sh <pasta>`: cria ou completa o `.env` de uma pasta de serviços a partir do modelo, sem nunca mostrar valores (`chmod 600`, idempotente). Gera aleatório só as chaves que a pasta declara (automação, casa, ia); senha que vem de fora, como a das câmeras do jarvis, fica na lista "preencha você". `*_VERSAO=latest` vira vazio, para valer a versão fixa do compose. O `infra/automacao/gerar-senhas.sh` passa a chamar esse script.
- `just instalar`: quando a pasta de um serviço Docker tem modelo de `.env` e ainda não tem `.env`, o `gerar-env.sh` roda antes do `pull`. 3 testes novos.

### Corrigido
- `infra/automacao/.env.example` trazia `N8N_VERSAO=latest` e `GRAFANA_VERSAO=latest`, que derrubariam as versões fixas do compose; agora vazios.
- `just instalar`: a conferência depois de instalar acusava falso erro em serviço Docker (o container só nasce no `just ligar`); Docker sai dessa conferência.

## [2.54.2] - 2026-11-25

### Corrigido
- **sops** nunca funcionou: o mise baixava o binário com o nome do release (`sops-v3.13.3.linux.amd64`) e não existia comando `sops`. Agora `bin = "sops"` no `config.toml` do mise (versão fixa 3.13.3).
- **probe-rs** também não: o mise pegava o arquivo `target-gen` do release. Agora `asset_pattern` aponta para `probe-rs-tools-x86_64-unknown-linux-gnu.tar.xz` (versão fixa 0.32.0).
- `just instalar`: depois de rodar, confere de novo o PC e acusa erro quando o comando terminou bem mas a ferramenta continua sem existir (foi assim que o sops passou despercebido). 1 teste novo.

## [2.54.1] - 2026-11-25

### Corrigido
- `just validar` (item 6): o alarme "vigia agendado não rodou nos últimos 30 runs" era falso num dia com muitos PRs (o run semanal saía da janela dos 30 mais recentes). Agora o último run agendado do `vigia.yml` é buscado à parte e conferido como o docstring já dizia: no máximo 8 dias e terminado com sucesso. 1 teste novo.
## [2.54.0] - 2026-11-25

### Adicionado
- **`just instalar <alvo>`** (PR 6): com um perfil (sempre, trabalho, sob-demanda, laboratorio), um tipo, um id ou `tudo`, instala só o que falta, lendo `data/ferramentas.json`; um comando por ação, sem repetir; `sudo` só roda se já estiver liberado, senão vira lista para o Alan; passos manuais idem; `--simular` mostra o plano. `just instalar` sem alvo continua montando o setup inteiro.
- Toda ferramenta tem perfil (antes só os serviços). 2 testes novos.

## [2.53.0] - 2026-11-25

### Adicionado
- **Extensões do VS Code no Ubuntu** (PR 5 do plano): `just extensoes-wsl` (`scripts/wsl/extensoes-vscode.sh`) instala no VS Code do WSL as extensões marcadas com `"wsl": true` em `data/ferramentas.json`. É o primeiro script que lê a lista direto da fonte única. Idempotente e com `--simular`; na primeira vez, o próprio `code` instala o servidor do VS Code no Ubuntu, sem abrir janela. Instaladas no PC: as 14 do registro.
- `data/ferramentas.json`: campo `wsl` nas 16 extensões (14 também no Ubuntu; `remote-wsl` e `powershell` só no Windows), exigido pela validação.
- `just validar` (item 8): avisa quando falta extensão no Ubuntu. A conferência lê `~/.vscode-server/extensions/extensions.json` direto, sem instalar nada. 4 testes novos.

## [2.52.0] - 2026-11-25

### Alterado
- **Fim do congelamento** (emenda da ADR 0022, decisão do Alan): o objetivo passa a ser instalar e configurar todas as ferramentas de `data/ferramentas.json` e criar a Central para usar 100% do setup do notebook e do celular (Tailscale), com login, CSRF, auditoria e PWA desde o começo.
- A Central v1 tem **usuários, permissões e `organizacao_id` no banco desde o início** (contas por pessoa, papéis, permissões por ação, auditoria por usuário), para virar ferramenta de clientes depois sem reescrever.
- Voltam a "normal" no registro: KeePassXC, `keepassxc-cli`, `sops`, LiteLLM e headscale. bore e cloudflared continuam parados (túnel para a internet).
- O timer do pipeline de conteúdo **continua parado**, agora por custo: precisa de chave de API paga, que o Alan não vai criar (FinOps); rever em 2027-01-20.
- `organizacao_id` desde a v1 da Central em usuários, permissões e dados (aprovado; detalhe na ADR da Central).
- `CLAUDE.md`: a seção do congelamento vira "Plano em vigor" (ordem: PR 4 → PR 5 → PR 6 `just instalar` → instalar perfil por perfil → ADR da Central); PO, veto e Growth sem referência ao congelamento; tabela de decisões atualizada. As regras de segurança, de Git e de versão continuam.
- Regras comuns das IAs: o segredo volta a ficar no KeePassXC (a senha do restic também no caderno).

## [2.51.0] - 2026-11-25

### Adicionado
- **Perfis no `just ligar`** (PR 4 do inventário): `just ligar` continua sendo o perfil *sempre*; `just ligar trabalho`, `just ligar sob-demanda` e `just ligar laboratorio` sobem também os serviços Docker do perfil, lidos de `data/ferramentas.json`, com os `--profile` de cada compose. `--simular` mostra o plano; `just desligar <perfil>` para só os containers do perfil.
- Perfil novo **sob-demanda** (Metabase e PocketBase), para o `just ligar trabalho` não subir 1,5 GB de Metabase nem compilar o PocketBase toda vez.
- `ferramentas.py --perfil NOME --acao ver|ligar|desligar`. 5 testes novos, incluindo um que confere se o `ligar-tudo.sh` aceita exatamente os perfis do registro.

### Corrigido
- O `just ligar` subia o LiteLLM, que está parado por decisão (ADR 0022); agora o passo 5 lê a decisão no registro e pula.

### Alterado
- AMKaixara no `CLAUDE.md` e na ADR 0022: am-kaixara#26 juntado e Postgres e Redis religados em 127.0.0.1 com os mesmos dados.

## [2.50.0] - 2026-11-25

### Adicionado
- `mem_limit` em todos os 40 serviços dos 10 compose.yaml (cerca de 2× a RAM estimada em `data/ferramentas.json`, mínimo 128 MB; soma de 19,9 GB se tudo subisse junto).
- `ferramentas.py --check` (no `just check` e no CI): falha com serviço sem `mem_limit` ou com imagem de versão flutuante (`latest`, `stable`, `main-stable`, sem tag, inclusive como padrão `${X:-latest}`). 5 testes novos.

### Corrigido
- **ghostfolio** saía em loop (2.026 vezes): `sslmode=prefer` com o Prisma 7.10 exige TLS que o Postgres interno não tem; agora `sslmode=disable` (rede interna do Docker). Testado: sobe na 3.100.0 e fica no ar.
- **soft-serve** apontava para `charmbracelet/soft-serve`, que não existe no Docker Hub (o serviço nunca subiria); agora `ghcr.io/charmbracelet/soft-serve`.
- 24 imagens com versão fixa no lugar de `latest`/`stable` (versões estáveis mais recentes dos registros em 25/11/2026): Metabase v0.65.7, LiteLLM v1.83.14-stable, n8n 3.4.0, Grafana 13.0.2, Juice Shop v20.4.0, WebGoat v2026.5, Piper, openWakeWord, Zigbee2MQTT, Frigate 0.18.3, faster-whisper, Home Assistant 2026.11.3, Paperless 3.5.1, Grocy, AdGuard v1.0.0, soft-serve, headscale, GlitchTip 7.0.0, MariaDB e BookStack da linuxserver, Actual 26.11.0, Ghostfolio 3.100.0, Firefly 6.7.9 e Akaunting 3.3.2.

## [2.49.0] - 2026-11-25

### Adicionado
- **ADR 0022:** todas as decisões de 25/11/2026 num lugar só (Central enxuta, congelamento até 20/01/2027, KeePassXC adiado, sops, LiteLLM e pipeline parados, headscale desligado de vez, Ollama do Windows só em 127.0.0.1, AMKaixara só em 127.0.0.1, bore e cloudflared desinstalados). "Decisões em vigor" do `CLAUDE.md` vira uma tabela que aponta para ela.
- `data/ferramentas.json`: toda ferramenta parada ou adiada tem `rever_em` (padrão 2027-01-20), exigido pela validação.
- `just validar` (item 8): avisa quando a data de revisão passa, quando uma ferramenta parada que abre acesso de fora continua instalada ou rodando, e **falha** se as portas 11434, 5432 ou 6379 escutarem fora do 127.0.0.1 no Windows. 6 testes novos.

### Alterado
- headscale, bore e cloudflared passam a "parada". O bore sai do `config.toml` do mise (desinstalado no PC).

## [2.48.0] - 2026-11-25

### Adicionado
- `data/ferramentas.json`: fonte única das 188 ferramentas do setup (33 programas do Windows, 16 extensões do VS Code, 45 pacotes apt, 49 CLIs, 5 serviços do Ubuntu e 40 serviços Docker), cada uma com código aberto, obrigatória, perfil (sempre, trabalho, laboratório), decisão (normal, parada, adiada), como conferir, como instalar e ligar, RAM e disco estimados dos serviços, acesso de fora e uma linha de documentação.
- `tools/ferramentas/ferramentas.py`: valida o registro, gera `docs/operacao/ferramentas.md` e, com `--check` (no `just check` e no CI), falha se `pacotes.json`, as extensões, os arrays dos scripts, o mise, o laço do uv ou os compose.yaml ganharem ou perderem ferramenta sem passar pelo registro; `--estado` mostra o que está instalado e rodando no PC. 20 testes, incluindo um para cada fonte divergente.
- `just validar`: item **8. Ferramentas** (obrigatórias instaladas e serviços sempre ligados no ar).

### Alterado
- `just validar`: KeePassXC, cofre `.kdbx`, sops, LiteLLM e o timer do pipeline aparecem como "parado/adiado por decisão do Alan" (NÃO EXISTE), não mais como PRECISA DE MIM. A matriz fica com 0 PRECISA DE MIM.

## [2.47.0] - 2026-11-25

### Adicionado
- `CLAUDE.md`: os 15 papéis (responsabilidade, quando entra, Definição de Pronto), 1 responsável + 2 a 3 revisores por PR, veto do PO, congelamento de 8 semanas (até 20/01/2027), Git só pelo Claude e merge só pelo Alan, uma versão por PR com tag depois do merge. Importa as regras comuns de `infra/templates/regras-ia/regras-ia.md`.

### Alterado
- Revisão retroativa: papéis corrigidos (Segurança inclui privacidade e LGPD; novos: Plataforma, Release/Configuração, IA/LLMOps, FinOps, Negócios/Growth), parte do Gerente de Release refeita (R1 a R8: nenhuma tag para 111 versões, PR sem versão, 26 branches juntadas, configuração sem controle). KeePassXC saiu do P0 e foi para "Adiado por decisão".
- Regras comuns das IAs: o segredo fica fora do repositório (no caderno; KeePassXC adiado por decisão).

## [2.46.2] - 2026-11-25

### Adicionado
- `docs/avaliacao/2026-11-25-revisao-retroativa.md`: revisão retroativa de 25/11 com 15 papéis (os 10 da avaliação mais FinOps, Privacidade/LGPD, Engenheiro de IA/MLOps, Engenheiro de Plataforma e Comercial/Growth): os 9 achados do Alan conferidos (7 confirmados, 2 corrigidos), 17 achados novos e 21 itens priorizados nas fases B a D, sem quebrar o congelamento.

## [2.46.1] - 2026-11-25

### Adicionado
- `scripts/windows/acordar-backup.ps1`: tarefa do Agendador "AMtech acordar backup" que, às 22h20, acorda o notebook suspenso (WakeToRun) e liga o Ubuntu por 30 minutos, para o backup do cron das 22h30 rodar com o terminal fechado. Roda depois, se o computador estava desligado (StartWhenAvailable). Sem administrador; `-Testar` e `-Desfazer`.

## [2.46.0] - 2026-11-25

### Adicionado
- `docs/hardware/estacao-am5.md`: plano de hardware da estação única AM5 (19/11/2026, recuperado do Google Drive): arquitetura, lista de compras com faixas de preço (R$ 32.660 a R$ 44.730), entrada enxuta (R$ 24 a 26 mil), upgrades em 4 fases e cuidados 24/7 (NUT, backup 3-2-1, hub USB isolado da bancada). Não muda a ordem de compras: a estação continua atrás da cascata do financiamento e do portão.
- Bloco `ws` (Workstation com GPU) aponta para o plano; link no índice da documentação.

## [2.45.0] - 2026-11-25

### Adicionado
- **Avaliação completa** em `docs/avaliacao/2026-11-25-avaliacao-completa.md`: o setup visto por produto, arquitetura, UX, back-end, front-end, banco, testes, DevOps, segurança e documentação, com críticas, plano de atualização em fases (A a E) e 3 decisões para o Alan.
- `data/portas.json` (fonte única das 33 portas do host e das reservadas: Portal 3010, OliveTin 1337, Central 8700) e `tools/portas/portas.py` (`--check` no `just check` e no CI; `--gerar` reescreve a partir dos compose.yaml). É a fase 0 da Central.
- `nucleo.py ultimo TIPO`: horas desde o último evento daquele tipo.

### Corrigido
- 5 conflitos de porta: Juice Shop 3000 → 3100, WebGoat 8080 → 8180, AdGuard 3001 → 3011, Metabase 3002 → 3012, Akaunting 8090 → 8091 (compose, roteiro e comentários).
- CI: a lista fixa de pastas deixava 7 pastas com testes de fora (biblioteca, colher, fontes, git, registro, senhas, validar); agora usa o mesmo laço do `just check` e também roda as conferências de biblioteca, senhas, fontes e portas.
- Resumo da manhã: o aviso de backup procurava arquivos em `~/backups`, onde o restic não grava; agora lê o evento `backup.concluido` do núcleo e avisa quando não existe ou tem mais de 36 h.
- `backup.sh`: o `nucleo.db` (fora do `BACKUP_PASTAS`) entra sempre no backup, como cópia consistente pela API de backup do SQLite.

## [2.44.3] - 2026-11-25

### Corrigido
- `just validar`: avisa quando o repositório do backup aponta para um disco do Windows que não está ligado ao Ubuntu (no WSL, `/mnt/d` pode existir só como pasta, e o `restic init` falhava com "permission denied" sem explicar).

## [2.44.2] - 2026-11-25

### Corrigido
- `just validar`: o backup só aparece OK no PC quando o arquivo de senha do restic existe, não está vazio e tem chmod 600 (antes bastava o `backup.env` existir), e a integração só fica OK quando o repositório restic existe de fato (antes, também só o `backup.env`). A mensagem diz o que falta: colar a senha, `chmod 600`, o disco ou o `restic init`. A senha nunca é lida, só o tamanho e a permissão do arquivo.

## [2.44.1] - 2026-11-25

### Adicionado
- Passo `fd-validar` no roteiro (fase Ferramentas do dia a dia) para o `just validar`.
- `just validar` (`tools/validar/validar.py`): refaz as checagens automáticas da validação de ponta a ponta (testes, roda no PC, roda sozinho, integração) e imprime a matriz; `--rapido` e `--restaurar`. Matriz e pendências em `docs/operacao/validacao.md`.

### Corrigido
- justfile: `set positional-arguments` global no lugar do atributo `[positional-arguments]`, que o `just` 1.21 do apt (Ubuntu 24.04, o que o bootstrap instala) não lê; antes, nenhuma receita rodava nessa versão.
- `backup.sh`: o evento `backup.concluido` nunca chegava ao núcleo (a última linha do `restic snapshots --compact` é um separador "-----" que o argparse lia como opção, e o `|| true` escondia). Agora usa o id pelo `--json`.
- `coerencia.py --relatorio` cria a pasta do relatório (sem `~/dev` dava traceback, escondido pelo `|| true` da receita).
- `professor-mapa` sem o MAPA.md: aviso com o que fazer no lugar do traceback.
- Receitas novas da `main` (`fontes` e `senha`) ajustadas para o `just` 1.21: sem o atributo `[positional-arguments]` e sem `*opcao` depois de parâmetro com padrão (`just senha` continua aceitando a busca opcional).
- `segredos.sh` também aceita o nome antigo do cofre (`cofre senhas.kdbx`) depois do caminho do roteiro, e o `just validar` procura nos mesmos lugares.
- `just validar` não trava esperando resposta de uma pergunta escondida (stdin vazio), e backup agendado que não roda aparece como FALHA.
## [2.44.0] - 2026-11-22

### Adicionado
- **Central AMtech** em `docs/central/`: contexto (diagnóstico, decisões montar → colar → construir, arquitetura, fonte de cada tela, segurança, fases), prompts prontos por fase para o Claude Code (`PROMPTS.md`) e o protótipo clicável (`prototipo/index.html`, dados reais do v2.40.0). Fase nova `f-central` no roteiro com os passos F0 a F6 e a revisão de segurança.
- Fase nova `f-ferramentas` (depois da fase Senhas): 8 passos para ligar e testar uma vez os 30 comandos que não estavam no roteiro (operação, motor, núcleo, estudo, coerência, vitrine, sala limpa e AMtech OS).
- `just check` agora falha se alguma receita do `justfile` não aparecer em nenhum passo do roteiro (teste em `tools/implantacao/test_gerar.py`).

## [2.43.0] - 2026-11-22

### Adicionado
- **Senhas sem procurar e sem digitar** (`tools/senhas/senhas.py`, sem IA): `docs/senhas.md` é o inventário gerado de tudo que precisa de senha no setup (126 itens: contas do `ecossistema.json`, segredos dos `infra/**/*.env.example` e os extras de `data/senhas.json`), com o grupo do cofre e o jeito de preencher cada um. Nenhuma senha aparece no repositório.
- `just senhas` mostra o que já está no cofre e o que falta; `just senha NOME` escolhe a entrada e copia a senha, que some da área de transferência em 20 s; `just senhas-criar` gera no cofre, depois da sua confirmação, as senhas dos serviços locais; `just senhas-rodar PASTA -- comando` sobe o serviço com os segredos vindos do cofre, só no ambiente daquele comando.
- `just cofre-abrir 30` / `just cofre-fechar`: desbloqueio temporário pelo chaveiro do kernel (keyctl), com prazo; nesse tempo os comandos não pedem a senha mestra. Fora dele, cada comando pede.
- Testes com um cofre descartável e o keepassxc-cli de verdade (pulados quando ele não está instalado). `just check` confere se o `docs/senhas.md` está atualizado.

## [2.42.0] - 2026-11-22

### Adicionado
- `just repos-visibilidade`: confere a visibilidade de cada repositório no GitHub contra o `repos.json`, sem IA; com `--aplicar` mostra o plano e só muda depois da sua confirmação (digitar o número de mudanças; repositório com GitHub Pages ou estrelas pede o nome). A chave do GitHub vem do KeePassXC pelo `scripts/wsl/segredos.sh` (entrada `GitHub/gh-admin`) e existe só durante o comando. Fork de repositório público é avisado como impossível; cada mudança vai para a auditoria do núcleo. Testes em `tools/repos/test_visibilidade.py`.

## [2.41.0] - 2026-11-21

### Adicionado
- **Fontes de estudo** (`tools/fontes/fontes.py`, `just fontes`, `data/fontes.json`, [docs/professor/fontes.md](docs/professor/fontes.md)): acervo privado em `~/AMtech/estudo`, fora do Git, para estudar pelo conteúdo original.
  - `baixar` clona só a pasta da documentação oficial, na versão cadastrada, e registra o commit: TypeScript Handbook, MDN, Node 22, Pro Git, Python 3.14 e PostgreSQL 18, cada uma ligada aos assuntos do mapa.
  - `entrada` guarda livros, aulas e notas com hash, licença e manifesto, e converte para Markdown sem IA quando a ferramenta existe (Docling, Pandoc, WhisperX com o minuto de cada fala); PDF de fora passa antes pelo Dangerzone. Sem a ferramenta, o arquivo fica "pendente" e nada se perde.
  - `buscar` procura no corpus e nas documentações.
  - `citar` confere, letra por letra, se um trecho existe na fonte (é a regra que impede alucinação no guia).
  - `conferir` entra no `just check`: falha se arquivo de fonte, livro digital ou PDF fora das pastas de documentos aparecer no repositório.

### Alterado
- Decisão de 21/11: todos os repositórios do Alan ficam privados, inclusive os sites do GitHub Pages (que saem do ar no plano grátis). `repos.json`, `docs/repositorios.md`, `CONTINUAR.md` e o plano em `data/coerencia.json` atualizados; as vitrines de cliente continuam planejadas como públicas.

## [2.40.0] - 2026-11-21

### Alterado
- **Professor na ordem do mapa-de-estudo** (ADR 0018): um módulo só é liberado quando o assunto dele está escrito e conferido no mapa (📘), quando todo assunto de que ele depende no mapa também está escrito e quando os módulos desses assuntos já passaram na prova. Antes, cada módulo tinha pré-requisitos próprios e o `just professor hoje` podia mandar TypeScript (2.1) e terminal (1.3) antes do 0.1.
- O dia da semana só filtra as trilhas; quando nenhuma trilha do dia tem módulo liberado, o `hoje` mostra o próximo da fila do mapa e os próximos assuntos que precisam ser escritos antes de entrar.
- `just professor aula` abre o arquivo conferido do mapa quando o assunto já está escrito, em vez de gerar outra aula por IA (`--gerar` força a aula extra). Evita aula duplicada e conteúdo não conferido.
- Pedido de aula: "a mesma ideia de 4 jeitos" passa a ser ideia pura → TypeScript → Python → sistema real (antes ainda dizia C#); a ficha dupla cita AM Gestão no lugar de Aura.
- Ids `o-csharp` e `o-dotnet` viraram `o-typescript` e `o-ts-projeto` (os títulos já eram de TypeScript); o progresso salvo e as aulas e provas já geradas são migrados na primeira execução, e o id antigo ainda é aceito.
- `tools/professor/mapa.py`: o retrato do mapa guarda se cada assunto está escrito (📘) e o caminho do arquivo; o `conferir` mostra a cobertura (hoje 40 de 180 assuntos têm módulo; 2 escritos).
- `docs/implantacao/INSTALACAO-AUTONOMA.md` e `CONTEXTO-OUTRA-CONTA.md`: o PR #4 já está na `main` desde 12/11; o passo 1 virou "rode git pull na cópia do Windows".

### Corrigido
- Motor ausente ou com erro não derruba mais o Professor com traceback do Python: aviso em português com o que fazer, e a `aula` cai no motor `imprimir` sozinha.
- `just professor nota ID NOTA`: registra a nota tirada nos exercícios e no gabarito do arquivo do mapa, sem IA, na mesma escada de revisão. Sem isso, quem não tem o `claude` instalado ficava preso no 0.1 (o 0.2 só libera com o 0.1 aprovado).

### Adicionado
- Verificador de coerência: regras `rotulo-plano-antigo` (rótulos [00-SUMARIO-UNICO…], [00-PLANO-UNIFICADO…] e [00-PLANO-MESTRE…] em links que já apontam para o PLANO-UNICO; troca segura) e `ensino-csharp`; decisão "Estudo: a ordem é a do mapa" no plano.

## [2.39.0] - 2026-11-20

### Adicionado
- Verificador de coerência (`tools/coerencia/coerencia.py`, regras em `data/coerencia.json`): o objetivo, as decisões em vigor e os termos que ficaram velhos (nomes antigos dos sistemas, restaurantes, 3 CNPJs, rendas antigas, .NET no centro). Confere todos os arquivos de texto, diz arquivo por arquivo e linha por linha o que atualizar, e com `--corrigir` troca sozinho o que tem troca segura. Roda no `just check` e no CI (falha com "erro"); `just coerencia` confere todos os repositórios em `~/dev` e grava `~/dev/COERENCIA.md`. Histórico (ADRs, CHANGELOG, ESTADO, 99-arquivo) fica de fora.

### Alterado
- Todo o dev-setup passou no verificador: AM Kaixara, Rotara, Rendara e Vendra viraram AM Gestão · Caixa, Pedidos, Financeiro e Loja online; exemplos de padaria viraram pet shop; "stack fixa" virou "stack definida (ADR 0017)"; limite de 4 rendas "agora".
- .NET é reserva também na instalação: o `bootstrap.sh` só instala o SDK com `AMTECH_DOTNET=1`, e o `verificar.sh` não cobra mais o .NET como obrigatório.
- Passo "cadastro na avaliação de IA" saiu do roteiro (oferta descartada); o roteiro não exige passo para oferta descartada.

## [2.38.0] - 2026-11-20

### Alterado
- Revisão de coerência de todos os textos escritos à mão e dos dados que geram documentos: nada mais apresenta .NET/Aura como stack principal, AM Rendara/Kaixara/Rotara como produtos separados (agora são módulos do AM Gestão), restaurantes, nove negócios, 3 CNPJs, 3 rendas "agora" ou a avaliação de IA como renda atual. ADRs, CHANGELOG e ESTADO ficam como histórico.
- Ordem de execução (`docs/operacao/07`) reescrita com a sequência de 20/11 e a rotina real (domingo de folga; revisão no sábado). Marca e presença (`docs/operacao/02`) e `config/marca.md` com as 6 empresas.
- Planejador do grupo sem as fases de restaurante (C1 a C3), que quebravam a página.

## [2.37.0] - 2026-11-20

### Removido
- Restaurantes próprios fora do plano (decisão do Alan, 20/11): negócios sushi, cafeteria e padaria (`data/negocios.json`, documentos 07 a 10 de `docs/negocios/`, blocos do ecossistema, passos C1 a C3 do roteiro); ofertas sushi, aula de sushi, cafeteria, padaria, mercadinho autônomo, máquina de lanches e revenda de veículos. A frente de alimentação e o 3º CNPJ saem; o grupo fica com 2 CNPJs.

### Adicionado
- Suítes e pacotes de software (`data/softwares.json`, seção nova em `docs/operacao/softwares.md`): AM Gestão é a suíte 1 (MVP Caixa + Pedidos + Financeiro, vendida em pacotes) e os outros sistemas viram AM Serviços, AM Escola e AM Projetos, uma por vez. Validação: 3 ou mais sistemas por suíte, cada sistema numa suíte só, pacote só com sistemas da suíte, sistema sem suíte precisa de motivo.
- Livros da Editora (`data/livros.json` → `docs/editora/livros.md`, `tools/editora/livros.py`): *Lógica e Máquina* em 6 volumes, 52 capítulos ligados aos assuntos do mapa-de-estudo, com estado (notas, rascunho, escrito, revisado). Regra: o texto é do Alan, a partir das notas dele.

### Adicionado (empresas)
- `data/empresas.json` → `docs/empresas.md` (`tools/empresas/empresas.py`): as 6 empresas do grupo, cada uma com produtos principais no raciocínio do AM Gestão (componentes + pacotes), a sequência por etapa e as ofertas que sobram fora dos produtos (candidatas a corte). AMtech Maker (Maker + Campo, com a loja e o ponto de retirada) e AM Logística como "software primeiro, empresa depois", com fase 1, fase 2 e gatilho. O CI recusa frente sem empresa, componente inexistente, de outra empresa ou em dois produtos. Frente `fisico` virou `logistica`; a frente `maker` voltou para `campo`, agora AMtech Maker.
- Vitrines para clientes (`docs/vitrines/`, uma por empresa): para quem é, o problema, como cada produto resolve e os pacotes, sem número interno; `just vitrine EMPRESA DESTINO` copia como README do repositório público.
- `repos.json` com empresa e visibilidade de cada repositório e os repositórios planejados (4 de produto e 6 vitrines); `docs/repositorios.md` agrupado por empresa. Inclui o PR #11 (página dos repositórios).

### Removido (revendas)
- Revenda de notebooks, celulares, livros e peças (renda ativa de margem baixa e com estoque) e a automação do radar de revenda.

### Alterado
- Campo e Maker como linhas de renda do Grupo AMtech (frente nova `maker` no portfólio; Maker, kits, aluguel de kits e oficinas mudam para ela). Editora marcada como pausada.
- Ferramenta "Stack Aura (.NET + Next.js)" dos softwares virou "Stack AM (TypeScript + Next.js + PostgreSQL)", pela ADR 0017.
- CONTINUAR.md com as decisões de 20/11.
## [2.36.0] - 2026-11-20

### Adicionado
- `docs/repositorios.md`: todos os repositórios do GitHub por status (ativo, estudo, revisar, arquivar), com o papel e a stack de cada um, gerado de `repos.json` por `tools/repos/repos.py` (no `just docs`, no `just check` e no CI). Link no README. O mesmo texto serve de README do perfil do GitHub.

### Alterado
- `repos.json` com acentos e o produto único escrito como AM Gestão; `codigo-c-` (só PDFs de aula) e `instala-o-do-S.O-windows-pendrive` (vazio) passam para **revisar**.

### Corrigido
- `tools/vault/espelho.py` reconhece o vault também por `PLANO-UNICO-AMtech.md` ou `CARTAO-voce-esta-aqui.md` (o Sumário Único foi para `99-arquivo/` em 13/11), como o `vault.sh` da v2.34.1. Com teste.
- Modelo `repo-padrao`: o CI de qualidade usava `aquasecurity/trivy-action@0.28.0`, tag que não existe; agora as três ações (checkout, gitleaks e trivy) são fixadas por commit, como o próprio Semgrep do modelo exige. Os 4 repositórios padronizados hoje recebem a mesma correção.

## [2.35.0] - 2026-11-20

### Adicionado
- Professor ligado ao mapa-de-estudo: campo `etapa` em cada um dos 49 módulos de `data/professor/curriculo.json`, apontando para um assunto do `MAPA.md`. Retrato do mapa em `data/professor/mapa-assuntos.json` (180 assuntos, gerado por `tools/professor/mapa.py`; `just professor-mapa` regrava e confere). Teste no `just check` falha se um módulo apontar para assunto inexistente ou se a ordem do Professor contrariar os pré-requisitos do mapa. Os 2 módulos de física ficam com `etapa: null` e motivo (o mapa só tem física em H6.6).
- `data/portfolio.json`: campos `tipo` (`passiva`/`ativa`) e `onda` (0 a 3, ou null fora das ondas), seção "Ondas do plano" no portfólio e validação (só passivas nas ondas; "agora" = onda 0; "próxima" = onda 1). O antigo campo `tipo` (formato) virou `formato`.

### Alterado
- Rendas conforme a decisão de 18/11 (só passivas no plano): onda 0 = mini-curso, canais sem rosto, planilha do AM Gestão e catálogo; `max_agora` = 4; canais sem rosto = Primer Code, Bancada Dev e finanças (nome a definir); avaliação de IA descartada; sites, aulas, encomenda e laudo de sites como ativas, fora das ondas; ondas 1 a 3 preenchidas.
- `CONTINUAR.md` reescrito com a realidade pós-13/11: stack TypeScript + Python + SQL (ADR 0017), produto único AM Gestão, repositório público, plano de estudo único (ADR 0018), mapa-de-estudo, rendas passivas × ativas e os 3 canais.
- Ordem do Professor ajustada pelo teste: Astro aponta para 3.5 (HTML e CSS), testes do Akita para 2.4, DevOps para 3.9 e containers para 1.8, porque os assuntos mais altos do mapa contrariavam a ordem dos trimestres.
## [2.34.1] - 2026-11-20

### Corrigido
- `padronizar-repo.sh` pula o vault do Obsidian (`~/dev/notas`, ou pasta com `PLANO-UNICO-AMtech.md`/`CARTAO-voce-esta-aqui.md`): o modelo de repositório de código tinha sido aplicado na raiz do vault.
- `vault.sh` reconhece o vault por `PLANO-UNICO-AMtech.md` ou `CARTAO-voce-esta-aqui.md` (o Sumário Único foi para `99-arquivo/` em 13/11 e o script criava pastas modelo dentro do vault). Testes em `tools/vault/test_scripts_vault.py`.
- `instalar.ps1`: padrão `-MemoriaWSL 20GB` e novo `-ProcessadoresWSL 12` (o comentário dizia "metade dos 32 GB" com 12 GB).
- `verificar.sh`: com o contexto `desktop-linux` sem resposta, diz "abra o Docker Desktop no Windows".
- `.gitignore`: `infra/soberania/data/`.

## [2.34.0] - 2026-11-17

### Adicionado
- Ficha do assunto e colheita (ADR 0021): `just ficha ETAPA` cria uma ficha única por assunto do mapa de estudo; `just colher ETAPA` entrega a explicação ao pipeline de conteúdo, os exercícios ao banco (YAML) e ao Anki (TSV) e o plano de aula aos componentes do `ensino-ti`. Ligações em `data/aulas.json`.
- `just diag ETAPA c3 x2 c1`: diagnóstico com certeza por resposta, registrado em `07-estudo-e-carreira/diagnosticos.md`, com a decisão do roteiro.
- ADR 0020, que a v2.33.0 citava sem o arquivo existir.

### Alterado
- `just professor fechar` aponta para a ficha do assunto quando o módulo está ligado a uma etapa do mapa.

## [2.33.0] - 2026-11-17

### Adicionado
- Caderno de erros e atritos do setup (ADR 0020): `just erro`, `just erros`, `just atrito`, `just atritos`, gravando em um arquivo só cada no vault.

### Corrigido
- `just erro`, `just atrito` e `just livros` perdiam as aspas dos argumentos (`{{args}}` separa as palavras); agora usam `[positional-arguments]` e `"$@"`. Outras receitas com `*args` e textos entre aspas (como `just professor escutei`) podem ter o mesmo problema.

## [2.32.0] - 2026-11-17

### Adicionado
- Biblioteca (ADR 0019): `data/biblioteca.json` com os livros do estudo e os assuntos do mapa em que cada um entra; `just livros para ETAPA | comprar | ler | lidos | marcar`; registro de leituras no vault (`07-estudo-e-carreira/leituras.md`), só com notas nas palavras do Alan; `docs/biblioteca.md` gerado e conferido no `just check`.
- `repos.json`: repositório `mapa-de-estudo`.

## [2.31.0] - 2026-11-17

### Alterado
- Trilha `base` do Professor reordenada por pré-requisito, na mesma ordem do MAPA-DE-ESTUDO do vault (etapas 0 a 8): computador e criptografia antes de Git e segredos, redes antes da web, como a IA funciona antes da 1ª chamada de IA, SSH antes do deploy em servidor.

## [2.30.0] - 2026-11-17

### Alterado
- Stack nova chega de verdade ao setup: as mudanças de 13/11 (ADR 0017, TypeScript + Python + SQL, AM Gestão como produto único, .NET como reserva) tinham ficado só no espelho da pasta 11 do vault. Agora estão aqui: currículo do Professor, camadas, ADRs, triagem, gerador de docs e `repos.json`.
- Plano de estudo único (ADR 0018): o `PLANO-PASSO-A-PASSO.md` do vault é a fonte; `docs/plano-eixo.md` vira resumo dele. Semana do Professor segue a rotina real (terça = base do Akita, sexta = matemática, domingo de folga), calibrada em ~20 h por semana.
- Marcos dos trimestres 1 e 2 no roteiro falam em AM Gestão no lugar de AM Rendara.

### Adicionado
- Trilha `base` no Professor: 24 módulos com os episódios de fundamentos do Akita (computador, Linux, back-end, redes, concorrência, memória, criptografia, hardware, devops, estruturas de dados, bancos, IA), 2 por módulo, um módulo por semana.

### Corrigido
- Teste da triagem ainda esperava ".NET 10" no pacote do arquiteto.

## [2.29.0] - 2026-11-12

### Adicionado
- AMtech OS 0.1 (`os/`, ADR 0016 em proposta): o dev-setup como sistema operacional, uma camada sobre o Ubuntu 24.04 ou mais novo, no mesmo modelo do Omarchy sobre o Arch. `os/instalar.sh` transforma um Ubuntu recém-instalado (nativo ou VM, nunca o WSL) no AMtech OS: pacotes por perfil (`dev`, `escola`, `empresa`, `seguranca`, `criador`, listas em `os/perfis`), driver NVIDIA com `--com-nvidia`, firewall e atualização de segurança diária, usuário no grupo docker, snapper e o primeiro snapshot quando a raiz é Btrfs, `/etc/amtech-release`, papel de parede e padrões do GNOME pelo dconf (só padrões, nada travado), mensagem no terminal e o preparador do dev-setup nos perfis dev e seguranca. Não mexe em disco nem em partição; `--simular` mostra tudo antes.
- Comando `amtech` (status, saude, atualizar com snapshot antes, snapshots, sobre). `just os-simular` e `just os-instalar`.
- `os/README.md`: teste no VirtualBox passo a passo, perfis, voltar atrás, cuidados no notebook (2º NVMe, Secure Boot, criptografia antes de snapshot, USBGuard desligado) e as próximas versões.
- Instalador não quebra quando o Docker oficial (docker-ce/containerd.io) já está instalado: mantém o que existe e deixa o docker.io de fora. Achado na instalação real do perfil dev num Ubuntu 24.04 de teste.
- Bloco `amtechos` no ecossistema, fase "AMtech OS: o setup como sistema operacional" no roteiro (VM, uma semana de uso, decidir o ADR, 2º NVMe, edição Community) e a oferta `amtechos` no portfólio (fila, derivada do `setuppro`).

### Alterado
- `scripts/wsl/bootstrap.sh` e `verificar.sh` reconhecem o Linux nativo: sem `/etc/wsl.conf` fora do WSL, e o aviso do Docker aponta para o `os/instalar.sh` em vez do Docker Desktop.
- ShellCheck do CI e do `just check` cobre `os/instalar.sh` e `os/amtech`.

## [2.28.2] - 2026-11-12

### Corrigido
- `just ligar` instala o `zstd` antes do Ollama, e o `bootstrap.sh` passa a trazer o `zstd` nos pacotes base. O instalador do Ollama agora exige `zstd` para extrair; sem ele, a etapa 3/7 falhava ("This version requires zstd for extraction") e os dois modelos não baixavam. Achado na instalação real do notebook.
- `just ligar` espera até 30 s o Ollama responder antes de baixar os modelos. Logo depois de instalar, o `ollama pull` falhava com "could not connect to ollama server" e era preciso rodar o `just ligar` outra vez.

## [2.28.1] - 2026-11-12

### Corrigido
- `scripts/wsl/padronizar-repo.sh` não aplica mais o modelo de repositório no próprio dev-setup. O `just instalar` (etapa 4, `--todos`) criava `docs/adr/0001-modelo.md`, `.claude/settings.json` e mais 4 arquivos soltos em `~/dev/dev-setup`; o ADR modelo colidia com o ADR 0001 e o `just check` falhava em `test_importar_adrs_e_recusas_reais` (23 != 24). Achado na instalação real do notebook.

## [2.28.0] - 2026-11-11

### Adicionado
- Celular ligado ao setup (`docs/operacao/celular.md`): `just ligar` (scripts/wsl/ligar-tudo.sh) confere o systemd e o linger, instala o que falta (Claude Code, Ollama com qwen2.5-coder:7b e qwen2.5:7b, aider), sobe o LiteLLM se houver Docker, grava e liga os serviços `amtech-fila`, `amtech-remoto` (Claude Code Remote Control em modo servidor, uma worktree por sessão) e `amtech-bot`, e chama `scripts/windows/manter-ligado.ps1` (tarefa no login, `vmIdleTimeout=-1`, sem dormir só na tomada; `-Desfazer` volta). `just ligado`, `just desligar`, `--simular`.
- Fila de pedidos (`tools/remoto/fila.py`, `just pedir`, `just fila`, `/pedir` e `/fila` no Telegram): motor de decisão primeiro, worktree separada por pedido, motores em ordem Claude Code → aider + cota grátis (LiteLLM ou Gemini direto) → aider + Ollama local; dado sensível só local; limite do Claude detectado põe o Claude em pausa por 5 h; commit no ramo, PR em rascunho e aviso no Telegram; nunca faz merge. Testes.
- LiteLLM: modelo `local-codigo` e reserva `gratis → gratis-cf → reserva → local`.

### Alterado
- Fase `f-remoto` do roteiro vira "Celular ligado ao setup": `re-servico` passa a ser `just ligar`; passos novos `re-remoto`, `re-gemini` e `re-teste`.

## [2.27.0] - 2026-11-11

### Adicionado
- Motor de decisão 0.1 (`tools/motor`, `data/motor/regras.json`, `just motor`): desce a escada de 5 degraus sem chamar IA (portão humano, pronto no setup, código, automação, linguagem), detecta dado sensível (CPF, CNPJ, e-mail, telefone, cartão, senha, aluno, contracheque) e manda só para IA local ou código, escolhe o modelo no degrau 4 (local, Claude Code com Fable só para planejar, Sonnet) e mostra o formulário pré-preenchido pelo tipo de tarefa. Catálogo = rotas de `data/recursos.json` + blocos do ecossistema. Registro no Núcleo (`motor.decisao`, `motor.custo`, `motor.resultado`) e `just motor-relatorio` com gasto por ferramenta e candidatas à regra de três. Testes no CI.

## [2.26.0] - 2026-11-11

### Adicionado
- Motor de decisão e custo mínimo de IA (`docs/ia/motor/`, ADR 0014 proposta): 7 arquivos de contexto com tudo o que foi planejado em 11/11/2026. Modelos Claude e Fable 5.2, chat x API e economia de tokens; os 7 erros recorrentes, as 10 regras e o formulário de pedido do perfil sênior, com o que o setup preenche e o que é do Alan, e o plano de 30 dias; a escada de 5 degraus, o que é determinístico e o roteador local com o papel de cada ferramenta; a regra de três (tarefa repetida vira cache, template ou script); as 6 peças anti-erro e as 7 lacunas de sênior com as ferramentas de cada uma; engenharia reversa, dissecação em 4 níveis, construir x usar, as 3 camadas e Hugging Face; e o que vai para a nuvem gastando pouco. Ligado no índice de IA e no CONTINUAR.md. ADR 0014 aceito: nada fica congelado; o motor entra agora.

### Alterado
- Nada fica pausado (ADR 0015, revê o item 5 do ADR 0011): 42, AM-OS, pentest, treino de IA, robótica, agro, construção, idiomas, segunda faculdade, certificações de investimentos e estudo de dados voltam a ativos, na ordem do roteiro e dentro do limite de 3 frentes "agora". AM Taskoro sai de "pausado" para a fila. Roteiro e portfólio regerados.

## [2.25.1] - 2026-11-10

### Adicionado
- Trilha de estudo do Akita (`just akita trilha`, `docs/akita/trilha-estudo.md`): a ordem de ESTUDAR, separada da fila (que é a ordem de extrair regras, com a era da IA primeiro). Primeiro os posts ligados a cada módulo do Professor, na ordem do currículo; depois os 147 episódios do Akitando com post no blog, em ordem de episódio, com ★ nos que já estão no currículo e [x] nos que já têm nota; e como usar os dois podcasts do Spotify. Gerada no `just docs` e conferida no `just check`; teste.

## [2.25.0] - 2026-11-09

### Adicionado
- Recrutador (`tools/recrutador`, `data/recrutador/formatos.json`, `docs/recrutador`, `just recrutador`): 9 formatos de entrevista simulada, nacionais e internacionais, liberados por trimestre do eixo (triagem de RH, técnica .NET, defesa de case, domínio de fintech, conversa em inglês, coding e system design no estilo big tech, seleção remota internacional, Leadership Principles). Monta o entrevistador para colar no Claude (modo de voz nas de inglês) ou abre no terminal, com a vaga real e as suas histórias do vault; registra a nota de 1 a 4 no Núcleo, mostra a evolução e escolhe o treino da semana pelo ponto fraco. Modelo das 8 histórias STAR; passos `rec-historias` e `rec-semanal` no roteiro; 45 min por semana no plano do eixo. Testes e CI.

## [2.24.9] - 2026-11-08

### Corrigido
- `--reorganizar` no Windows: lê a saída do keepassxc-cli como UTF-8. Antes o "·" dos títulos com usuário chegava estragado e essas entradas não saíam do grupo Outros. Mais sites reconhecidos.

## [2.24.8] - 2026-11-08

### Corrigido
- `senhas_csv.py`: título com barra (usuário salvo como "Mozilla/5.0...") não quebra mais a gravação; mais sites reconhecidos (bancos por app, Governo de MG, vagas, compras); grupo novo 12 Carreira e vagas; palavra com "=" casa só o endereço exato (x.com não pega netflix.com).

### Adicionado
- `--reorganizar`: move do grupo 11 Outros para o grupo certo o que as regras já reconhecem, sem duplicar nada.

## [2.24.7] - 2026-11-08

### Corrigido
- `kp-organizar` acha o arquivo exportado pelo nome em português ("Senhas do Chrome.csv") ou em inglês, pegando o mais recente em Downloads.

## [2.24.6] - 2026-11-08

### Adicionado
- `senhas_csv.py --cofre`: grava as senhas exportadas direto no Cofre.kdbx pelo keepassxc-cli (senha mestra pedida uma vez; senhas pela entrada padrão, nunca na linha de comando; sem CSV intermediário), `--so-grupos` cria os 13 grupos numerados e `--bloqueio MIN` liga o bloqueio automático no keepassxc.ini. Testado com o keepassxc-cli 2.7.6; testes. O passo `kp-organizar` apaga o arquivo exportado no fim.

## [2.24.5] - 2026-11-08

### Mudado
- `senhas_csv.py` organiza o cofre em grupos numerados do seu jeito (00 Essenciais a 11 Outros, com AMtech, Instituto e Editora e Escola separados), marca TROCAR na nota das senhas repetidas ou curtas e roda no Windows (passo `kp-organizar` em PowerShell, antes do WSL).

## [2.24.4] - 2026-11-08

### Corrigido
- `backup-inicial` ignora o arquivo interno de trava do OneDrive (nome .GUID), que fica sempre em uso (erro 32) e marcava a pasta OneDrive como falha sem motivo.

## [2.24.3] - 2026-11-08

### Corrigido
- `backup-inicial` grava o detalhe de cada pasta em C:\Users\SEU_USUARIO\backup-inicial.log (fora das pastas copiadas), para saber por que uma pasta falhou (antes o erro sumia).

## [2.24.2] - 2026-11-08

### Corrigido
- `backup-inicial` confere antes se cabe no disco (e para com uma mensagem clara em vez de 400 linhas de "Espaço insuficiente"), inclui a pasta do OneDrive e mostra quantas pastas falharam.

## [2.24.1] - 2026-11-08

### Corrigido
- Passos `diag-pasta`, `clonar` e `repo-criar` sem caminho de exemplo: o dev-setup vem do GitHub por git clone (o ZIP do GitHub se chama dev-setup-main e quebrava o comando antigo), o Ubuntu copia do Windows sem SEU_USUARIO e o repositório que já existe no GitHub não é recriado.

## [2.24.0] - 2026-11-08

### Adicionado
- Trilha rápida (`data/implantacao-rapida.json`, `just rapido`, `docs/implantacao/trilha-rapida.md`): 50 passos do roteiro em 7 sessões de 2 a 3 horas, do Windows ao primeiro cliente. Cada sessão separa o que roda sozinho, o que fazer em paralelo enquanto o script roda e o que vem depois; o resto do roteiro espera. O .md serve para as sessões 1 e 2, antes do WSL existir. Conferida no `just check` e no CI; testes.

### Corrigido
- `just agora` dizia "Ubuntu do WSL" também para comandos de PowerShell. Agora diz o terminal certo (PowerShell do Windows, Ubuntu do WSL ou navegador), pela mesma regra do roteiro.

## [2.23.0] - 2026-11-07

### Adicionado
- Sites das três empresas, gerados do mesmo modelo Astro (`infra/templates/site-marca`, `tools/sites/novo_site.py`, `just site <marca>`): Grupo AMtech Digital (pacotes Essencial, Negócio e Vendas), Instituto AMS Silva (mini-curso de Lógica, lista de espera, compra só por maiores de 18 ou responsável) e Editora AMS Silva (Lógica e Máquina). Início, ofertas, como funciona, sobre, dúvidas, contato, privacidade e termos da LGPD, claro e escuro, celular, sitemap. `--checar` lista o que só você preenche (domínio, contato, e-mail da LGPD, preços, link de venda, Umami). Testes.
- Roteiro por empresa: passos marcados com instituto e editora (`just agora instituto`, `just agora editora`); decisões novas: marca Instituto AMS Silva no INPI (classe 41) e preço do mini-curso; passo do site da Editora; os passos de site da AMtech e da página do Instituto passam a usar o gerador.
- docs/empresas/README.md: o que está pronto, o que só você faz e o que ainda não é automático.

## [2.22.2] - 2026-11-06

### Mudado
- Datas do roteiro alinhadas ao plano do eixo (ADR 0011 e 0013) em vez dos Passos do Sumário antigo: base dos sistemas e deploy no trimestre 2 com o AM Rendara, vagas no trimestre 4, dados, treino de IA e IA nos sistemas pausados até o fim do ano 1. A modelagem de ameaças e a comparação de arquitetura passam a ser no AM Rendara, o primeiro sistema.

## [2.22.1] - 2026-11-06

### Corrigido
- O espelho apagou da pasta 11 do vault 8 arquivos que só existiam lá (o gerador do Plano Mestre e as páginas de fluxogramas, lucro por venda e plano mestre). Eles foram recuperados no vault, em 10-ferramentas-pessoais. Agora o espelho só remove o que ele mesmo copiou (lista em .espelho-manifesto); arquivo seu na pasta 11 fica e gera um aviso.

## [2.22.0] - 2026-11-06

### Adicionado
- Um vault só (ADR 0013): `vault.sh` clona o seu Portfolio-AMS-Obsidian-Vault em ~/dev/notas (ou só completa as pastas); `tools/vault/espelho.py` (`just vault-espelho`, também no `just docs` e na manutenção de domingo) copia o dev-setup para a pasta 11 do vault, removendo o que saiu. Testes.
- Professor e Escola Akita gravam nas pastas do seu vault: 07-estudo-e-carreira/professor, 07-estudo-e-carreira/akita e 09-material-producao-simultanea/fichas-duplas.
- Plano mestre: o plano do eixo com o Professor; o Sumário Único, o Cartão e o Plano Mestre do vault apontam para eles.

## [2.21.1] - 2026-11-06

### Corrigido
- O Akita tem podcast próprio no Spotify, sim: The M.Akita Chronicles (semanal) e Akitando (áudio dos vídeos). O ADR 0010 e o método do Professor diziam que não; agora os dois entram como escuta com nota (just professor escutei).

## [2.21.0] - 2026-11-06

### Adicionado
- Akita no Professor: cada módulo indica até 2 posts do Akita escolhidos a dedo (Akitando sobre Git, backup e BTRFS, containers, banco de dados, criptografia, 12 fatores, ai-jail, deploy) para ler antes da aula.
- Regra do Akita aprovada, aplicada ou "já segue" vira conhecimento no núcleo, e a triagem, o arquiteto e as aulas passam a vê-la.
- `just professor escutei "título" "3 ideias" --acao "..."`: nota de escuta para podcasts e vídeos (a ação vira tarefa).
- O contexto da aula não leva texto de terceiros guardado para consulta (`nucleo.contexto(..., excluir=("referencia",))`).

### Corrigido
- Leitura das tags dos posts do Akita: as tags sem recuo eram ignoradas, e só 14 posts eram marcados como opinião (agora 189). Índice refeito.

## [2.20.0] - 2026-11-06

### Adicionado
- Alura e livros no Professor: cada módulo diz o que assistir (cursos da Alura do catálogo público: C# e .NET, Git, Docker, PostgreSQL, testes) e o que ler (Matemática Básica do VHSlins) antes da aula; a aula não resume o curso nem o livro e acrescenta o setup, a prática, os exercícios e a prova.
- Trilhas de matemática (4 módulos: linguagem matemática, conjuntos, porcentagem e juros, potências e logaritmos) e física (grandezas e unidades, eletricidade básica), com o PDF público do VHSlins "Fundamentos Matemáticos para Físicos" como ponte.
- Semana fixa no `just professor hoje`: finanças às segundas, quartas e sextas, matemática às terças e quintas, física no sábado, domingo de folga.
- Toda aula termina com "Como você ensinaria isso": roteiro de quadro de 50 min e atividade, para você dar a mesma aula.
- Roteiro: confirmar os cursos da Alura, o sumário de Matemática Básica e o livro de física; as 10 melhorias do Professor ficam para depois de 4 semanas de uso.

## [2.19.0] - 2026-11-06

### Adicionado
- docs/professor/metodo.md: o método do Professor, juntando a ciência cognitiva e as metodologias das conversas anteriores (Protocolo de fim de bloco, a mesma ideia de 4 jeitos, ficha dupla e registro de entrevista, exercícios N1 a N4 com gabarito comentado, quadros das apostilas, 20/80, profundidade e velocidade calibradas, uma porta só).
- A aula gerada segue o método novo; `just professor fechar ID MINUTOS` roda o protocolo e cria a ficha dupla e o registro de entrevista; a correção guarda os pontos fracos e o `hoje` mostra onde fazer a prática deliberada; módulos com profundidade ("usar" ou "a fundo") e tempo estimado.
- Aula-modelo com exercícios N1 a N4 e gabarito; decisão nova no roteiro: carga de 2 h ou 4 h por dia.

## [2.18.0] - 2026-11-06

### Adicionado
- Professor do setup (ADR 0012, tools/professor, just professor): currículo em data/professor/curriculo.json (19 módulos do trimestre 1 em três trilhas: ofício, operar o setup e finanças), aula com método fixo (diagnóstico, 3 blocos de 25 min, exemplo resolvido e com lacunas, prática no setup, recuperação, cartões, fontes oficiais), prova discursiva corrigida com rubrica, domínio de 0 a 4 no núcleo, revisão espaçada (1, 3, 7, 21, 60, 120 dias), pré-requisitos, cartões para o Anki e mini-aula de qualquer bloco do ecossistema. Testes.
- Aula-modelo escrita à mão: docs/professor/exemplo-aula-s-backup.md.
- Fase "Professor do setup" no roteiro e bloco no ecossistema.

### Corrigido
- O resumo do setup e a regra AK-0005 diziam que o backup diário já ia para o Backblaze B2; o script grava só no disco externo e o B2 é o passo restic-nuvem.

## [2.17.0] - 2026-11-06

### Adicionado
- Eixo profundo escolhido (ADR 0011): software como ofício, finanças como domínio, o Grupo AMtech Digital como veículo. Plano de 12 meses em docs/plano-eixo.md (semana fixa, 4 trimestres com critério de pronto, pausas com gatilho) e fase "Eixo de 12 meses" no roteiro, com 5 decisões suas.
- Setup congelado em amplitude até a primeira venda e o primeiro sistema em produção.

## [2.16.0] - 2026-11-06

### Adicionado
- Escola Akita (ADR 0010, tools/akita, just akita): o blog do Fabio Akita (831 posts, 198 episódios do Akitando com transcrição) vem do repositório público por git, fica só na sua máquina e pesquisável no núcleo; cada post vira nota no Obsidian e regras com outras palavras e link da fonte; toda regra espera a sua decisão (aprovar, recusar, já segue, não se aplica) e a aprovada vira PR do Claude, sem merge. Motor à escolha: Claude ou Ollama.
- Piloto: 22 regras de 2 posts (agentes sem acesso a produção, sandbox, snapshots, backup, receitas idempotentes, migrations, deploy frequente com ambiente mínimo, expand-contract, auditoria de PR), cada uma comparada com o setup.
- Fase "Escola Akita" no roteiro (6 passos, 2 decisões suas), bloco novo no ecossistema, docs/akita/README.md gerado e conferido no CI, testes.

## [2.15.0] - 2026-11-06

### Adicionado
- Fase "AMtech Software: a primeira empresa" no roteiro (10 passos): formalizar (CPF ou SLU, com o contador), marca no INPI, 3 ofertas com preço, contrato, hospedagem por tipo de cliente, autonomia da empresa, site, funil ligado, primeiros 5 contatos e revisão mensal.
- tools/nucleo/agenda.py e as receitas just agora, decisoes, feito e progresso: o setup diz o que depende de você (passos manuais e decisões, na ordem, com o comando e onde rodar) e guarda o que já foi feito no núcleo (tabela passos_feitos). Filtro por empresa: just agora software. Com testes.
- Campo "decisao" (20 passos marcados como decisão sua) e "empresas" (56 passos da AMtech Software) no roteiro.

## [2.14.0] - 2026-11-06

### Adicionado
- Painel do Núcleo (docs/cockpit.html, gerado por tools/cockpit/gerar.py): a constelação do setup inteiro (cada bloco uma estrela, cada camada uma órbita, as conexões acendem ao tocar), busca, o que já roda sozinho, as 9 fases do núcleo, principal e reserva (ADR 0008), autonomia, o roteiro fase por fase e o que falta. Tudo lido dos dados e dos ADRs, com --check no CI e testes.
- docs/nucleo/README.md: tabela "Hoje: o que já roda sozinho".

### Alterado
- Artefatos republicados com a versão 2.13: Implantação, Mapa, Portfólio e Ecossistema.

## [2.13.0] - 2026-11-06

### Adicionado
- Núcleo AMtech (ADR 0009 e docs/nucleo/README.md): o plano para o setup conectado e autônomo, com níveis de autonomia por área, o pipeline do garimpo e as 9 fases. Fase nova no roteiro com 12 passos.
- Fase 0 pronta: scripts/wsl/instalar-tudo.sh (just instalar) monta tudo de uma vez; backup.sh diário sem pergunta (22h30, aviso no Telegram se falhar); a manutenção de domingo passa a aplicar o que não pede sudo (mise, uv, chezmoi, Claude Code, imagens, padronização dos repositórios).
- Fase 1 começada: tools/nucleo (eventos, conhecimento com busca sem acento, tarefas e auditoria), esquema SQLite e PostgreSQL com pgvector, importação das ADRs e recusas, just lembrar, buscar e tarefas. A triagem e o arquiteto consultam e gravam no núcleo sozinhos. Com testes, no CI.

## [2.12.0] - 2026-11-06

### Adicionado
- Todas as ferramentas do contexto mestre no setup, com função, passo e data: 52 blocos novos, fases Soberania (serviços próprios na VM) e Sprint de 14 dias (recesso de jan/2027), e passos nas fases de finanças, investimentos, sites, crescimento, CNPJ, negócios, estudo, segurança e Linux nativo.
- ADR 0007 (poliglota por função: nenhuma linguagem proibida) e ADR 0008 (principal e reserva de cada função, com as trocas).
- scripts/wsl/extras.sh: chezmoi, as CLIs do mise (zellij, yazi, d2, vegeta, age, sops, bore, gum, soft-serve, goreleaser, cargo-dist, probe-rs, tree-sitter, stripe, litestream, pocketbase), uv tools (posting, harlequin, aider, llm, beancount, fava) e apt (podman, git-lfs, hledger, neovim).
- infra/dotfiles (fonte do chezmoi): mise, Zellij com layout, Starship, Ghostty, Neovim com lazy.nvim, snacks.nvim e tree-sitter, yazi, Aider com Ollama; integração do chezmoi com o KeePassXC.
- infra/soberania: Forgejo, Soft Serve, Headscale, GlitchTip, BookStack, Actual, Ghostfolio, Firefly III e Akaunting por perfil, em 127.0.0.1; validado no CI.
- infra/pocketbase: PocketBase + Litestream (réplica no R2) para MVP; modelos go-cli (bubbletea, GoReleaser), rust-cli (cargo-dist) e sala-limpa (gocryptfs).
- justfile: menu (gum), diagrama (D2), servico, lab-abrir e lab-fechar. Repo-padrão com .aiderignore. ferramentas-re.sh com radare2 e gocryptfs.

### Alterado
- Node passa do fnm para o mise (bootstrap, verificar, nuvem e manutenção), com o fnm de reserva.
- Stack no README e na triagem: Aura em .NET 10 + Next.js e a melhor ferramenta para cada trabalho fora dele.
- Decisões (fora do setup): saem os 22 itens que agora estão no setup; Bun, Hono, Tauri e gRPC deixam de ser proibidos.

## [2.11.1] - 2026-11-06

### Adicionado
- Delta dos 5 módulos complementares em docs/empresa-solo.md: o que já estava, o que entra e o que fica de fora.
- Padrão sala limpa no lab de engenharia reversa (alvos → specs → src em C# ou TypeScript).
- O pacote do arquiteto (just arquiteto) traz um link do grep.app com as palavras do pedido.

### Alterado
- Decisões: Soft Serve, monorepo único, EC2/Azure VM pagas agora, Astro e Plausible, Plunk e React Email, Akaunting e HeyForm ficam de fora, com motivo.

## [2.11.0] - 2026-11-06

### Adicionado
- Contexto mestre da empresa solo integrado ao setup (docs/empresa-solo.md): as 88 ferramentas uma por uma (já no setup, entra ou fora), as correções ao documento e o cronograma de 14 dias reescrito nas ofertas que já existiam.
- justfile na raiz: porta única de comandos (just check, triagem, arquiteto, arquiteto-claude, docs, ci-local, contexto-ia, medir, conversa, verificar).
- tools/triagem/triagem.py: decide montar, colar ou construir a partir dos dados do setup, avisa o que já foi recusado, grava o rascunho do ADR e monta o pacote de contexto do arquiteto (~400 tokens). Com testes, no CI.
- ADR 0005 (deploy em VM pelo Kamal; Coolify e Dokploy fora) e ADR 0006 (contrato no OpenAPI, Zod, Biome e Vitest só no front). Modelo de deploy em infra/templates/kamal, com segredos pelo keepassxc-cli.
- Repo-padrão: .claude/settings.json com permissions.deny (segredos, node_modules, bin/obj, logs, lockfiles, ~/.ssh).
- Bootstrap: just, zoxide, eza, fd, btop, hyperfine, tio, tcpdump, lazygit, lazydocker e Starship.
- Fase Empresa solo (9 passos) e passos front-contratos, kamal-vm e klaro-lgpd. Blocos: just, terminal moderno, triagem, Repomix, act, Kamal, Zod/Biome/Vitest, Klaro!, bancada (KiCad, PulseView, tio) e analisador lógico.

### Alterado
- Decisões (fora do setup): 17 itens novos com motivo, entre eles Coolify e Dokploy, segunda stack (PocketBase, SvelteKit, Go), mise, Podman, sops/age, Forgejo agora, ferramentas de finanças que repetem o financeiro.py, o cronograma de 14 dias e SLU/Fator R agora.
- docs/ia/tokens.md: seção "Contexto enxuto: o que o agente lê".

## [2.10.0] - 2026-11-02

### Adicionado
- Tag automática a cada push: hook scripts/git-hooks/pre-push cria e envia a tag da versão mais nova do CHANGELOG sozinho (ligar com git config core.hooksPath scripts/git-hooks). O hook também entra no repo-padrão, para todo repositório novo nascer com isso.
- tools/git/taguear.py ganhou --ultima (só a versão nova, sem precisar do histórico completo) e envio de tag com guarda contra recursão. Passo el-hook-tags na fase Padrão de elite.

## [2.9.0] - 2026-11-02

### Adicionado
- tools/git/taguear.py: cria as tags de versão a partir do CHANGELOG, achando o commit de cada versão, de uma vez (com --criar --push); avisa se o histórico estiver incompleto. Com testes.
- docs/boas-praticas.md: git e versões (Conventional Commits, SemVer, tags, main protegida), segredos e segurança, qualidade, documentação, backup e licenças — para todo repositório.
- Passo el-tags na fase Padrão de elite (taguear todas as versões).

## [2.8.0] - 2026-11-02

### Adicionado
- Plano de financiamento do setup (docs/operacao/08-financiar-o-setup.md): a renda de TI (mini-curso, sites, avaliação de IA) começa sem nenhuma compra; cada marco de renda libera uma compra pela cascata; o hardware caro (servidor da casa, SO-101, Reachy, GPU) é desejo e entra por último, cada peça ligada à renda que a paga.

## [2.7.1] - 2026-11-02

### Alterado
- docs/ia/tokens.md: a regra "peça o gerador, não o resultado" aplicada a tudo (aula, site, questões, orçamento, documentos, dados), seção "preciso dar todas as informações?" (não: a IA assume padrões e você corrige) e a economia por voz, escrito ou arquivo.
- Regras da IA: a IA assume padrões sensatos, marca o que assumiu e reúsa preferências e regras do repositório em vez de perguntar de novo.

## [2.7.0] - 2026-11-02

### Adicionado
- Laboratório de alvo isolado (infra/lab-alvo + scripts/wsl/lab-alvo.sh e scripts/windows/lab-alvo.ps1): o software estudado roda numa rede sem internet, com atacante, prova do isolamento e foto para desfazer o ataque; ciclo engenharia reversa → pentest → relatório em docs/seguranca. Bloco, fluxo e 3 passos novos.
- Orçamento do setup (tools/custos/orcamento.py): soma só desenvolvimento e protótipos (item de venda fica de fora), por etapa e por tipo, único vs. recorrente, com faixa min–máx; modelo em orcamento.example.toml. Com testes.
- Economia de tokens (docs/ia/tokens.md e tools/ia/tokens.py): a regra "peça o script, não o resultado", o roteador de IA por tarefa e a estimativa de tokens; exemplo da planta baixa. Regra adicionada às regras da IA.

## [2.6.0] - 2026-11-02

### Adicionado
- Construção civil, arquitetura e engenharia civil pela TI (docs/construcao): BIM aberto (Bonsai 0.8.5 com IfcOpenShell e ifcopenshell-mcp, FreeCAD 1.1), Autodesk educacional para professor (só estudo e ensino), QGIS, análise e energia (FreeCAD FEM, PyNite, EnergyPlus), Speckle, SINAPI; trilha de conceitos em 8 blocos, normas que importam (sem PDF pirata) e o que pode alimentar a IA.
- infra/templates/regras-ia/construcao.md: regras para a IA em engenharia (quem assina, memória de cálculo, norma com número e ano, SINAPI com mês e UF, LGPD, formatos abertos).
- tools/construcao/ifc_resumo.py: resumo de qualquer IFC (esquema, pavimentos, elementos e quantidades), sem dependências, com 7 testes.
- 9 blocos, fluxo "do modelo BIM à estimativa da obra", fase 53 (13 passos) e as ofertas Automação BIM para escritórios e AM Obra.

### Corrigido
- Pacote de contexto (contexto.py): as regras da seção "Nunca" saíam como se fossem permitidas; agora saem com "NUNCA:" na frente, com teste.
- Regras da IA ganharam as travas de segurança (escopo.py) e da casa (política do Jarvis).
- ESTADO.md de 02/11 compactado em 5 linhas, como manda a regra.
- Artefatos de Acompanhamento, Portfólio, Mapa e Ecossistema republicados com os dados atuais (o progresso marcado continua salvo).

## [2.5.1] - 2026-11-02

### Alterado
- Catálogo do Hugging Face com foco em TI (primeiro), casa inteligente e agropecuária; TI ganhou o Qwen2.5-Coder 1.5B para autocompletar offline.
- Agropecuária no lugar do modelo de doença de folha: pecuária (contagem de gado por câmera, bebedouro, cocho e balança), lavoura e horta (irrigação por umidade e previsão de chuva, LoRa, datasets de erva daninha) e o negócio AMtech Campo.

### Adicionado
- Bloco Kit de campo; oferta Automação e monitoramento para sítios e produtores (AMtech Campo, 2027); fase 52 com 16 passos.

### Removido
- Passo hf-agro (modelo de doença de folha para o projeto da escola).

## [2.5.0] - 2026-11-02

### Adicionado
- Catálogo do Hugging Face (docs/ia/hugging-face.md): voz (Whisper large-v3-turbo e ajustes para português, Kokoro, Piper, openWakeWord), câmeras (Qwen3-VL 2B local, SmolVLM2, detectores do Frigate), robótica (LeRobot, SmolVLA, ACT), documentos (Docling e Granite-Docling), RAG (bge-m3), modelos em português (Tucano2), filtro de injeção (Prompt Guard 2) e agentes (smolagents, Spaces com MCP), cada um com onde roda na GTX 1650 e o cuidado de licença.
- Compras em ordem do que destravam: servidor da casa, par SO-101, Reachy Mini, LeKiwi, câmeras e, só depois do portão, GPU de 12 GB.
- tools/ia/cabe.py --hf DONO/MODELO: lê o número de parâmetros na API do Hugging Face e avisa quando o treino pede bfloat16.
- Blocos SO-101, Reachy Mini, LeRobot e Docling; fase 52 (Hugging Face e IA física, 12 passos), do token de leitura ao modelo de doença de folha do projeto agro.

## [2.4.0] - 2026-11-02

### Adicionado
- Jarvis por comando de voz (docs/jarvis): voz local, casa (energia, água, câmeras, portas, janelas, eletrodomésticos), robótica e PC, com a pesquisa do que existe (Home Assistant Assist e Wyoming, MCP do Home Assistant, Claude Code /voice, Frigate, AI-on-the-edge-device, ESPHome, ROS 2 com mqtt_client, Pipecat).
- tools/jarvis/politica.py: níveis livre, voz, celular e proibido por ação, com mínimos fixos no código (destrancar, abrir janela, porta e portão, desligar geladeira, desarmar alarme, desligar câmera), limite de 25 entidades expostas e geração das automações que religam a geladeira; modelo em politica.example.toml.
- tools/jarvis/falar.py: hook Stop do Claude Code que fala a última resposta pelo Piper local, sem nunca travar o agente.
- infra/jarvis: Whisper na GPU, Piper pt_BR, openWakeWord ("hey jarvis") e Mosquitto; perfis zigbee (Zigbee2MQTT) e cameras (Frigate).
- ADR 0004: a casa roda num servidor próprio com Home Assistant OS; o notebook empresta a GPU para a voz.
- 14 blocos, 23 conexões e o fluxo "um comando de voz até a tomada"; fase 51 refeita com 13 passos, da voz no PC à primeira contribuição open source.

### Alterado
- Fechadura entra no Jarvis: trancar livre, destrancar só com o toque no celular (antes ficava totalmente fora).

## [2.3.0] - 2026-11-02

### Adicionado
- Frente de segurança (docs/seguranca): engenharia reversa com IA (Ghidra, GhidraMCP, ILSpy, trilha de exercícios e a aula "do C ao assembly e de volta"), AppSec nos sistemas AM (camadas do STRIDE ao ZAP, o erro de autorização que nenhum scanner acha, repositórios de referência para comparar arquitetura), empresa de pentest (serviço completo do termo assinado ao reteste, red team no horizonte, construir ou usar pronto, lei e contrato) e o Jarvis (orquestrador com lista branca, voz local e aprovação).
- tools/seguranca: guarda de escopo (escopo.py: bloqueia teste sem termo assinado, fora da janela ou fora dos alvos, e registra cada comando), calculadora CVSS 3.1 pela especificação do FIRST (cvss.py) e gerador de relatório de pentest que recusa achado fora do escopo (relatorio.py), com 20 testes.
- Modelos em infra/templates/seguranca: termo de autorização, escopo, achados, modelagem de ameaças com checklist ASVS, ZAP passivo no CI e o crackme da aula em C e C#.
- Laboratório de ataque local (infra/lab-seguranca: Juice Shop e WebGoat em 127.0.0.1) e scripts/wsl/ferramentas-re.sh.
- 15 blocos, 28 conexões e 2 fluxos (pentest e engenharia reversa); fases 50 (engenharia reversa, AppSec e pentest, 16 passos) e 51 (Jarvis, 5 passos).
- Ofertas novas: laudo de segurança dos sites que você mantém, curso de segurança e engenharia reversa para devs e pentest completo (AMtech Segurança); bug bounty ganhou passo próprio.
- Certificações de segurança: eJPT → BSCP → OSCP → OSWE e OSEP.

## [2.2.2] - 2026-11-01

### Corrigido
- Esteira de sites: o workflow qualidade agora roda o Lighthouse (desempenho 80+, acessibilidade e SEO 90+), como a documentação já prometia; relatório guardado nos artefatos da execução.

## [2.2.1] - 2026-11-01

### Corrigido
- Passos repetidos do GitHub Education (ct-copilot, como estudante, e github-education) unificados em ag-ghed, como professor.
- Passo ia-rotas aponta para a tabela de rotas de docs/recursos.md.
- CONTINUAR.md atualizado com a versão 2.x: números, guias novos, decisões (roteador, esteira, investimentos, certificações), ferramentas, tabela das 50 fases e pendências novas.

## [2.2.0] - 2026-11-01

### Alterado
- Investimentos nas quatro classes do ARCA, com todas as metodologias ao mesmo tempo: Ações (9: Barsi, Bazin, Graham, Buffett, Sena, Fórmula Mágica, Piotroski, Lynch, Gordon), FIIs (7: desconto P/VP, Bazin, Barsi, prêmio sobre a NTN-B, qualidade, crédito de FII de papel, Sena), renda fixa (4: liquidez com garantia, IPCA+, escada, segurança do emissor) e Internacional (7: Bogle, aristocratas, Buffett, Graham e Bazin lá fora, REITs, Sena).
- Cada ativo recebe o resultado de cada metodologia que se aplica e um consenso (forte, médio, fraco); metodologia que não se aplica ao tipo de ativo não conta.
- Aporte em dois níveis (ARCA por classe → metodologia dentro da classe), com mínimo por compra para não virar migalha, limites por ativo e setor, aviso de FGC acima de R$ 250 mil por instituição e escada com menos de 3 degraus.
- Renda fixa compara título isento com tributado pela tabela regressiva; regras de imposto em vigor (MP 1303 caducou em 08/10/2025; Lei 14.754 no exterior; Lei 15.270 nos dividendos altos) documentadas.
- Comparação por classe contra o índice e alocações gerais para simular (Graham defensivo, Portfólio permanente, Bogle).

## [2.1.0] - 2026-11-01

### Adicionado
- Investimentos (data/investimentos.json → docs/investimentos.md, tools/investimentos): as suas metodologias (ARCA, Barsi, Bazin, Graham, Buffett, Sena) e as novas para testar (Fórmula Mágica, Piotroski, Peter Lynch, Gordon, índice de referência). O script avalia quem passa em cada metodologia (com preço-teto de Bazin e valor de Graham), divide o aporte pelo ARCA dentro de ações com limites por empresa e setor, respeita o portão (cartão zerado e reserva completa) e compara cada carteira com o índice. Dados em ~/financas, fora do GitHub; modelos com tickers inventados.
- Certificações (data/certificacoes.json → docs/certificacoes.md, tools/carreira): mercado financeiro (CNPI → registro de consultor na CVM → CGE/CGA → CFP → CFA; CPA e C-PRO só para banco), nuvem e IA, e segurança, com o que cada uma habilita, requisito, custo e fonte.
- Fase f-investimentos com 9 passos (inv-iniciar a inv-cnpi).

### Alterado
- AZ-204 trocado pelo AI-200 em toda a documentação (o AZ-204 deixou de ser agendável em 31/07/2026).
- Passo est-certificacoes com a ordem nova; CPA-10, CPA-20 e CEA substituídas por CPA, C-PRO R e C-PRO I (ANBIMA, jan/2026).

## [2.0.0] - 2026-11-01

### Alterado (mudança de modelo)
- O setup deixa de depender de um agente só: toda tarefa tem ferramenta primária, reserva e portão humano (docs/recursos.md). Nenhuma tarefa depende dos créditos de uma ferramenta.
- Custos: Copilot pelo GitHub Education como professor (Pro com agente na nuvem), não como estudante; agentes de código do Google cortados (Gemini CLI saiu do ar para contas pessoais em 18/06/2026).

### Adicionado
- Auditoria de recursos das ferramentas com conta (data/recursos.json → docs/recursos.md, tools/recursos): Copilot, Claude (rotinas), Codex, Google, Hostinger (MCP, deploy por push, créditos de IA), OpenClaw, Cloudflare (Workers AI), Lovable, v0, Mercado Pago (MCP), Hotmart e Canva, com fonte e decisão por recurso.
- Esteira de sites (infra/templates/esteira-site): ficha como issue, agente abre o PR, CI de HTML, links e acessibilidade, revisão pela rotina do Claude, prévia, aprovação e deploy na Hostinger.
- Blocos OpenClaw (isolado, futuro) e Esteira de sites; fase f-agentes com 9 passos (ag-ghed, ag-hostinger-mcp, ag-esteira, ag-deploy, ag-rotina-pr, ag-cf-mcp, ag-gateway-cf, ag-canva-edu, ag-openclaw).
- Modelo "gratis-cf" (Workers AI) no gateway.

## [1.31.0] - 2026-11-01

### Adicionado
- Passos que faltavam: revisão de fim de ano das turmas (fa-revisao-ano), apostilas de robótica a partir da Aula 41 (fa-robotica), publicação dos posts do setup (ct-posts-setup), editais de professor EBTT e efetivo de MG (est-ebtt) e Licenciatura na Rotina (est-licenciatura).
- CONTINUAR.md reescrito: contexto completo (regras, onde está tudo, o que já foi feito, decisões, ferramentas com comandos, todas as fases, pendências e como pedir ajuda).

## [1.30.0] - 2026-11-01

### Adicionado
- Verificador de documentos (tools/documentos/verificar.py): perfil ABNT (A4, margens, fonte, espaçamento, recuo, numeração, sumário, referências) com correção automática da formatação, e perfil escola (campos vazios, dados de aluno, máximo de objetivos).
- Rendas "Verificador e formatador ABNT automático" (próxima, 7ª) e "Conferência automática de documentos para escolas" (fila), com softwares e passos fa-conferir e fa-abnt.

### Removido
- Dependência dos congelados (harumakis) na máquina de venda: o plano de congelados saiu, por decisão do Alan.

## [1.29.0] - 2026-11-01

### Adicionado
- CONTINUAR.md: contexto completo para começar qualquer conversa nova (regras, onde está tudo, decisões, pendências, como pedir ajuda); `tools/sessao/contexto.py --inicio` junta o CONTINUAR.md com o estado atual. Link no README.

## [1.28.0] - 2026-11-01

### Adicionado
- Dados e crescimento: fase com Metabase (infra/dados), PostHog (funil e gravações), GrowthBook (testes A/B), análises de cliente (RFM, LTV, churn, previsão), Chatwoot (atendimento numa caixa só), Twenty (CRM aberto), Documenso (assinatura), Invoice Ninja (orçamentos e cobrança) e Penpot (design). 9 blocos novos.
- Outras ferramentas de IA por categoria em docs/custos.md: o que acrescentam, como geram renda, decisão e quando entram.

## [1.27.0] - 2026-11-01

### Adicionado
- Conversas curtas: pacote de contexto por passo ou resumo (tools/sessao/contexto.py, poucas centenas de tokens), ESTADO.md como memória de 5 linhas por sessão e o protocolo em docs/operacao/sessoes-curtas.md.
- Ferramentas do Akita: ai-memory 2.0 (passo de atualização), ai-usagebar (limite das IAs no terminal) e Strata (MoE de 125B em casa, quando houver GPU de 12 GB+).
- Avaliação das outras IAs em docs/custos.md: DeepSeek (usar barato, nada sensível), Perplexity e OpenRouter (grátis), Z.AI GLM (testar como reserva de código), Codex (só se vier no plano), Grok (cortar). Rotas e gateway com os modelos "barato" e "reserva".

## [1.26.0] - 2026-11-01

### Adicionado
- Lucro e prejuízo por ferramenta e por renda (tools/roi/roi.py): atribuição proporcional ao custo, retorno por hora contra a hora mínima, alerta de prejuízo há 2 meses; dados em ~/financas/roi.toml.
- Vigia semanal no GitHub Actions (.github/workflows/vigia.yml): sites dos clientes de data/vigia.json e segredos no histórico, sem depender do notebook ligado.
- Operação 24 horas (docs/operacao/24-horas.md) e fase no roteiro: VM grátis da Oracle (limite reduzido em jun/2026), migração de n8n, bot, Kuma e gateway, prospector com aprovação, evals mensais e no máximo 2 tarefas agendadas do Claude. 4 blocos novos.

## [1.25.0] - 2026-11-01

### Alterado
- Custos: ChatGPT passa de "cortar" para "testar grátis" (ChatGPT Go pelo Nubank) e Gemini de "cortar" para "trocar" (Google AI Plus no lugar do Google One). Claude Max entra como "adiar".

### Adicionado
- Rotas por tarefa (qual IA para cada trabalho) e práticas para o limite do Claude durar, em docs/custos.md.
- Regras únicas para todas as IAs (infra/templates/regras-ia + scripts/wsl/regras-ia.sh → CLAUDE.md, AGENTS.md, GEMINI.md).
- Modelo "gratis" (cota grátis do Gemini) no gateway LiteLLM; passos ia-segunda, ia-rotas, ia-regras e ia-gemini-api.

## [1.24.0] - 2026-11-01

### Adicionado
- Auditoria de custos (data/custos.json → docs/custos.md): regra de construir, pegar aberto ou pagar; 45 itens com decisão (cortar, trocar, adiar, limitar, manter grátis, manter) e alternativa; modelos abertos por tarefa com licença. Passos para aplicar os cortes, pedir o GitHub Education e revisar a cada 3 meses.

### Corrigido
- Blocos repetidos criados na versão anterior: Syncthing (já existia) e gitleaks/Trivy (já existiam como "gitleaks · Trivy"). Passos e conexões apontam para os blocos originais.

## [1.23.0] - 2026-11-01

### Adicionado
- Padrão de elite: repositório padrão (pre-commit com gitleaks e Conventional Commits, CI com gitleaks, Trivy, Semgrep e testes, Definition of Done, ADRs) aplicado por scripts/wsl/padronizar-repo.sh sem sobrescrever nada; segredos direto do KeePassXC (scripts/wsl/segredos.sh); teste mensal de restauração do backup (scripts/wsl/teste-restauracao.sh).
- IA com qualidade medida: gateway LiteLLM (infra/ia) com nomes estáveis (local, rapido, forte, gpu-alugada), fallback e teto de gasto; evals com promptfoo; passos do agente revisor de qualidade, do MCP próprio e dos agentes do n8n pelo gateway.
- Modelos grandes sem computador maior: docs/ia/README.md (quantização, MoE, cluster na rede, QLoRA, GPU por hora com vLLM, destilação, API) e a calculadora tools/ia/cabe.py.
- Rede própria: docs/rede/README.md, Tailscale agora, Syncthing, AdGuard Home (infra/rede), laboratório de redes e WireGuard à mão.
- Quatro fases novas no roteiro e 18 blocos novos no ecossistema.

## [1.22.0] - 2026-11-01

### Adicionado
- Kit de sites com IA da Hostinger: 3 pacotes, ficha do cliente, 26 prompts por tipo de negócio, checklist de entrega, relatório mensal (tools/kitsites/gerar.py → docs/operacao/kit-sites.md), conferência automática do site com laudo (tools/kitsites/conferir.py) e modelo de contrato para revisão de advogado.
- Avaliador de templates (tools/avaliador/avaliar.py): útil, adaptar ou descartar, tecnologia, licença, módulos e tipos de negócio, sem rodar código de terceiros; recusa .zip com caminhos suspeitos.
- Radar de revenda (tools/radar/radar.py): lucro por hora contra a hora mínima, sinais de golpe, preço baixo demais e checklist por categoria; referências de preço em ~/.config/amtech/radar.toml, fora do repositório.
- Organizadores: Downloads por tipo, simulando antes e sem apagar (tools/organizar/downloads.py); exportação de senhas pronta para o KeePassXC, sem mostrar senhas (tools/organizar/senhas_csv.py).
- Bot do Telegram (tools/remoto/bot.py): só o seu chat, só comandos fixos (/status, /resumo, /radar), configuração com permissão 600.
- Financeiro local (tools/financeiro/financeiro.py): importa extratos Nubank ou CSV sem duplicar, resume o mês e aplica a cascata; modelos de regras, caixas e Política de Investimentos; dados em ~/financas.
- Fábrica de aulas: preenche modelos .docx da escola com campos {{assim}} (tools/fabrica/preencher.py) e monta o planejamento semanal com no máximo 3 objetivos (tools/fabrica/plano_semanal.py); recusa dados de aluno. Esqueleto do repositório privado "aulas" em infra/templates/repo-aulas.
- Rotinas: resumo da manhã, manutenção semanal (simula por padrão) e agendamento no cron (scripts/wsl/resumo-manha.sh, manutencao-semanal.sh, agendar.sh).
- Casa e vida: Home Assistant, Paperless-ngx e Grocy em infra/casa/compose.yaml.
- Roteiro: fases Kit de sites, Escola, Departamento financeiro, Rotina automatizada, Comandos remotos e Casa e vida; passos de KeePassXC (organizar a exportação, agente SSH, Auto-Type, segundo fator) e de estudo (esteira, Economia, certificações, idiomas, AM-OS). 10 blocos novos no ecossistema.

## [1.21.0] - 2026-11-01

### Adicionado
- Catálogo de softwares (data/softwares.json → docs/operacao/softwares.md): 62 softwares vendáveis (26 sites por tipo de negócio, 14 sistemas AM, 11 micro-SaaS, 5 de educação, 6 produtos) e 7 sites e ferramentas seus, montados com 20 módulos reaproveitáveis na ordem de construção. Cada software liga a uma oferta do portfólio; o CI recusa módulo ou oferta inexistente e módulo sem uso.

## [1.20.0] - 2026-11-01

### Adicionado
- Mapa de automações do arsenal: 20 automações compartilhadas (checkout, funil, esteira estudo → produto, Fábrica, publicação com aprovação, mídia, CRM, recorrência, manutenção de sites, atendimento, CI, estoque, radar, editais, conciliação, agenda, horas, cascata, painel, Telegram), cada oferta ligada às que usa e a ordem de construção pelo que cada uma destrava.
- Nível de cada oferta: o setup faz tudo menos criar e aprovar (85%+), faz a maior parte (50–84%) ou depende da sua hora.
- Fase "Automações do arsenal" no roteiro, com um passo por automação a construir. O CI recusa automação inexistente, passiva sem automação e automação a construir sem passo.

## [1.19.0] - 2026-11-01

### Adicionado
- Marca AMtech Economia (finanças e empreendedorismo) com 7 ofertas: plano de negócios e viabilidade, BPO financeiro, captação de crédito e editais, mentoria financeira sem recomendar ativos, modelos financeiros para empresas, calculadoras online e consultoria de investimentos (só com sócia certificada). O catálogo chega a 100 ofertas.

## [1.18.0] - 2026-11-01

### Adicionado
- Arsenal de rendas no portfólio: 93 ofertas (46 novas), cada uma com perfil (passiva, ativa que vale a pena, ativa), % automático, veredito (agora, próxima, manter, fila, 2027, decidir, descartar) e o motivo.
- Nota de facilidade (sinergia + demanda + (6 − esforço) + (6 − capital)) e ranking da mais fácil para a mais difícil.
- Regras validadas no CI: hora mínima de R$ 45, teto de 7 horas extras por semana, no máximo 3 rendas em "agora" e ordem única para as próximas.
- Marcas: AMtech Educação, Software, Digital, Campo (presencial por parceiros), Mídia e Patrimônio.
- Radar de revenda (bloco novo): lê alertas de busca salvos, compara com o preço de referência e só avisa o que passa da hora mínima; nunca compra nem fala com vendedor.
- Fase "Arsenal de rendas" no roteiro (nov/2026) e passos para a fila, os serviços de 2027, as rendas de capital alto e as de formação longa.

## [1.17.0] - 2026-10-31

### Adicionado
- Cada comando do roteiro e do acompanhamento diz onde rodar: no PowerShell do Windows (linha PS C:\>), no Ubuntu (linha alanmateus@...$) ou no navegador.

## [1.16.3] - 2026-10-30

### Corrigido
- "fnm: command not found" ao abrir o Ubuntu: a linha do fnm no .bashrc agora põe ~/.local/bin no PATH antes, e o bootstrap carrega o fnm antes de checar o Node (parava de reinstalar o Node a cada rodada).
- bootstrap.sh instala bind9-dnsutils (o pacote dnsutils não existe mais no Ubuntu 26.04).

## [1.16.2] - 2026-10-30

### Corrigido
- extensoes-vscode.ps1 parava na primeira extensão: o aviso do Node que o code.cmd escreve no stderr virava erro no Windows PowerShell 5.1. Agora chama o code pelo cmd.
- Passo da criptografia explica o caso "Proteção Desativada, nenhum protetor": disco criptografado esperando a chave.

## [1.16.1] - 2026-10-30

### Mudado
- O setup aceita o Ubuntu que já existe no WSL, 24.04 ou mais novo (o seu é o 26.04): passo, bootstrap, cofre do Obsidian e integração do Docker usam o nome da sua distro, e o repositório da HashiCorp cai para o do 24.04 quando o da sua versão ainda não existe.

## [1.16.0] - 2026-10-30

### Adicionado
- Comando de terminal em mais 96 passos (agora 131 de 253): extrair e pôr a pasta no lugar, contar os documentos, backup inicial com robocopy, Windows Update pelo PSWindowsUpdate, cofre criado com keepassxc-cli, cópia do cofre conferida, criptografia e chave de recuperação, Defender e Firewall, dotfiles, Dependabot e CodeQL pelo gh, projeto do GitHub, modelo do Ollama, teste de restauração, túnel da Cloudflare, teste de commit assinado, verificadores juntos, Kubernetes local, e `claude "Passo ..."` em todo passo feito pelo Claude.
- Campo **Fora do terminal**: os passos sem comando dizem por quê (site do serviço, celular, órgão público, hardware, conteúdo ou decisão sua). O CI falha se um passo ficar sem comando e sem motivo.

## [1.15.1] - 2026-10-24

### Corrigido
- Os comandos do Windows usavam `.\scripts\windows\...` e falhavam quando o PowerShell de Administrador abria em System32. Agora apontam para `$HOME\dev-setup\scripts\windows\...`, e o primeiro passo deixa a pasta em `C:\Users\SEU_USUARIO\dev-setup`. O passo de copiar para o WSL usa essa mesma pasta.

## [1.15.0] - 2026-10-24

### Adicionado
- Fase "Senhas: recuperar, trocar e guardar" logo depois de Preparar (12 passos): cofre do KeePassXC com senha mestra de 6 palavras, kit de emergência em papel, o e-mail principal primeiro, importação das senhas do Chrome, Edge e Google com o CSV apagado na hora, relatório de senhas fracas, repetidas e vazadas, troca das contas críticas com verificação em duas etapas, recuperação das esquecidas, cofre no celular, preenchimento no navegador, backup e revisão a cada 3 meses. O passo do KeePassXC sai da fase Windows e abre essa fase.

## [1.14.1] - 2026-10-23

### Corrigido
- O diagnóstico agora roda com `RODAR-DIAGNOSTICO.cmd` na raiz (botão direito > Executar como administrador): ele entra sozinho na própria pasta, confere que `scripts\windows\diagnostico.ps1` está ali e não percorre nenhuma outra pasta. As instruções anteriores rodavam `Unblock-File` a partir da pasta onde o PowerShell abria (System32 ou a pasta do usuário).
- O plano B do passo (comando para colar) só aceita o arquivo dentro de `scripts\windows` e não usa `Unblock-File`: com `-ExecutionPolicy Bypass` ele não é necessário.

## [1.14.0] - 2026-10-23

### Adicionado
- Etapa 0 "Diagnóstico: o que você já tem" antes de tudo: `scripts/windows/diagnostico.ps1` (somente leitura) lê hardware, segurança, programas, WSL, Docker, Ollama e extensões, compara com o setup e diz em que passo do roteiro cada pendência se resolve; mais a lista das contas que você já tem e a contagem dos documentos. Roda no CI.
- Fase "Primeira venda: o mini-curso no ar" (8 passos, da gravação à primeira venda com acesso, suporte, painel e carnê-leão) e fase "Mais ofertas, uma por vez" (20 ofertas na ordem da pontuação).
- Cada uma das 47 ofertas do portfólio ligada ao passo em que entra à venda; o portfólio mostra "Quando entra"; o CI falha se uma oferta ficar sem passo.
- Passo que põe o banco de métricas e os fluxos do n8n no backup diário (eles ficavam em volumes do Docker, fora do restic).
- Bloco Diagnóstico do notebook e o fluxo "Do notebook à primeira venda".

## [1.13.0] - 2026-10-23

### Mudado
- Todo o planejamento entra no passo a passo: os 87 blocos que estavam como "para depois", "peça a construir" ou "não se instala" ganharam passo, e cada uma das 30 fases tem **quando** (semana e mês) e, quando depende de resultado, o **gatilho**. Fases novas: marketing pago, Linux nativo, IA nos sistemas AM, sistemas AM à venda, CNPJ, agentes do grupo, editora depois do primeiro livro, plataforma e segunda nuvem, infraestrutura própria e os 9 negócios pelos portões.
- O roteiro e o acompanhamento terminam com "Quando entra cada bloco", camada por camada; o diagrama, o mapa e os documentos de cada camada mostram o passo e a data de cada bloco.
- O CI falha se um bloco, mesmo futuro, não tiver passo, ou se uma fase não tiver data.
- "Fora do setup" vira "Decisões": dual boot, Kali, mobile e o treino do 8B entram por outro caminho, com passo; ficam de fora só OpenClaw (segurança) e o que você mesmo rejeitou.
- O diagrama volta a ter a seção de auditoria e a opção "Ver todas as conexões".

### Adicionado
- Bloco App mobile (.NET MAUI), em 2028.

## [1.12.0] - 2026-10-23

### Adicionado
- `tools/acervo/acervo.py`: lê todos os seus documentos sem alterar a origem, acha cópias, separa os pessoais, marca material de terceiros e da escola e dados de alunos, converte o resto para Markdown no Obsidian e escreve o relatório de produtos candidatos. Regras em `regras.py`, 9 testes no CI e teste de verdade com .docx, .pptx e .pdf.
- `scripts/wsl/vault.sh`: cofre do Obsidian em `~/dev/notas` com pastas de estudo, aulas, acervo, produtos e conteúdo, e modelos de nota.
- Fase "Acervo: tudo o que você já tem" no roteiro (7 passos), blocos Google Drive e Acervo e o fluxo "Do documento antigo à venda".
- Campo `precisa` nos passos (compra, pagamento, conteúdo) e o filtro "Só o que dá para fazer hoje" no acompanhamento: 135 dos 148 passos só precisam do notebook e de contas grátis.

## [1.11.0] - 2026-10-23

### Adicionado
- Camada nova "Dados e treino de IA" com 13 blocos: Python de dados, DuckDB, dbt, Airflow, PySpark, PyTorch com CUDA no WSL2, Hugging Face, Unsloth, Kaggle e Colab, MLflow, avaliação, GGUF e os seus datasets (só conteúdo seu). Fluxos "Treinar uma IA sua" e "Dados de venda viram decisão".
- Pendrives de Kali (persistência criptografada) e de Arch (instalação portátil), Rufus no winget e o cuidado com Secure Boot e BitLocker no mapa.
- `scripts/wsl/lab-ia.sh`: laboratório de dados e de IA em `~/dev/lab-ia` (opção `--so-dados`); `verificar.sh` confere a GPU e o laboratório.
- Fase "Dados, IA e pendrives" no roteiro (12 passos, do pendrive ao seu modelo no Ollama) e duas etapas novas na ordem de estudo: engenharia de dados e IA profunda.

### Mudado
- "LLM 8B na GPU / fine-tuning" e "Engenharia de dados" saem de "cortado". Fica cortado só treinar um 8B na GTX 1650 (pede 6 GB de VRAM, a placa tem 4): o 8B roda no notebook dividido entre GPU e RAM, e o treino vai para a nuvem.
- Os botões de fluxo do diagrama saem dos dados, não do HTML.

## [1.10.0] - 2026-10-23

### Corrigido
- Diagrama do ecossistema: as 529 linhas apareciam todas juntas, atravessando o desenho; no celular os blocos ficavam cortados e o painel do bloco aparecia lá embaixo da página. Agora os blocos se reorganizam na largura da tela, as linhas aparecem só para o bloco ou o fluxo escolhido (com seta) e o painel fica fixo na tela.
- Os 13 fluxos tinham 37 passos sem conexão entre si, então o destaque mostrava blocos soltos. Todos refeitos sobre conexões reais.
- Conexões com o sentido trocado (Sentry, Seq, Mailpit, Kafka, Terraform → Google Cloud, Obsidian → Anki, livro → isca, flywheel → pipeline) e conexões erradas ou duplicadas (n8n → Hotmart, Obsidian → livro, TeX → livro, Arduino nos dois sentidos, 7-Zip → backup, edição do professor → sites).
- Blocos na camada errada: n8n e MailerLite (marketing), comunidade e Google Perfil da Empresa (público), Syncthing (Windows), assinatura e API do Claude (Claude).
- Mapa do setup: células vazias cinza no fim de cada camada, cartões de mercado com o texto empurrado para baixo e a lista de cortes desalinhada.
- Roteiro: a página de vendas do Instituto AMS ia para o Vercel, cujo plano grátis não permite uso comercial; agora vai para a Cloudflare Pages, como o mapa já indicava.
- Contas: a lista agora sai dos próprios blocos marcados com conta; Umami e Anki passam a pedir conta; Cloudflare e vidIQ saem de "sugeridos" (já estão conectados).

### Adicionado
- Blocos Wireshark e Telegram (avisos); 38 conexões que faltavam (pipeline → API do Claude e Telegram, túnel da Cloudflare → n8n, MCP → banco de métricas, Uptime Kuma → n8n e Telegram, entre outras).
- `gerar_docs.py` falha com bloco sem conexão, conexão nos dois sentidos, conexão sem rótulo e fluxo com passo sem conexão; `tools/test_gerar_docs.py` no CI.

## [1.9.0] - 2026-10-23

### Corrigido
- O roteiro de implantação cobria só parte do setup (cerca de 176 dos 303 blocos). Agora cada passo diz quais blocos implanta e todos os 303 têm lugar: 214 em passos, 9 peças a construir, 3 que não se instalam e 77 para depois.
- Blocos n8n, banco de métricas, painel de lucro, webhooks de venda e aprovação no celular deixam de ser "futuro": a implantação já os coloca no ar.

### Adicionado
- Roteiro com 18 fases e 129 passos: hardware, Defender, Claude in Chrome, extensões do VS Code, dotfiles, Obsidian Git, Syncthing, ADRs, MCP, ai-memory, RAG, recursos do Claude, conectores e plugins, outros assistentes, estúdio de conteúdo, WhatsApp Business, sites, Umami, Hostinger, vendas e finanças no CPF (gov.br, banco, contador, LGPD, plataformas, Mercado Pago, agenda, CRM, comunidade, afiliados, UTM, ofertas, avaliações, prospecção, INPI, carnê-leão, IRPF, Caixa da Casa), base dos sistemas AM, nuvem e deploy, editora e estudo.
- `tools/implantacao/gerar.py` falha se um bloco do setup ficar fora do roteiro, se um passo citar bloco que não existe ou se um bloco estiver em dois lugares; roteiro e acompanhamento mostram o que cada passo implanta e a cobertura completa. 5 testes novos.
- `scripts/wsl/nuvem.sh`: Azure CLI, Terraform, Vercel CLI e Wrangler.
- `scripts/windows/extensoes-vscode.ps1` com `vscode-extensoes.txt` e `.vscode/extensions.json`.
- Wireshark no winget (o Unity Hub só pelo passo de decisão); nmap e dnsutils no `bootstrap.sh`; `verificar.sh` confere as ferramentas novas como opcionais.

## [1.8.0] - 2026-10-21

### Adicionado
- Implantação: `data/implantacao.json` com 11 fases e 58 passos, gerando `docs/implantacao/roteiro.md` e `acompanhamento.html`.
- `scripts/windows/instalar.ps1` e `verificar.ps1` (winget com IDs conferidos, WSL2, .wslconfig, segurança).
- `scripts/wsl/bootstrap.sh`, `verificar.sh` e `ativar-pipeline.sh` (ferramentas, .NET 10, Node, uv, gitleaks, trivy, Claude Code, ai-jail, Git assinado, pastas, timer).
- `infra/automacao/`: Docker Compose com n8n, banco de métricas (esquema, views de lucro e de melhor horário, usuário só de leitura), Grafana e Uptime Kuma; `infra/postiz/README.md`.
- `tools/conteudo/processar.py`: pipeline de conteúdo com transcrição local, guia de marca, fila de aprovação e aviso no Telegram, com 10 testes.
- `config/marca.md`: guia de marca para preencher.
- CI: job novo com ShellCheck, PSScriptAnalyzer e validação do Docker Compose.

## [1.7.1] - 2026-10-21

### Corrigido
- `docs/mapa.html` estava escrito à mão e mostrava 10 camadas e 5 fluxos antigos. Agora é gerado de `tools/mapa.template.html` com `data/ecossistema.json` e `data/mapa.json`: as 22 camadas, os 299 blocos com conexões e os 13 fluxos, conferido no CI.
- Receita do ponto de retirada corrigida de R$ 1.150 para R$ 1.140, como dá o motor financeiro.
- Os dados embutidos no planejador e no portfólio escapam `</` para não quebrar a página.

### Adicionado
- `tools/negocios/test_coerencia.py`: confere se os números escritos nos documentos batem com o motor financeiro e com o portfólio.

## [1.7.0] - 2026-10-21

### Adicionado
- `docs/operacao/`: esteira de ofertas, marca e presença, flywheel de conteúdo, automação e escala, padrão de qualidade, clientes e dados, ordem de execução.
- `data/portfolio.json` com 47 ofertas (14 fontes de renda novas) e `tools/portfolio/portfolio.py`, que valida, pontua e gera `docs/operacao/portfolio.md` e `portfolio.html`, com testes no CI.
- Camada "Operação do grupo", 18 blocos (incluindo os agentes do grupo) e o fluxo "Do trabalho ao conteúdo".

## [1.6.0] - 2026-10-21

### Adicionado
- `docs/negocios/`: os nove negócios do grupo em Barbacena (software, loja, peças, Maker, ponto de retirada, entregas e Flex, delivery, sushi, cafeteria, padaria), estrutura de CNPJs, ordem com portões, cardápios e desperdício, mínimo legal e sistemas.
- `data/negocios.json` e `tools/negocios/financas.py`: motor financeiro com Simples por anexo, ponto de equilíbrio, rampa, retorno e capital mínimo, com testes no CI.
- `docs/negocios/numeros.md` e `docs/negocios/planejador.html` (planejador interativo), gerados e conferidos no CI.
- Camada "Negócios do grupo", 18 blocos, 34 conexões e o fluxo "Abrir o próximo negócio".

## [1.5.0] - 2026-10-21

### Adicionado
- `docs/editora/10-imagens-e-figuras.md`: acervos, regras de licença, busca automática e figuras geradas por código.
- `docs/editora/11-automacao-e-metodo.md`: o método de criação dentro do pipeline e o que é automático.
- `tools/editora/tabela_verdade.py` com testes, rodando no CI.
- 11 blocos e o fluxo "Ilustrar um capítulo".

## [1.4.0] - 2026-10-21

### Adicionado
- `docs/editora/09-nivel-e-concursos.md`: caminho único, livro autocontido, matemática e física da TI, concursos PF, PRF e Forças Armadas, critério de domínio.
- Blocos Matriz de editais, Projeto do capítulo e Mapa de pré-requisitos.
- Critérios 11 a 13 na avaliação do livro; itens novos no checklist de rigor.

## [1.3.0] - 2026-10-21

### Adicionado
- Camada "Editora AMS Silva (produção de livros)" com 22 blocos: selo, repositório do livro, modelo de criação, fonte única, exercícios em YAML, pranchas TikZ, classe LaTeX, pipeline do livro, revisão automática, agentes, leitores beta, errata, ISBN, ficha catalográfica, depósito legal, KDP, gráfica sob demanda, kit, curso, edição do professor, traduções e quadro de referências.
- Fluxo "Produzir um capítulo do livro".
- Plano da editora em `docs/editora/` (8 documentos).

## [1.2.0] - 2026-10-20

### Adicionado
- `docs/marketing/11-canais-de-anuncio.md`: todos os canais de anúncio com o limite de custo de cada um.
- `docs/infra/`: vários computadores, SSD externo, NAS local e armazenamento em nuvem.
- Blocos de Spotify, Kwai, Pinterest, LinkedIn, mídia nativa e influenciadores; SSD externo, workstation, Syncthing, Backblaze B2 e GPU por hora.

### Alterado
- Servidor caseiro detalhado (NAS + serviços 24 h).

## [1.1.0] - 2026-10-20

### Adicionado
- Camada 18 "Marketing, automação e medição" (Postiz, aprovação no celular, algoritmo de horário, Pixel + CAPI, UTM, regras de corte, webhooks, banco de métricas, painel de lucro, afiliados, prospecção, dublagem).
- TikTok e Facebook na camada de público; voz clonada com ElevenLabs.
- Fluxos "Publicar automaticamente no melhor horário" e "Medir o lucro de uma campanha".
- Plano de marketing, vendas e automação em `docs/marketing/` (10 documentos).

### Alterado
- O gerador remove páginas de camada que deixaram de existir.
- Diagramas Mermaid sem cliques (o GitHub não os abre); a navegação fica nas tabelas.

## [1.0.0] - 2026-10-20

### Adicionado
- Fonte única de dados em `data/` (18 camadas, blocos, conexões, fluxos, contas, auditoria e plano de estudo).
- Gerador `tools/gerar_docs.py` com validação dos dados.
- Uma página por camada em `docs/camadas/`, com diagrama Mermaid e tabela de conexões de cada bloco.
- Arquitetura, fluxos de ponta a ponta, contas, auditoria, sistemas operacionais, nuvem, mercado, roteiro, peças autorais e cortes.
- Diagrama interativo `docs/index.html`, gerado a partir dos mesmos dados.
- ADRs 0001 a 0003.
- Script de inventário somente leitura do Windows.
- Workflow do GitHub Actions que valida os dados e confere os arquivos gerados.
