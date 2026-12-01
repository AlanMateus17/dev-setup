<!-- Escrito à mão. Avaliação da Central (protótipo das ADRs 0026 a 0029) com pesquisa de mercado, a pedido do Alan em 30/11/2026, com os 15 papéis. Nada foi instalado nem ativado. -->

# Avaliação da Central e pesquisa de mercado (30/11/2026)

[← Índice da documentação](../README.md) · Requisitos: [central/requisitos.md](../central/requisitos.md) · Decisões: ADRs [0026](../adr/0026-minha-amtech-v2-padroes-de-plataforma-de-ensino.md), [0027](../adr/0027-central-sem-notebook-casca-e-materiais.md), [0028](../adr/0028-marca-amtech-e-mapa-de-requisitos-da-central.md), [0029](../adr/0029-mineracao-dos-seus-arquivos-e-garimpo-de-codigo.md)

**Pedido:** achar as falhas e lacunas da Central que atrapalhariam a qualidade dos seus serviços, conteúdos e do que você faz nela,
comparando com o que o mercado já resolve. **Resposta curta:** a Central cobre bem *onde* cada coisa está e *quem decide*. As quatro
lacunas que mais pesam na qualidade são: **perguntar aos seus materiais com citação**, **portão de qualidade antes de publicar**,
**ver o que o agente fez antes de aceitar** e **login forte para o acesso de fora**.

## 1. O que o mercado faz e o que a Central tem

| Referência (pesquisada em 30/11) | O que ela acerta | Na Central hoje | Lacuna |
|---|---|---|---|
| **Homepage, Homarr, Glance** (painéis de homelab) | Status ao vivo de cada serviço e configuração em arquivo versionado | Configuração em `data/*.json` (igual); serviços só na tela técnica da v1 | Painel de saúde ao vivo no Início e no Setup |
| **Khoj, AnythingLLM, Open WebUI** (IA nos seus documentos) | Perguntar em linguagem natural aos seus arquivos, com a resposta citando arquivo e página; modelo local; automações agendadas | `just buscar` procura só nas notas do Núcleo; o Delegar entende pedidos, não responde com base nos seus materiais | **Perguntar aos seus materiais, com citação** |
| **Backstage** (portal de desenvolvedor) | Catálogo com dono de cada sistema, **scorecards** de qualidade, **modelos** para criar projeto novo, docs junto do código | Projetos fixos na tela Sistemas; ADRs e docs no repositório | Scorecard de cada repositório e modelos ("novo cliente", "novo site", "nova aula") |
| **OpenHands Agent Canvas** (cockpit de agentes) | Vários agentes em paralelo, cada passo visível, revisão das mudanças, troca entre rodar local ou numa VM | Fila, motor e saída ao vivo da v1; PR em rascunho | **Ver os passos e o diff, e parar o agente**, na própria Central |
| **msgvault, mbsync + notmuch** (e-mail local) | Arquivo completo dos e-mails no disco, com busca rápida e sem rede | Nenhum e-mail entra no setup | E-mail como fonte da varredura (seção 3) |
| **Alura, Rocketseat, DIO, Udemy, Estácio** | Trilhas, aula com sumário, desafios, agenda | Adotado na ADR 0026 | — |

## 2. Lacunas que afetam a qualidade, por prioridade

"Como" segue a triagem do setup: **montar** (usar pronto), **colar** (juntar o que existe) ou **construir**.

| # | Lacuna | Por que atrapalha a qualidade | Como | Fase |
|---|---|---|---|---|
| **P0-1** | **Perguntar aos seus materiais, com citação** | Conteúdo, aula e livro sem fonte conferida viram erro publicado; a sua regra é só fonte original | **Montar:** AnythingLLM ou Open WebUI no Ollama, lendo o texto convertido em `~/AMtech`. A Central mostra a resposta com arquivo e página, e o `fontes citar` confere cada trecho. Resposta sem citação não serve para conteúdo | depois da M1 |
| **P0-2** | **Portão de qualidade antes de publicar** (post, aula, capítulo, entrega de cliente) | Hoje cada checagem existe solta (LanguageTool, filtro de licença de imagem, `fontes citar`, ABNT); nada impede publicar sem passar por elas | **Colar:** uma lista que roda todas e só libera "Publicar" com tudo verde: citações conferidas, ortografia, licença das imagens, nenhum dado de aluno, contraste e textos alternativos, e o seu ok | A1, junto da casca |
| **P0-3** | **Ver o que o agente fez antes de aceitar** | Código e textos de IA aceitos sem revisão são a maior fonte de defeito (o Akita alerta para isso) | **Colar:** no Delegar, cada pedido mostra os passos, o diff, os testes e o custo, com os botões "parar" e "refazer" (a ideia do OpenHands, sobre a fila que já existe) | A2 |
| **P0-4** | **Login forte para o acesso de fora** | Com a caixa postal, a Central fica alcançável de outro aparelho; senha sozinha é pouco para quem aprova merge e lê o cofre | **Construir pequeno:** código de 6 dígitos (TOTP) ou passkey, além da senha | antes da caixa postal |
| P1-5 | Saúde ao vivo dos serviços | Serviço caído só aparece quando algo falha na sua frente | **Colar:** Uptime Kuma (já no perfil trabalho) e `just validar` no Início e no Setup | A1 |
| P1-6 | Agenda real | A rotina da tela é fixa; aula, entrega de cliente e prova da Licenciatura não aparecem | **Colar:** leitura do Google Agenda (só leitura) | A1 |
| P1-7 | Cliente de ponta a ponta | A aba Clientes é só texto; atrasos e propostas sem resposta se perdem | **Montar:** Twenty (CRM), Documenso (assinatura), Invoice Ninja (orçamento) e Formbricks (NPS), que já estão no ecossistema, ligados numa jornada | A4 |
| P1-8 | Revisão da semana | Sem número toda semana, não dá para saber se o setup gera renda (papel Growth) | **Construir pequeno:** tela de domingo com horas (ActivityWatch), vendas, estudo, conteúdo publicado e custo | A4 |
| P1-9 | Scorecard e modelos (Backstage) | Repositório sem CI, testes ou licença passa despercebido; projeto novo começa do zero | **Colar:** nota por repositório a partir do `repos.json`, CI e Dependabot, e modelos que a esteira já usa | A5 |
| P2-10 | Central de avisos e uso sem internet | Aviso espalhado (ntfy, e-mail, tela); no celular sem sinal, nada aparece | Avisos num lugar só e o último retrato guardado no PWA | A6 |
| P2-11 | Ajuda e primeiro uso | Quando professores e alunos usarem o Professor e o Recrutador, vão precisar de guia | Tour curto e ajuda por tela | depois |

