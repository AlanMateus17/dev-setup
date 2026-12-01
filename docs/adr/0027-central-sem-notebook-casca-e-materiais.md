# 0027 · Central sem o notebook ligado, casca com menu opcional, conteúdo num formato só e entrada única de materiais

- **Status:** aceita ao juntar o PR (pedido do Alan em 30/11/2026, depois da revisão honesta do protótipo da ADR 0026)
- **Data:** 2026-11-30
- **Rever em:** depois da fase A1, junto com as ADRs 0023, 0024 e 0026

## Contexto

Revisando o protótipo da [ADR 0026](0026-minha-amtech-v2-padroes-de-plataforma-de-ensino.md), quatro problemas apareceram, mais um pedido novo:

1. O Alan quer abrir a Central **de qualquer lugar, sem deixar o notebook ligado 24 h**, mas a ADR 0023 a põe no notebook.
2. O protótipo é um painel com 6 destinos fixos; o setup foi pensado como um Jarvis, em que você pede e ele resolve. O Alan quer
   **poder ligar e desligar o menu fixo quando quiser**.
3. Videoaula, artigo e laboratório são o que o Instituto AMS também vai precisar: feitos dentro da Central, seriam construídos duas vezes.
4. O `app.js` do protótipo monta ~500 linhas de HTML em texto; isso não aguenta um sistema com usuários e permissões.
5. **Pedido novo:** alimentar o setup com **todos os materiais pessoais**: estudo, sites e sistemas para clientes, aulas, conteúdos
   virtuais, referências e cursos para os livros, e o que mais vier.

O repositório já tem quase todas as peças do item 5: o `acervo` lê e classifica pastas sem alterar nada, as `fontes` guardam o material original
fora do Git e confirmam citações letra por letra, a `biblioteca` registra as leituras, o Paperless (perfil laboratório) arquiva
documentos, o Syncthing (perfil sempre) sincroniza o celular e o `~/AMtech` inteiro já entra no backup diário. **O que falta é uma porta só.**

## Decisões

### 1. Caixa postal: a parte que fica ligada 24 h não executa nada

| | **Caixa postal** (sempre ligada) | **Notebook** (quando ligado) |
|---|---|---|
| Onde | VM Always Free da Oracle (ADR 0005 e 0014), **só pelo Tailscale**, sem porta aberta na internet | Como hoje: `127.0.0.1:8700` + Tailscale |
| O que tem | O último retrato do setup que o notebook enviou (resumo, pendências, progresso), a fila de pedidos e a lista "Para você decidir" | Tudo: allowlist, execução, cofre, banco, materiais |
| O que você faz nela | Ver como as coisas estão, pedir em português, aprovar ou recusar | Tudo o que a Central v1 já faz |
| O que **nunca** vai para lá | Cofre e senhas, materiais, dados de aluno e de cliente, chaves de API, execução de qualquer comando | — |

- **O notebook busca a caixa, nunca o contrário.** Quando liga (e a cada 5 minutos), ele envia o retrato e traz pedidos e aprovações.
  Nada de fora abre conexão no notebook. As mensagens vão assinadas com HMAC, numa chave que fica em cada ponta e nunca no Git.
- **A aprovação vale de novo no notebook.** A allowlist é conferida outra vez na hora de executar, e o prazo também, como na ADR 0023.
  Pela caixa postal só se aprova o que já tem `celular: true` em `data/central.json`; o merge (`aprovar N`) continua exigindo digitar o número.
- **Risco honesto:** quem tomar a VM consegue pôr pedidos na fila e ver o retrato. Não consegue executar nada fora da allowlist nem ler o cofre.
  O retrato leva só contagens e títulos, nunca conteúdo de material nem nome de aluno.
- **Custo:** R$ 0 na Oracle Always Free. A Oracle pode recuperar instância grátis ociosa (confira a regra atual na página dela); se isso
  acontecer, ou quando uma renda pagar, vai para a Hostinger KVM 2, como já decidido na ADR 0014.
- **Pré-requisito do Alan:** criar a conta da Oracle. Hoje nenhuma conta de nuvem está ativa. Até lá, a Central continua só no notebook.
- **Ligar o notebook à distância** (Wake-on-LAN) não entra: no Wi-Fi de notebook falha com frequência. O que precisa rodar espera o notebook ligar.

### 2. Casca: a conversa no centro e o menu fixo quando você quiser

- **Menu fixo ligado** (padrão): trilho lateral no notebook e barra inferior no celular, como no protótipo da ADR 0026.
- **Menu fixo desligado:** a tela fica só com a caixa de pedido, "Para você decidir" e "Continuar"; as outras telas aparecem como
  resposta ao que você pede, ou pelo botão Menu e pelo Ctrl K. Um botão no topo troca o modo a qualquer momento.
- A escolha é **por usuário e por aparelho** (o celular pode ficar sem menu e o notebook com menu): na Central de verdade, numa tabela
  `central_preferencias` (migração numerada, no backup); no protótipo, no armazenamento do navegador.

### 3. Conteúdo de estudo num formato só, lido pela Central e pelo Instituto

