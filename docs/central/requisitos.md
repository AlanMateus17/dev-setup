<!-- Arquivo GERADO por tools/central/prototipo.py a partir de data/central-telas.json, data/ecossistema.json e data/central.json. Edite os dados, não este arquivo. -->

# Requisitos da Minha AMtech

[← Central](README.md) · Decisão: [ADR 0028](../adr/0028-marca-amtech-e-mapa-de-requisitos-da-central.md) · Protótipo: [prototipo/index.html](prototipo/index.html)

Cada uma das 23 camadas, 63 receitas permitidas e 22 fluxos do setup tem uma tela. O teste falha se algo ficar de fora.

## Telas

| Tela | Trabalho que resolve | Camadas (blocos) | Receitas | Jornadas |
|---|---|---|---|---|
| **Início** | O que importa agora, em menos de 1 minuto: pedir, decidir e continuar. | resumo de todas | `agora`, `decisoes`, `feito`, `progresso`, `rapido`, `tarefas`, `buscar`, `lembrar` | — |
| **Delegar** | Pedir em português e acompanhar: regra fixa (0 tokens) → IA local (R$ 0) → decisão sua. | Agentes de IA e sandbox (26)<br>Assistentes de IA (chat, pesquisa e estudo) (10)<br>Claude: recursos, conectores e plugins (19) | `pedir`, `fila`, `motor`, `motor-relatorio`, `motor-ok`, `motor-refazer`, `motor-custo`, `triagem`, `arquiteto`, `arquiteto-claude`, `conversa` | Codar com agente e publicar |
| **Estudar** | O bloco das 6h sem terminal: trilhas, aula, laboratório, revisão e carreira. | Estudo e carreira (16) | `professor`, `professor-mapa`, `recrutador`, `akita`, `livros`, `fontes`, `diag`, `erro`, `erros`, `atrito`, `atritos`, `colher`, `ficha` | Estudar e preparar aula com IA<br>Conseguir a vaga de dev<br>Laboratório de segurança<br>Engenharia reversa com IA (estudo e aula)<br>Da engenharia reversa ao pentest, no seu laboratório<br>Treinar uma IA sua |
| **Criar** | Aulas da escola, conteúdo seu, livros da Editora e produtos, a partir do que você estudou. | Produção de conteúdo (8)<br>Editora AMS Silva (produção de livros) (36)<br>Produtos (o que você vende) (8) | `diagrama` | Do livro ao leitor<br>Produzir um capítulo do livro<br>Ilustrar um capítulo<br>Do trabalho ao conteúdo<br>Vender o mini-curso<br>Publicar automaticamente no melhor horário |
| **Negócios** | Estou ganhando mais com menos horas? Rendas, clientes, vendas, marketing, sites e finanças. | Negócios do grupo (Barbacena) (14)<br>Plataformas de venda e recebimento (15)<br>Marketing, automação e medição (30)<br>Público e canais (12)<br>Vitrine web (sites e domínio) (15)<br>Pessoa física: impostos e finanças (21)<br>Operação do grupo (esteira, marca, qualidade) (32) | `site`, `vitrine` | Site para um cliente<br>Medir o lucro de uma campanha<br>Abrir o próximo negócio<br>Dados de venda viram decisão<br>Do documento antigo à venda<br>Do notebook à primeira venda<br>Um teste de intrusão, do contrato ao reteste<br>Do modelo BIM à estimativa da obra |
| **Sistemas** | Construir e entregar: AM Gestão, repositórios, CI, containers, nuvem e observabilidade. | Aplicação: AM Gestão e as suítes AM (26)<br>Nuvem, código e entrega (32)<br>Containers, Kubernetes e infra como código (16)<br>Observabilidade (10)<br>Dados e treino de IA (22) | `aprovar`, `repos-visibilidade`, `ci-local`, `check`, `coerencia`, `docs` | — |
| **Setup** | Operar o setup no mínimo de tempo: serviços, backup, cofre, segurança, máquina, casa e custos. | Hardware (26)<br>Segurança e cofre (25)<br>Windows 11, apps e máquinas virtuais (32)<br>Linux (Ubuntu no WSL2, Arch no 2º disco) (30) | `backup`, `backup-externo`, `central-db`, `central-api`, `bootstrap-simular`, `validar`, `faxina`, `verificar`, `ligar`, `desligar`, `ligado`, `servico`, `instalar`, `extensoes-wsl`, `lab-fechar`, `os-simular`, `vault-espelho`, `senhas`, `senhas-lista`, `cofre-fechar`, `default`, `paridade` | Um comando de voz até a tomada |

