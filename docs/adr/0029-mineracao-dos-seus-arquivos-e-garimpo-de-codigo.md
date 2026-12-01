# 0029 · Mineração: o setup varre seus arquivos e o Drive sozinho e garimpa código aberto no GitHub

- **Status:** aceita ao juntar o PR (pedido do Alan em 30/11/2026)
- **Data:** 2026-11-30
- **Rever em:** depois da fase M1, junto com a ADR 0027

## Contexto

O Alan quer que os materiais entrem também **sem ele mandar um por um**: o setup vasculha os arquivos do notebook e o Google Drive,
minera tudo e propõe o destino. Também quer que o setup use **código aberto de terceiros no GitHub** (o garimpo).

O repositório já tem quase tudo, mas nada roda sozinho:

- o `acervo` lê uma pasta sem alterar nada, tira cópias repetidas por SHA-256 e separa pessoal, terceiros, escola e seu;
- as `fontes` convertem PDF, DOCX, EPUB, áudio e vídeo (docling, pandoc, Whisper) e confirmam citações letra por letra;
- a ADR 0027 criou o `just guardar` e os 7 destinos em `data/materiais.json`;
- o **garimpo** está desenhado na fase 2 do Núcleo (`docs/nucleo/README.md`, ADR 0009) e nas checagens de `docs/ia/motor/05-qualidade-e-seguranca.md`,
  mas o próprio Núcleo registra "garimpo de código: não existe".

## Decisões

### 1. Varredura automática: o setup procura, você decide

| | Como funciona |
|---|---|
| **De onde** | As fontes de `data/materiais.json` → `varredura`: Documentos, Área de trabalho e Downloads do Windows; o Google Drive; o HD externo e os pendrives quando estiverem ligados; a pasta Entrada do Syncthing |
| **Quando** | Toda noite, **depois do backup** (23h15), e quando você pedir (`just minerar`). Só arquivos novos ou mudados, pelo catálogo de hashes do `acervo` |
| **O que faz** | Converte para texto (as ferramentas das `fontes`), classifica pelas regras do `acervo` e sugere um destino de `data/materiais.json`. **Nunca altera, move ou apaga a origem** |
| **O que você vê** | Um lote em "Para você decidir", por exemplo "38 arquivos novos: 14 estudo, 6 aulas (2 com alerta de aluno), 3 pessoais não convertidos". Você aprova o lote, ajusta um item ou recusa. Só então o `guardar` copia para `~/AMtech` |
| **Quem classifica** | Primeiro as regras (0 tokens). Na dúvida, a IA **local** (Ollama, R$ 0). A varredura **nunca** manda conteúdo para IA na nuvem |

- **Drive:** o `rclone` com escopo **somente leitura** (`drive.readonly`), autorizado por você uma vez no navegador. O token fica no
  `rclone.conf` cifrado, com a senha guardada no KeePassXC. O rclone baixa só os arquivos novos para uma pasta temporária, converte e
  **apaga a cópia**, ficando só o texto convertido e o hash. Arquivo que você aprovar para guardar é baixado de novo para o destino.
  Assim o Drive inteiro não ocupa o SSD.
- **O que nunca é convertido:** o que o `acervo` marca como pessoal (contracheque, extrato, IRPF, documentos) e o que tem CPF, e-mail
  ou telefone de aluno. Esses arquivos aparecem no lote só pelo nome, para você decidir.
- **Curso pago e livro de terceiros** (reconhecidos por ISBN, "direitos reservados" ou plataforma no nome) vão para o destino como
  referência, **sem** conversão para IA (regra "Nunca").

### 1b. E-mails e GitHub (acrescentado depois da avaliação de 30/11)

- **M3 · e-mails:** os e-mails pessoais (Gmail) viram um arquivo local com **mbsync + notmuch**, só leitura, com senha de app ou OAuth guardada no KeePassXC. Anexos e e-mails úteis entram no mesmo lote de decisões.
  - O **msgvault** fica como alternativa (busca e MCP prontos), mas é alfa e tem um comando que apaga e-mails no Gmail: esse comando nunca entra na allowlist.
  - O **e-mail da escola fica fora** até você decidir, porque tem dado de aluno e o administrador pode bloquear o acesso.
  - E-mail nunca vai para IA na nuvem.
