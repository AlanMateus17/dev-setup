<!-- Arquivo GERADO por tools/central/prototipo.py a partir de data/central-telas.json, data/ecossistema.json e data/central.json. Edite os dados, não este arquivo. -->

# Requisitos da Minha AMtech

[← Central](README.md) · Decisão: [ADR 0028](../adr/0028-marca-amtech-e-mapa-de-requisitos-da-central.md) · Protótipo: [prototipo/index.html](prototipo/index.html)

Cada uma das 23 camadas, 59 receitas permitidas e 22 fluxos do setup tem uma tela. O teste falha se algo ficar de fora.

## Telas

| Tela | Trabalho que resolve | Camadas (blocos) | Receitas | Jornadas |
|---|---|---|---|---|
| **Início** | O que importa agora, em menos de 1 minuto: pedir, decidir e continuar. | resumo de todas | `agora`, `decisoes`, `feito`, `progresso`, `rapido`, `tarefas`, `buscar`, `lembrar` | — |
| **Delegar** | Pedir em português e acompanhar: regra fixa (0 tokens) → IA local (R$ 0) → decisão sua. | Agentes de IA e sandbox (26)<br>Assistentes de IA (chat, pesquisa e estudo) (10)<br>Claude: recursos, conectores e plugins (19) | `pedir`, `fila`, `motor`, `motor-relatorio`, `motor-ok`, `motor-refazer`, `motor-custo`, `triagem`, `arquiteto`, `arquiteto-claude`, `conversa` | Codar com agente e publicar |
| **Estudar** | O bloco das 6h sem terminal: trilhas, aula, laboratório, revisão e carreira. | Estudo e carreira (16) | `professor`, `professor-mapa`, `recrutador`, `akita`, `livros`, `fontes`, `diag`, `erro`, `erros`, `atrito`, `atritos`, `colher`, `ficha` | Estudar e preparar aula com IA<br>Conseguir a vaga de dev<br>Laboratório de segurança<br>Engenharia reversa com IA (estudo e aula)<br>Da engenharia reversa ao pentest, no seu laboratório<br>Treinar uma IA sua |
| **Criar** | Aulas da escola, conteúdo seu, livros da Editora e produtos, a partir do que você estudou. | Produção de conteúdo (8)<br>Editora AMS Silva (produção de livros) (36)<br>Produtos (o que você vende) (8) | `diagrama` | Do livro ao leitor<br>Produzir um capítulo do livro<br>Ilustrar um capítulo<br>Do trabalho ao conteúdo<br>Vender o mini-curso<br>Publicar automaticamente no melhor horário |
| **Negócios** | Estou ganhando mais com menos horas? Rendas, clientes, vendas, marketing, sites e finanças. | Negócios do grupo (Barbacena) (14)<br>Plataformas de venda e recebimento (15)<br>Marketing, automação e medição (30)<br>Público e canais (12)<br>Vitrine web (sites e domínio) (15)<br>Pessoa física: impostos e finanças (21)<br>Operação do grupo (esteira, marca, qualidade) (32) | `site`, `vitrine` | Site para um cliente<br>Medir o lucro de uma campanha<br>Abrir o próximo negócio<br>Dados de venda viram decisão<br>Do documento antigo à venda<br>Do notebook à primeira venda<br>Um teste de intrusão, do contrato ao reteste<br>Do modelo BIM à estimativa da obra |
| **Sistemas** | Construir e entregar: AM Gestão, repositórios, CI, containers, nuvem e observabilidade. | Aplicação: AM Gestão e as suítes AM (26)<br>Nuvem, código e entrega (32)<br>Containers, Kubernetes e infra como código (16)<br>Observabilidade (10)<br>Dados e treino de IA (22) | `aprovar`, `repos-visibilidade`, `ci-local`, `check`, `coerencia`, `docs` | — |
| **Setup** | Operar o setup no mínimo de tempo: serviços, backup, cofre, segurança, máquina, casa e custos. | Hardware (26)<br>Segurança e cofre (25)<br>Windows 11, apps e máquinas virtuais (32)<br>Linux (Ubuntu no WSL2, Arch no 2º disco) (30) | `backup`, `backup-externo`, `bootstrap-simular`, `validar`, `verificar`, `ligar`, `desligar`, `ligado`, `servico`, `instalar`, `extensoes-wsl`, `lab-fechar`, `os-simular`, `vault-espelho`, `senhas`, `senhas-lista`, `cofre-fechar`, `default` | Um comando de voz até a tomada |