## Páginas e elementos

✅ pronto (v1 ou protótipo) · ◐ parcial · ○ falta

| Página | Elementos |
|---|---|
| **Início** | ✅ Caixa de pedido<br>✅ Para você decidir<br>✅ Continuar o estudo<br>○ Saúde dos serviços<br>○ Agenda do dia real<br>◐ Avisos da noite |
| **Delegar** | ✅ Conversa<br>✅ Degrau usado (regra, IA local, decisão)<br>○ Passos, diff, testes e custo de cada pedido<br>○ Parar e refazer<br>◐ Histórico de pedidos<br>◐ Celular: bot, fila e contexto para outra IA |
| **Estudar** | ✅ Hoje: bloco do dia pela rotina, o que ler e o que assistir<br>✅ Jornada e trilhas<br>✅ Aula com videoaula, artigo e laboratório<br>✅ Modo foco com protocolo<br>◐ Revisão espaçada (Anki)<br>◐ Caderno de erros<br>○ Simulado intercalado<br>◐ Leituras: biblioteca e registro de leitura<br>○ Validação de notas contra as fontes e revisão humana<br>○ Glossário: cada termo e onde você usa<br>◐ Carreira: entrevistas do Recrutador<br>✅ Certificações<br>◐ Progresso: horas, níveis, retenção e previsão<br>○ Agenda da Licenciatura |
| **Criar** | ✅ Aulas para liberar<br>○ Calendário de publicação<br>○ Portão de qualidade antes de publicar<br>◐ Livros por capítulo<br>◐ Produtos e ofertas<br>○ Banco de mídia |
| **Negócios** | ✅ Rendas por estágio<br>○ Clientes: funil, proposta, contrato, entrega, NPS<br>○ Vendas e cobrança<br>○ Marketing e campanhas<br>○ Vigia dos sites dos clientes no ar<br>○ Finanças e carnê-leão<br>○ Revisão da semana<br>◐ Empresas do grupo<br>◐ Kit de sites: pacotes, checklist de entrega e laudo<br>◐ Radar de revenda<br>◐ Investimentos pelas suas metodologias (só no notebook) |
| **Sistemas** | ✅ Projetos<br>○ Nota de qualidade de cada repositório<br>◐ PRs e fila<br>◐ Garimpo<br>○ Deploys<br>○ Erros em produção<br>○ Modelos de projeto novo<br>◐ Segurança: escopo, nota CVSS e relatório |
| **Setup** | ✅ Visão geral<br>◐ Serviços liga e desliga<br>◐ Backup e teste de restauração<br>✅ Cofre<br>✅ Custos<br>✅ Requisitos<br>○ Laboratório de pentest (o escopo e o relatório estão em Sistemas)<br>○ Casa (Jarvis)<br>○ Máquina e disco<br>◐ Ferramentas: as 193 por perfil, com conferir e instalar<br>◐ Implantação: trilha rápida e roteiro completo<br>◐ Recursos: ferramenta principal e reserva por tarefa |
| **Guardar e varredura** | ✅ Guardar manual<br>◐ Lotes da varredura<br>◐ Fontes (pastas, Drive, e-mails, GitHub)<br>✅ Destinos e regras<br>◐ Organizar a pasta Downloads |
| **Busca e perguntar** | ✅ Ctrl K<br>○ Perguntar aos seus materiais com citação |
| **Auditoria** | ✅ Trilha assinada<br>◐ Filtro por área e pessoa<br>○ Exportar |
| **Configurações** | ✅ Menu fixo<br>◐ Silêncio (22h30 às 6h30)<br>◐ Usuários, papéis e organizações<br>○ Aparelhos e sessões<br>○ Conexões (Google, GitHub)<br>○ Login forte (código de 6 dígitos ou passkey) |