- **M4 · GitHub:** o `gh`, com token só leitura, lê os seus repositórios (`data/repos.json`), issues, PRs e gists. As estrelas viram referências para o garimpo.
- Avaliação completa e limites de cada fonte: [docs/avaliacao/2026-11-30-central-mercado.md](../avaliacao/2026-11-30-central-mercado.md).

### 2. Garimpo de código aberto: a fase 2 do Núcleo, em duas etapas

| Etapa | O que entrega | Nível |
|---|---|---|
| **G1 · Buscar e julgar** | `just garimpar "parser de NFC-e em TypeScript"`: busca no GitHub (API, token só de leitura de repositórios públicos), no grep.app e na base do Núcleo; dá nota pelos 5 indicadores (commit em 6 meses, licença MIT/Apache/BSD, poucas dependências, tipagem forte, sem vulnerabilidade conhecida no OSV) e grava o relatório no Núcleo. **Não clona nada** | roda direto |
| **G2 · Testar e propor** | O candidato escolhido é clonado num container **Podman sem internet e sem as suas chaves**; o tree-sitter recorta só o necessário; o agente escreve os testes; Syft (SBOM), ScanCode (licença), OSV-Scanner e Trivy (vulnerabilidades), Semgrep (análise estática) e gitleaks rodam no isolamento. Passou, vira **PR em rascunho** com o código em `src/lib/vendor/`, a licença e a origem | o PR pede o seu ok; o merge é sempre seu |

- **Licença decide o uso:** MIT, Apache e BSD podem entrar em produto, com o aviso de licença. GPL e AGPL servem **só para estudo** (o ScanCode barra no produto). Sem licença não entra em lugar nenhum.
- **Também para estudo:** a mesma busca acha documentação e exemplos com licença aberta, que vão para `data/fontes.json` e alimentam os artigos e laboratórios (ADR 0026).
- **Repositório privado de terceiros** e qualquer coisa atrás de login ficam fora; nada de código de cliente sai do isolamento.

### 3. Ferramentas novas no registro

`rclone`, `syft` e `osv-scanner` (pelo mise) e `semgrep` e `scancode-toolkit` (pelo uv) entram em `data/ferramentas.json`, no perfil sempre,
não obrigatórias. Todas são de código aberto.

### 4. Ordem (proposta, um PR por etapa)

A0 (tokens da marca) → **M1** (varredura das pastas locais + `guardar` de estudo e editora) → **G1** (buscar e julgar) → A1 (casca) →
**M2** (Drive pelo rclone) → **G2** (testar e propor) → caixa postal.

O garimpo vem cedo porque a ADR 0009 já o adiantou ("é o que o Alan mais quer usar"). O Drive vem depois da varredura local, porque usa a mesma máquina, com um passo a mais de autorização.

## Consequências

- Duas receitas novas na allowlist quando forem construídas: `minerar` (avisa) e `garimpar` (automático na G1). Cada uma ganha tela em `data/central-telas.json`, ou o `just check` falha (ADR 0028).
- A varredura entra no `just validar` (última rodada com menos de 2 dias) e no resumo da manhã quando falhar.
- O primeiro lote vai ser grande (tudo que já existe). Ele sai em partes de 200 arquivos, para não virar uma lista impossível de revisar.

## Alternativas descartadas

- **Mover e organizar sozinho, sem o seu ok:** um erro de classificação apagaria a organização que você já tem, ou exporia material pessoal.
- **Conector do Google pelo Claude:** gastaria créditos a cada varredura e mandaria seus arquivos para a nuvem; o rclone roda no notebook e de graça.
- **Google Takeout como caminho principal:** funciona (o `acervo` já lê), mas é manual e pesado; fica como plano B do Drive.
- **Copiar repositórios inteiros de terceiros para dentro dos projetos:** traz dependências, licença e vulnerabilidades junto; o garimpo recorta só o que foi pedido e testa.