**Decisão sua:** as P0 entram nas fases indicadas? Este documento só propõe; nada muda no plano sem o seu ok.

## 3. O setup consegue ler tudo seu? Sim, com limites

| Fonte | Como | Limites honestos | Fase |
|---|---|---|---|
| Arquivos do notebook | `acervo` agendado (ADR 0029) | — | M1 |
| HD externo e pendrives | O mesmo, quando ligados | Só lê o que estiver conectado na hora | M1 |
| **Celular e outros aparelhos** | Syncthing, só nas pastas que você escolher (Fotos, Documentos, Downloads) | No Android funciona bem. No iPhone o Syncthing não tem app oficial, então é limitado; o caminho lá é o Drive. O setup nunca lê o celular inteiro | M1 |
| **Google Drive** | rclone só leitura (ADR 0029) | Primeira leitura demorada; arquivo do Google Docs é exportado para DOCX ou PDF | M2 |
| **E-mails pessoais (Gmail)** | Arquivo local com **mbsync + notmuch** (maduros), com senha de app ou OAuth; o msgvault é a alternativa com busca e MCP, ainda alfa | A primeira sincronização baixa gigabytes. O msgvault tem um comando que **apaga** e-mails no Gmail: nunca entra na allowlist. E-mails têm dados de terceiros (clientes, pais, alunos), então ficam só no notebook, nunca em IA na nuvem | M3 |
| **E-mail da escola** | Só se a escola permitir | Conta institucional: o administrador pode bloquear senha de app e acesso por apps de terceiros. Tem dado de aluno, então a sugestão é **ficar fora** ou entrar só pelo assunto e pela data | M3 (decisão sua) |
| **GitHub** | `gh` com token só leitura: todos os seus repositórios (já listados em `data/repos.json`), issues, PRs e gists; as estrelas viram referências para o garimpo | Repositório de terceiros só os públicos, pelo garimpo (G1) | M4 |

**"Pegar tudo o que é útil e planejado":** cada item lido é ligado ao plano: assunto do mapa, livro, oferta, cliente ou projeto. Ele vira:
- sugestão de destino (os 7 de `data/materiais.json`);
- pendência ("e-mail de cliente sem resposta há 5 dias", "prazo da Licenciatura na sexta") em "Para você decidir".

Nada é movido, respondido ou apagado sem o seu ok.

## 4. Fontes da pesquisa

- Khoj: [github.com/khoj-ai/khoj](https://github.com/khoj-ai/khoj) e [análise de 2026](https://dev.to/jovan_chan_9500711396d4e6/khoj-review-2026-your-self-hosted-ai-second-brain-28mi)
- Open WebUI × AnythingLLM: [docs.openwebui.com](https://docs.openwebui.com/alternatives/anythingllm/) e [comparação de RAG local](https://www.promptquorum.com/power-local-llm/anythingllm-vs-privategpt-vs-openwebui-rag)
- Painéis de homelab: [selfhosting.sh](https://selfhosting.sh/best/dashboards/) e [awesome-selfhosted](https://awesome-selfhosted.net/tags/personal-dashboards.html)
- Backstage: [backstage.io](https://backstage.io/docs/next/overview/technical-overview) e [portal da Spotify](https://backstage.spotify.com/docs/portal/core-features-and-plugins)
- OpenHands Agent Canvas: [openhands.dev](https://www.openhands.dev/product/agent-canvas)
- E-mail local: [msgvault](https://github.com/kenn-io/msgvault), [mbsync × API](https://cli.nylas.com/guides/nylas-vs-mbsync) e [notmuch](https://docs.neomutt.org/tutorials/notmuch-setup.html)
- Acesso ao Gmail por apps: [Google Workspace: OAuth](https://knowledge.workspace.google.com/admin/sync/transition-from-less-secure-apps-to-oauth?hl=en) e [mudanças no Gmail](https://support.google.com/mail/answer/17101213?hl=en)