Elementos comuns a todas as páginas: Barra de pedido e Ctrl K; Selo de nível em todo botão (roda direto, avisa, pede seu ok); Cartão de decisão com prazo; Aviso curto em vez de janela; Esqueleto enquanto carrega; Estado vazio com o próximo passo; Marca "exemplo" em dado que não é real; Confirmação digitada para o que não tem volta.

## Requisitos funcionais

| ID | Grupo | Requisito | Estado | Fase |
|---|---|---|---|---|
| RF01 | Núcleo | Todo comando do setup roda pela Central, sempre pela allowlist | ✅ pronto | v1 |
| RF02 | Núcleo | Pedido em português com a escada regra → IA local → decisão sua | ✅ pronto | v1 |
| RF03 | Núcleo | Toda ação que pede seu ok vai para "Para você decidir", com prazo e uso único | ✅ pronto | v1 |
| RF04 | Núcleo | Toda ação vai para a auditoria assinada | ✅ pronto | v1 |
| RF05 | Núcleo | Toda camada, comando e jornada do setup tem tela, conferido por teste | ✅ pronto | ADR 0028 |
| RF06 | Conteúdo | Guardar material com sugestão de destino e regra de IA | ◐ parcial | M1 |
| RF07 | Conteúdo | Varredura noturna das pastas, do Drive, dos e-mails e do GitHub, em lotes | ○ falta | M1-M4 |
| RF08 | Conteúdo | Perguntar aos seus materiais, com resposta citando arquivo e página | ○ falta | P0 |
| RF09 | Conteúdo | Portão de qualidade antes de publicar: citações, ortografia, licença de imagem, sem dado de aluno, acessibilidade e seu ok | ○ falta | P0 |
| RF10 | Conteúdo | Calendário de publicação ligado às ofertas | ○ falta | A4 |
| RF11 | Estudo | Progresso pelos 5 níveis, com protocolo de fim de bloco | ◐ parcial | A3 |
| RF12 | Estudo | Laboratórios no navegador e no notebook | ◐ parcial | A3 |
| RF13 | Estudo | Gerar e liberar aula para o Instituto por PR, nunca com dado de aluno | ◐ parcial | A5 |
| RF14 | Negócios | Jornada do cliente: contato, orçamento, contrato, entrega, cobrança e NPS | ○ falta | A4 |
| RF15 | Negócios | Horas × renda por oferta, com portão de 3 meses e hora mínima | ○ falta | A4 |
| RF16 | Negócios | Revisão da semana com os números, sem você digitar | ○ falta | A4 |
| RF17 | Desenvolvimento | Ver passos, mudanças e custo do agente, com parar e refazer | ○ falta | P0 |
| RF18 | Desenvolvimento | Garimpo de código com licença e vulnerabilidades conferidas | ○ falta | G1-G2 |
| RF19 | Desenvolvimento | Nota de qualidade de cada repositório e modelos de projeto | ○ falta | A5 |
| RF20 | Operação | Saúde ao vivo dos serviços e alerta quando algo cai | ◐ parcial | A1 |
| RF21 | Operação | Backup com teste de restauração visível | ◐ parcial | A1 |
| RF22 | Operação | Cofre só no notebook, com prazo de desbloqueio | ✅ pronto | v1 |
| RF23 | Operação | Custo do mês contra o teto | ◐ parcial | A1 |
| RF24 | Operação | Abrir a Central com o notebook desligado (caixa postal só lê e enfileira) | ○ falta | caixa postal |
| RF25 | Operação | Usuários, papéis e organizações, para clientes e professores depois | ◐ parcial | A1 |
| RF26 | Estudo | Plano do dia pela rotina real: bloco, assunto, o que ler e o curso indicado | ◐ parcial | A3 |
| RF27 | Estudo | Caderno de erros: cada erro vira questão da próxima prova e cartão de revisão | ◐ parcial | A3 |
| RF28 | Estudo | Simulado intercalado misturando assuntos já estudados | ○ falta | A3 |
| RF29 | Estudo | Registro de leitura ligado ao livro e ao assunto, só com as suas palavras | ◐ parcial | M1 |
| RF30 | Estudo | Validar cada nota: afirmação com fonte conferida, contradições apontadas pela IA local e fila de revisão humana | ○ falta | P0 |
| RF31 | Estudo | Glossário: cada termo com a definição da fonte e onde você vai usá-lo no setup | ○ falta | A3 |
| RF32 | Estudo | Simulação de entrevista pelos 9 formatos do Recrutador, pronto quando as 3 últimas tiverem nota 3 ou 4 | ◐ parcial | A3 |
| RF33 | Estudo | Progresso com horas por trilha, retenção nas revisões e previsão de término pelo currículo | ◐ parcial | A3 |
| RF34 | Operação | Ver as 193 ferramentas por perfil, com o estado real (instalada, falta, parada) conferido pelo just validar, e instalar o que falta | ◐ parcial | A1 |
| RF35 | Operação | Seguir a implantação pela tela: trilha rápida, fases e passos marcados com just feito | ◐ parcial | A1 |
| RF36 | Negócios | Ver as 6 empresas do grupo e abrir a planta de cada uma | ◐ parcial | A4 |
| RF37 | Negócios | Entregar site de cliente pelo kit: pacote, checklist, laudo com nota mínima 80 e relatório mensal | ◐ parcial | A4 |
| RF38 | Negócios | Avaliar um anúncio de revenda contra a hora mínima de R$ 45 | ◐ parcial | A4 |
| RF39 | Negócios | Aplicar as suas metodologias de investimento às planilhas locais, sem valores fora do notebook | ◐ parcial | A4 |
| RF40 | Desenvolvimento | Pentest com termo: guarda de escopo, nota CVSS e relatório | ◐ parcial | A5 |
| RF41 | Núcleo | Todo módulo de tools/ e dado de data/ tem tela ou motivo escrito para ficar fora | ✅ pronto | ADR 0028 |