| Tipo | Onde fica (fonte única) | No Git? |
|---|---|---|
| Artigo do assunto | `mapa-de-estudo/assuntos/ID.md` (o seu texto, com trechos confirmados pelo `fontes citar`) | Sim, no repositório do mapa (privado) |
| Laboratório | `data/laboratorios.json` (ADR 0026, decisão 7) | Sim |
| Videoaula sua | `~/AMtech/midia/videoaulas/ID/` (vídeo + legenda `.vtt`) e um índice gerado ali mesmo | **Não**: arquivo grande e pessoal; vai para o backup |

- A **Central** tem só um player simples (vídeo, artigo convertido de Markdown, laboratório) e registra o **seu** progresso.
- A **experiência completa de curso** (correção de exercícios, turmas, certificados) fica **só no Instituto AMS**, que recebe o conteúdo por PR em rascunho com o seu ok (ADR 0024). O que é compartilhado é o formato do conteúdo, não o código.

### 4. Templates no servidor, ainda sem build

As telas da Central passam a usar templates **Jinja2** (o FastAPI já suporta) com componentes reaproveitáveis (cartão, lista, aula, decisão). O JavaScript continua só de arquivo e pequeno (CSP da ADR 0023). Isso substitui o HTML montado em texto de `telas.py` e do protótipo, aos poucos, a partir da fase A1. Dependência nova: `jinja2`, versão fixa no `requirements.txt` da Central.

### 5. Entrada única de materiais: `just guardar`

Uma porta só para tudo que você quiser pôr no setup: `just guardar CAMINHO` no terminal, a ação "Guardar material" na Central, ou
soltar o arquivo na pasta **Entrada** do Syncthing no celular (chega ao notebook quando ele estiver ligado, **sem passar por nuvem**).

O `guardar` **não decide sozinho o que é sigiloso:** usa as regras do `acervo` para sugerir o destino, mostra a sugestão e só move com o seu
ok. A pasta de origem nunca é alterada. Os destinos ficam em **`data/materiais.json`** (fonte única, conferida por teste):

| Destino | Exemplos | Pasta | Vai para IA na nuvem? |
|---|---|---|---|
| Estudo | livros que você tem, faculdade, documentação oficial, transcrições | `~/AMtech/estudo` (já é das `fontes`) | Só trecho curto citado; livro inteiro nunca |
| Curso que você assina | Alura, Udemy, Rocketseat, DIO | `~/AMtech/cursos` | **Nunca**: só nome, módulo, link, certificado e as **suas** notas |
| Aulas da escola | planos, slides, provas | `~/AMtech/aulas` | Só depois da limpeza de dados de aluno; nome, nota, foto e voz nunca |
| Seus conteúdos | videoaulas, artigos, posts, roteiros | `~/AMtech/midia` | Sim, é seu |
| Livros da Editora | referências, trechos citados, cursos que embasam cada livro | `~/AMtech/editora` | Só trecho curto citado, com a fonte |
| Clientes | briefing, contrato, material do cliente, entregas | `~/AMtech/clientes/<cliente>` | Só com termo assinado que permita; senhas e acessos vão para o KeePassXC |
| Pessoal | documentos, contracheques, extratos | `~/AMtech/pessoal` | **Nunca**; o `acervo` já não converte |

- Tudo fica em `~/AMtech`, que **já está no backup diário** e fora do Git. O `fontes conferir` (no `just check`) passa a cobrir todos os destinos.
- Cada material guardado vira **uma linha no `nucleo.db`** (tipo, destino, hash, assuntos, cliente, data), que é o que a busca, o Professor,
  a Editora e o Delegar consultam. O conteúdo não vai para o banco.
- **Também sem você mandar:** a varredura noturna das pastas e do Drive propõe lotes para o mesmo `guardar` ([ADR 0029](0029-mineracao-dos-seus-arquivos-e-garimpo-de-codigo.md)).
- **Ordem:** primeiro estudo e editora (as `fontes` já fazem quase tudo), depois aulas, clientes e mídia. Um destino por PR.

## Consequências

- O protótipo ganha o botão do menu fixo, o Início com a caixa de pedido no topo e a ação "Guardar material" lendo `data/materiais.json`.
- Fases: **A0** (tokens da marca AMTECH, pela [ADR 0028](0028-marca-amtech-e-mapa-de-requisitos-da-central.md)) → **guardar** (estudo e editora) → **A1** (casca com menu opcional, em Jinja2) → **caixa postal** (quando a conta da Oracle existir).
- A ADR 0023 continua valendo no notebook; a caixa postal é uma peça nova, que só lê e enfileira.

## Alternativas descartadas

- **Central inteira na nuvem:** levaria cofre, materiais e execução para fora do notebook; contraria a regra de Segurança.
- **Túnel do notebook para a internet** (cloudflared, bore): proibido pela ADR 0022.
- **Supabase grátis como caixa postal:** pausa o projeto depois de dias sem uso e põe o banco fora do Tailscale.
- **Upload do celular pela caixa postal:** levaria material pessoal para a nuvem; o Syncthing faz o mesmo direto entre os seus aparelhos.
- **Só menu fixo ou só conversa:** você pediu as duas, alternáveis.