## O que cada papel exige da Central

| Papel | Requisito | No protótipo | O que falta |
|---|---|---|---|
| Product Owner | Abrir no notebook ou no celular e, em menos de 1 minuto, ver o que espera você, aprovar ou recusar e rodar o que mais usa. | atendido | Medir o minuto com você usando a Central de verdade (2 semanas de uso entre fases). |
| Arquiteto de Software | Uma fonte para cada coisa: telas (data/central-telas.json), materiais, laboratórios, allowlist; decisões em ADR. | atendido | Unificar as cores de data/marcas/amtech.json e do Aura com a marca AMTECH (ADR 0028, PR próprio). |
| UX/UI Designer | pt-BR, uma ação principal por tela, erro diz o que fazer, 390 px, menu fixo opcional, conversa no centro. | atendido | Teste com você no celular de verdade. |
| Desenvolvedor Back-end | Telas leem data/*.json e nucleo.db por funções que devolvem dados; templates Jinja2; nada executa fora da allowlist. | falta | Fase A1: telas.py em Jinja2 lendo data/central-telas.json. |
| Desenvolvedor Front-end | 390 px sem rolagem lateral, foco visível, contraste ≥ 4,5:1, alvo de 44 px, JS só de arquivo (CSP), PWA. | parcial | Service worker da casca (PWA) e fonte Space Grotesk servida localmente. |
| DBA | central_preferencias (menu por aparelho), materiais e progresso no nucleo.db, migrações numeradas, banco no backup. | falta | Migrações 3 e 4 da Central. |
| QA / Testador | Teste que falha sem a mudança; just check verde; fluxos ponta a ponta no navegador. | parcial | O teste de navegador (tools/central/e2e_prototipo.py) roda no notebook, não no CI. |
| DevOps / SRE | Caixa postal sobe e para por comando, com limite de memória, no just validar e no resumo da manhã. | falta | Depende da conta da Oracle (ADR 0027). |
| Segurança e LGPD | Só 127.0.0.1 ou Tailscale; nenhum dado de aluno; cofre só no notebook; materiais fora do Git; caixa postal sem execução. | atendido | Revisar a caixa postal com o atacante do lab antes de ligar. |
| Redator Técnico | CHANGELOG, ESTADO e a matriz de requisitos gerada (docs/central/requisitos.md), sem editar arquivo gerado. | atendido | — |
| Engenheiro de Plataforma | Pasta Entrada do Syncthing, chave HMAC e serviço da caixa postal por script idempotente com --simular. | falta | Script na fase da caixa postal. |
| Gerente de Release | Uma versão por PR; tag depois do merge; branch apagada. | atendido | — |
| Engenheiro de IA / LLMOps | Delegar mostra o degrau (regra, IA local, decisão) e o custo de cada pedido; rota local para o que é sensível. | parcial | Custo real por pedido vindo de central_prompts. |
| FinOps | Custo do mês (assinaturas, IA, nuvem) visível no Setup e dentro do teto; caixa postal a R$ 0. | parcial | Valores reais medidos (data/custos.json tem a decisão de cada item, não o valor). |
| Analista de Negócios / Growth | Cada oferta com a métrica da semana na tela Negócios; horas no setup × horas em renda. | parcial | Números reais (ActivityWatch e vendas) na fase A4. |

## Receitas por nível

| Nível | Receitas |
|---|---|
| automatico | `agora`, `akita`, `arquiteto`, `atritos`, `bootstrap-simular`, `buscar`, `check`, `coerencia`, `cofre-fechar`, `conversa`, `decisoes`, `default`, `erros`, `fila`, `fontes`, `lab-fechar`, `ligado`, `livros`, `motor`, `motor-relatorio`, `os-simular`, `professor`, `progresso`, `rapido`, `recrutador`, `repos-visibilidade`, `senhas`, `senhas-lista`, `tarefas`, `triagem`, `validar`, `verificar` |
| avisa | `atrito`, `ci-local`, `diag`, `diagrama`, `docs`, `erro`, `feito`, `lembrar`, `motor-custo`, `motor-ok`, `motor-refazer`, `pedir`, `professor-mapa`, `vault-espelho` |
| pede-ok | `aprovar`, `arquiteto-claude`, `backup`, `backup-externo`, `colher`, `desligar`, `extensoes-wsl`, `instalar`, `ligar`, `servico`, `site` |
| so-terminal | `ficha`, `vitrine` |
| proibido | 11 receitas, que não aparecem na Central nem nos dados do protótipo |