## Requisitos não funcionais

| ID | Tipo | Requisito | Meta | Estado |
|---|---|---|---|---|
| RNF01 | Segurança | Só 127.0.0.1 ou Tailscale; CSRF, sessão de 12 h e bloqueio após 5 erros; nenhum segredo no Git | login forte (senha + código de 6 dígitos ou passkey) antes da caixa postal | ◐ parcial |
| RNF02 | Privacidade e LGPD | Dado de aluno nunca aparece nem vai para IA; e-mail, cliente e material pessoal só no notebook | IA na nuvem só com o que for público | ◐ parcial |
| RNF03 | Desempenho | Telas e comandos rápidos no notebook e no celular | tela < 1 s no notebook e < 2 s no celular; comando aprovado começa em < 5 s | ○ falta |
| RNF04 | Disponibilidade | A caixa postal fica no ar com o notebook desligado; nada se perde se o notebook desligar no meio de um comando | 24 h por dia na caixa postal | ○ falta |
| RNF05 | Usabilidade (TDAH) | Uma ação principal por tela; erro diz o que fazer; textos em português | ver o que espera em 1 minuto | ✅ pronto |
| RNF06 | Acessibilidade | 390 px sem rolagem lateral, foco visível, alvos de 44 px | contraste ≥ 4,5:1 | ✅ pronto |
| RNF07 | Dados e backup | Banco no backup diário, migrações numeradas | restauração testada a cada 35 dias | ✅ pronto |
| RNF08 | Manutenção | Fonte única em data/*.json, templates Jinja2, sem build, um PR e uma versão por mudança | nenhum arquivo gerado editado à mão | ◐ parcial |
| RNF09 | Testes | Toda tela com teste ponta a ponta; cobertura de comandos e camadas no just check | 100% das telas no e2e | ◐ parcial |
| RNF10 | Custo | Infraestrutura grátis até a primeira renda; IA com teto mensal | R$ 0 de infraestrutura; custo de cada pedido visível | ◐ parcial |
| RNF11 | Observabilidade | Erros e lentidão da própria Central no GlitchTip e no Uptime Kuma, e aviso de manhã | toda falha avisada até o resumo das 6h10 | ○ falta |
| RNF12 | Portabilidade | Exportar dados, auditoria e materiais sem depender de nenhuma empresa | exportação completa por um comando | ○ falta |
| RNF13 | Marca e acessibilidade | Cor, fonte e medida só em data/tokens-marca.json; a Central e o protótipo usam a mesma CSS gerada, com fontes servidas pelo próprio servidor | nenhuma cor escrita na CSS ou no JS; contraste conferido por teste no claro e no escuro (4,5:1 texto, 3:1 botão, borda e foco) | ✅ pronto |

## Ideias (fora do plano até você aprovar)

Cada ideia nasce **proposta**. Só entra no plano em vigor quando o Alan aprovar: aí ganha estado "aprovada", uma fase e requisitos (veto do PO).

### Já existe no mercado, dá para adotar agora

| ID | Ideia | Tela | Usa o que já existe | Regra | Responsável | Custo | Estado |
|---|---|---|---|---|---|---|---|
| ID01 | **Jarvis por voz, 100% local**<br>Falar com a Central pelo notebook ou celular ("o que estudo hoje?", "como está o backup?") e ouvir a resposta. Cadeia: Whisper (fala → texto), Wyoming, Home Assistant Assist, Ollama e Piper (texto → fala). | Início | Ollama do WSL, Central (allowlist), política do Jarvis (tools/jarvis/politica.py) | Voz só no seu hardware, sem nuvem. Comando por voz segue o mesmo nível da allowlist: pede-ok continua pedindo o ok no celular; nada de voz de aluno. | Engenheiro de IA / LLMOps | R$ 0 (modelos locais) | proposta |
| ID02 | **Agente que opera sites por você (DED+, portais)**<br>Preenche e confere telas de sites sem API. Regra de escolha: API onde existe, automação fixa onde a tela é estável, agente só onde a tela muda. | Delegar | Playwright, fila do motor, Para você decidir | Login, CAPTCHA e 2 etapas sempre seus. Roda isolado, sem acesso ao resto do notebook. No DED+, dado de aluno nunca sai do computador nem vai para IA na nuvem, e a limpeza de dados sensíveis roda a cada atualização. Envio final só com o seu ok. | Segurança e LGPD | R$ 0 com modelo local; medir antes de usar modelo pago | proposta |
| ID03 | **Tutor adaptativo com mapa de pontos fracos**<br>Estima o quanto você domina cada assunto (rastreamento de conhecimento bayesiano, BKT) a partir dos exercícios, fichas e caderno de erros. O simulado puxa das lacunas, não do que você já sabe. | Estudar | tabela dominio do nucleo.db, caderno de erros (just erro), Professor | Só os seus dados de estudo, local. A estimativa aparece com o número de exercícios que a sustenta. | QA / Testador | R$ 0 | proposta |
| ID04 | **Revisão em áudio para o trajeto**<br>As notas que passaram na validação viram áudios curtos com voz local (Piper), para revisar a caminho da escola ou do restaurante. | Estudar | Validar notas, Piper | Só notas validadas e suas; nada de livro ou curso pago em áudio (direitos). | Redator Técnico | R$ 0 | proposta |
| ID14 | **Modo dia ruim**<br>Quando você estiver cansado, o Início mostra só uma tarefa mínima do dia e esconde o resto. | Início | agenda.py, rotina do CONTINUAR.md | Nunca cobra o que ficou para trás: 4 h por dia é bônus, nunca dívida. | UX/UI Designer | R$ 0 | proposta |
| ID15 | **Resumo da noite em uma frase**<br>O resumo das 6h10 abre com uma frase só: o que deu certo, o que falhou e o que espera você. | Início | resumo-manha.sh, fila do motor | Falha crítica sempre aparece, mesmo no silêncio das 22h30 às 6h30. | Redator Técnico | R$ 0 | proposta |
| ID16 | **Modelos dos pedidos que você mais usa**<br>Pedidos prontos para completar: "novo site de cliente", "aula de X", "post do assunto Y". | Delegar | /prompt da Central, data/central.json | O modelo só preenche o pedido; o nível da allowlist continua valendo. | UX/UI Designer | R$ 0 | proposta |
| ID17 | **Aviso de pedido repetido 3 vezes**<br>Quando o mesmo pedido aparece 3 vezes no histórico da Central, ela propõe virar script ou receita fixa (0 tokens). | Delegar | histórico de pedidos da Central, regra de três | Só olha o histórico da própria Central; nunca executa sozinho, só propõe. | Engenheiro de IA / LLMOps | R$ 0 (economiza tokens) | proposta |
| ID18 | **Um conteúdo, vários formatos**<br>Uma aula vira post, roteiro de vídeo curto e trecho de capítulo, cada um num rascunho para você revisar. | Criar | colher.py, modelo local (Ollama) | Só a partir de material seu e validado; nada publicado sem o seu ok. | Redator Técnico | R$ 0 (rascunho na IA local) | proposta |
| ID19 | **Banco de ideias ligado às ofertas**<br>Cada ideia de conteúdo ou produto fica ligada à oferta de data/portfolio.json que ela ajuda a vender. | Criar | data/portfolio.json, just guardar | Ideia de cliente fica na pasta do cliente, nunca no repositório público. | Analista de Negócios / Growth | R$ 0 | proposta |
| ID20 | **Preço pela hora mínima**<br>Calcula o preço de cada orçamento pela hora mínima de R$ 45 e pelas horas estimadas, com margem e impostos. | Negócios | roi.py, data/portfolio.json | Mostra a conta inteira; a decisão do preço é sua. | FinOps | R$ 0 | proposta |
| ID21 | **Alerta de oferta parada há 3 meses**<br>Avisa quando uma oferta passa 3 meses sem venda (o portão), para decidir manter, mudar ou tirar ("uma entra, uma sai"). | Negócios | data/portfolio.json, data/coerencia.json | O alerta só pergunta; tirar uma oferta é decisão sua. | Product Owner | R$ 0 | proposta |
| ID22 | **Custo de rodar cada produto**<br>Quanto cada sistema custa por mês (servidor, domínio, API, energia), comparado com o que ele rende. | Sistemas | data/custos.json, data/softwares.json | Custo medido, não estimado (FinOps). | FinOps | R$ 0 | proposta |
| ID23 | **Histórico de versões e voltar à anterior**<br>Cada sistema mostra as versões publicadas e um botão para voltar à anterior. | Sistemas | tags vX.Y.Z, gh (só leitura) | Voltar uma versão é pede-ok com confirmação digitada. | Gerente de Release | R$ 0 | proposta |
| ID24 | **O que mudou no setup esta semana**<br>Resumo semanal: ferramentas instaladas, versões juntadas, configurações que divergiram do repositório. | Setup | CHANGELOG.md, just validar | Só lê; não muda nada. | Gerente de Release | R$ 0 | proposta |
| ID25 | **Aviso de disco e bateria**<br>Avisa no resumo da manhã quando o disco passa de 85% ou a bateria do notebook está se degradando. | Setup | just validar, resumo da manhã | Só lê dados da máquina; nada sai do notebook. | DevOps / SRE | R$ 0 | proposta |

### Avançado, possível em 2027

| ID | Ideia | Tela | Usa o que já existe | Regra | Responsável | Custo | Estado |
|---|---|---|---|---|---|---|---|
| ID05 | **Agente observador: tarefa repetida 3 vezes vira script**<br>Percebe quando você repete a mesma sequência e propõe o script ou a receita da allowlist que a elimina. | Setup | ActivityWatch, regra de três, tools/ia/tokens.py | Só local, só nos programas que você liberar, desligado no DED+ e em tudo com dado de aluno ou financeiro. Nunca executa: só propõe.<br>Depende de: caixa postal (RF24), login forte (lacuna P0) | Segurança e LGPD | R$ 0 | proposta |
| ID06 | **Simulador do negócio**<br>Antes de decidir preço, horas ou oferta, simula cenários com os seus números reais ("R$ 60 por hora com 2 clientes: quando bato a meta?"). | Negócios | data/portfolio.json, roi.py, hora mínima de R$ 45 | Mostra as premissas de cada cenário. É ferramenta de decisão sua, não recomendação de investimento. | Analista de Negócios / Growth | R$ 0 | proposta |
| ID07 | **Agentes que trabalham enquanto você dorme**<br>A fila noturna roda pedidos já aprovados (garimpo, testes, rascunhos) e entrega às 6h10 o que fez, quanto custou e o que espera a sua decisão. | Delegar | fila do motor, resumo da manhã, Para você decidir | Só pedidos aprovados antes; teto de custo por noite; nada é publicado ou juntado sem você. | DevOps / SRE | Teto definido pelo FinOps | proposta |
| ID08 | **Aula montada a partir das notas validadas**<br>Plano, slides, lista N1–N4 e roteiro de vídeo saem das notas que passaram na validação. Você revisa e grava. | Criar | colher.py, fábrica de documentos, Validar notas | Modelo da escola, no máximo 3 objetivos, só fontes oficiais ou material seu. | Redator Técnico | R$ 0 (rascunho na IA local) | proposta |

### Futurista (3 a 5 anos)

| ID | Ideia | Tela | Usa o que já existe | Regra | Responsável | Custo | Estado |
|---|---|---|---|---|---|---|---|
| ID09 | **AMtech OS**<br>Uma instalação com o dev-setup e a Central embutidos, para usar e vender pronta. | Sistemas | os/instalar.sh, scripts idempotentes, just instalar | Só depois de o setup ser refeito do zero pelo repositório sem passo manual. | Engenheiro de Plataforma | A medir | proposta |
| ID10 | **Videoaula com a sua voz e avatar**<br>Gera a videoaula a partir do roteiro, com a sua voz e o seu avatar, localmente. | Criar | roteiro da aula, modelo de voz local | Só a sua voz e imagem, com aviso de conteúdo gerado. Nunca voz ou imagem de aluno. | Engenheiro de IA / LLMOps | A medir (exige GPU) | proposta |
| ID11 | **Realidade mista na oficina**<br>Instruções aparecem sobre a placa ou o circuito; a câmera reconhece e conta as peças do estoque. | Negócios | oficina da garagem, estoque maker | Câmera só na oficina, processamento local. | UX/UI Designer | A medir (óculos ou celular) | proposta |
| ID12 | **Prova de autoria do conteúdo**<br>Cada aula, livro e post sai com assinatura digital que prova que é seu e lista as fontes usadas. | Criar | fontes citar, sops/age | A chave de assinatura fica no KeePassXC, nunca no repositório. | Segurança e LGPD | R$ 0 | proposta |
| ID13 | **O setup como produto**<br>Assistente de instalação guiado que monta o setup no computador de um cliente. | Negócios | just instalar, data/ferramentas.json, Central multiusuário (organizacao_id) | Cliente com organização própria no banco; nada do seu cofre ou dos seus dados vai junto. | Analista de Negócios / Growth | A medir | proposta |


## Módulos e dados do setup na Central

Cada pasta de `tools/` e cada `data/*.json` que o protótipo não lê direto aparece numa tela, ou diz por que fica fora. O teste falha se um novo ficar sem.

| Módulo ou dado | Tela | Aba ou motivo |
|---|---|---|
| `data/aulas.json` | Criar | aulas |
| `data/coerencia.json` | Sistemas | comandos |
| `data/mapa.json` | Sistemas | projetos |
| `data/negocios.json` | Negócios | rendas |
| `data/portas.json` | Setup | hoje |
| `data/senhas.json` | Setup | cofre |
| `data/softwares.json` | Sistemas | projetos |
| `data/tokens-marca.json` | Configurações |  |
| `tools/acervo` | Guardar e varredura | varredura |
| `tools/akita` | Estudar | leituras |
| `tools/avaliador` | Negócios | sites |
| `tools/biblioteca` | Estudar | leituras |
| `tools/carreira` | Estudar | carreira |
| `tools/central` | Setup | hoje |
| `tools/cockpit` | — (fora) | Painel gerado antigo (docs/cockpit.html). A Central substitui; aposentar quando ela cobrir tudo (frontend.md, seção 7). |
| `tools/coerencia` | Sistemas | comandos |
| `tools/colher` | Criar | aulas |
| `tools/construcao` | — (fora) | Estudo da trilha de construção civil (fase f-construcao, ainda não começou). Ganha tela quando a fase começar. |
| `tools/conteudo` | Criar | conteudo |
| `tools/custos` | Setup | custos |
| `tools/documentos` | Criar | aulas |
| `tools/editora` | Criar | livros |
| `tools/empresas` | Negócios | empresas |
| `tools/fabrica` | Criar | aulas |
| `tools/faxina` | Setup | hoje |
| `tools/ferramentas` | Setup | ferramentas |
| `tools/financeiro` | — (fora) | Finanças pessoais ficam em ~/financas, fora do repositório e do protótipo publicado. Mostrar na Central do notebook é decisão do Alan. |
| `tools/fontes` | Busca e perguntar |  |
| `tools/git` | — (fora) | Cria as tags depois do merge; é tarefa do Claude, não do Alan, e não precisa de tela. |
| `tools/ia` | Setup | recursos |
| `tools/implantacao` | Setup | implantacao |
| `tools/investimentos` | Negócios | investimentos |
| `tools/jarvis` | Setup | ideias |
| `tools/kitsites` | Negócios | sites |
| `tools/motor` | Delegar | conversa |
| `tools/negocios` | Negócios | rendas |
| `tools/nucleo` | Início |  |
| `tools/organizar` | Guardar e varredura | guardar |
| `tools/portas` | Setup | hoje |
| `tools/portfolio` | Negócios | rendas |
| `tools/professor` | Estudar | hoje |
| `tools/radar` | Negócios | radar |
| `tools/recrutador` | Estudar | carreira |
| `tools/recursos` | Setup | recursos |
| `tools/registro` | Estudar | revisar |
| `tools/remoto` | Delegar | celular |
| `tools/repos` | Sistemas | projetos |
| `tools/roi` | Negócios | rendas |
| `tools/seguranca` | Sistemas | seguranca |
| `tools/senhas` | Setup | cofre |
| `tools/sessao` | Delegar | celular |
| `tools/sites` | Negócios | sites |
| `tools/softwares` | Sistemas | projetos |
| `tools/triagem` | Delegar | conversa |
| `tools/validar` | Setup | hoje |
| `tools/vault` | Setup | comandos |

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
| automatico | `agora`, `akita`, `arquiteto`, `atritos`, `bootstrap-simular`, `buscar`, `central-db`, `check`, `coerencia`, `cofre-fechar`, `conversa`, `decisoes`, `default`, `erros`, `faxina`, `fila`, `fontes`, `lab-fechar`, `ligado`, `livros`, `motor`, `motor-relatorio`, `os-simular`, `professor`, `progresso`, `rapido`, `recrutador`, `repos-visibilidade`, `senhas`, `senhas-lista`, `tarefas`, `triagem`, `validar`, `verificar` |
| avisa | `atrito`, `ci-local`, `diag`, `diagrama`, `docs`, `erro`, `feito`, `lembrar`, `motor-custo`, `motor-ok`, `motor-refazer`, `pedir`, `professor-mapa`, `vault-espelho` |
| pede-ok | `aprovar`, `arquiteto-claude`, `backup`, `backup-externo`, `colher`, `desligar`, `extensoes-wsl`, `instalar`, `ligar`, `servico`, `site` |
| so-terminal | `central-api`, `ficha`, `paridade`, `vitrine` |
| proibido | 11 receitas, que não aparecem na Central nem nos dados do protótipo |
