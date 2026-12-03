// Cofre na Central (ADR 0025, mantida na ADR 0031, N4): ver e copiar segredos do cofre KeePassXC que já existe, sem guardar nada.
// - As senhas continuam só no .kdbx; o motor fala com ele pelo keepassxc-cli, com a senha mestra pela entrada padrão.
// - Desbloqueio por sessão de login e com prazo (5 a 60 min). A senha mestra fica só na memória e some ao trancar, ao sair,
//   ao vencer o prazo ou ao reiniciar o motor.
// - Cinco senhas mestras erradas trancam o cofre por 15 minutos (e, pela confirmação do celular, trancam todas as sessões).
// - Só entradas que existem no cofre podem ser lidas: nada vindo do pedido vira argumento livre.
// As mesmas regras do tools/central/cofre.py.
import { execFile, spawn } from "node:child_process";
import { accessSync, constants, existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import { Injectable } from "@nestjs/common";
import { iguaisEmTempoConstante, sha256Hex } from "../seguranca/cripto.js";
import { raizDoRepositorio } from "../receitas/allowlist.js";

export const MINUTOS_PERMITIDOS = [5, 15, 30, 60];
export const FALHAS_MAX = 5;
export const BLOQUEIO_S = 15 * 60;
export const LISTA_VALIDA_S = 120;

export type Resultado = { codigo: number; saida: string };
export type RodarCli = (cli: string, args: string[], entrada: string) => Promise<Resultado>;
export class ErroCofre extends Error {}
export class CofreTrancado extends Error {}
export class EntradaInexistente extends Error {}

type Aberto = { mestre: string; expira: number; lista: string[]; listaEm: number };

/** Roda o keepassxc-cli mandando a senha mestra pela entrada padrão: nunca na linha de comando nem na tela. */
export const rodarCli: RodarCli = (cli, args, entrada) =>
  new Promise((ok) => {
    const p = spawn(cli, args, { stdio: ["pipe", "pipe", "pipe"], shell: false });
    let saida = "";
    p.stdout.on("data", (b: Buffer) => (saida += b.toString("utf8")));
    p.stderr.on("data", () => undefined);
    p.on("error", () => ok({ codigo: 127, saida: "" }));
    p.on("close", (codigo) => ok({ codigo: codigo ?? 1, saida }));
    p.stdin.end(entrada);
  });

export function semAcento(s: string): string {
  return s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
}

function noPath(prog: string): string | null {
  for (const pasta of (process.env.PATH ?? "").split(delimiter)) {
    const c = join(pasta, prog);
    try {
      accessSync(c, constants.X_OK);
      return c;
    } catch {
      // segue procurando
    }
  }
  return null;
}

/** O mesmo lugar do senhas.caminho_cofre(): COFRE=..., o Documentos\Cofre\Cofre.kdbx do Windows, ou ~/Documents/Cofre. */
export function caminhoCofre(): string {
  if (process.env.COFRE) return process.env.COFRE;
  try {
    for (const u of readdirSync("/mnt/c/Users").sort()) {
      const c = join("/mnt/c/Users", u, "Documents", "Cofre", "Cofre.kdbx");
      if (existsSync(c)) return c;
    }
  } catch {
    // fora do WSL
  }
  return join(homedir(), "Documents", "Cofre", "Cofre.kdbx");
}

@Injectable()
export class CofreService {
  caminhoFixo: string | null = null;
  cliFixo: string | null = null;
  rodar: RodarCli = rodarCli;
  /** Relógio em segundos (monotônico); trocado nos testes. */
  agora: () => number = () => performance.now() / 1000;
  private readonly abertos = new Map<string, Aberto>();
  private falhas = 0;
  private bloqueadoAte = 0;

  caminho(): string {
    return this.caminhoFixo ?? caminhoCofre();
  }

  cli(): string | null {
    if (this.cliFixo) return this.cliFixo;
    const win = "/mnt/c/Program Files/KeePassXC/keepassxc-cli.exe";
    return noPath("keepassxc-cli") ?? (existsSync(win) ? win : null);
  }

  /** Motivo para não usar o cofre, ou null se dá para usar. */
  indisponivel(): string | null {
    if (!this.cli()) return "keepassxc-cli não encontrado. No Ubuntu: sudo apt install keepassxc";
    if (!existsSync(this.caminho())) return `Cofre não encontrado em ${this.caminho()}. Defina COFRE=caminho do .kdbx no serviço da Central.`;
    return null;
  }

  private cmd(args: string[], mestre: string): Promise<Resultado> {
    return this.rodar(this.cli()!, args, `${mestre}\n`);
  }

  private async ls(mestre: string): Promise<string[] | null> {
    const r = await this.cmd(["ls", "-q", "-R", "-f", this.caminho()], mestre);
    if (r.codigo !== 0) return null;
    return r.saida
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.endsWith("/") && !l.includes("[empty]"))
      .sort();
  }

  bloqueadoPor(): number {
    return Math.max(0, Math.floor(this.bloqueadoAte - this.agora()));
  }

  private falhou(): void {
    this.falhas += 1;
    if (this.falhas >= FALHAS_MAX) {
      this.bloqueadoAte = this.agora() + BLOQUEIO_S;
      this.falhas = 0;
    }
  }

  async abrir(token: string, mestre: string, minutos: number): Promise<void> {
    if (!MINUTOS_PERMITIDOS.includes(minutos)) throw new ErroCofre("prazo inválido");
    if (this.bloqueadoPor()) throw new ErroCofre(`muitas tentativas erradas; tente de novo em ${Math.floor(this.bloqueadoPor() / 60) + 1} min`);
    const lista = mestre ? await this.ls(mestre) : null;
    if (lista === null) {
      this.falhou();
      throw new ErroCofre("senha mestra errada (ou o cofre está aberto em outro programa)");
    }
    this.falhas = 0;
    this.abertos.set(sha256Hex(token), { mestre, expira: this.agora() + minutos * 60, lista, listaEm: this.agora() });
  }

  trancar(token: string | undefined): void {
    if (token) this.abertos.delete(sha256Hex(token));
  }

  private sessao(token: string | undefined): Aberto | null {
    if (!token) return null;
    const chave = sha256Hex(token);
    const x = this.abertos.get(chave);
    if (x && x.expira <= this.agora()) {
      this.abertos.delete(chave);
      return null;
    }
    return x ?? null;
  }

  aberto(token: string | undefined): boolean {
    return this.sessao(token) !== null;
  }

  minutosRestantes(token: string | undefined): number {
    const x = this.sessao(token);
    return x ? Math.max(1, Math.floor((x.expira - this.agora()) / 60) + 1) : 0;
  }

  /** Pelo celular, cada senha pede a senha mestra de novo: compara com a do desbloqueio, sem abrir o cofre. */
  confirmar(token: string | undefined, mestre: string): boolean {
    const x = this.sessao(token);
    if (!x || this.bloqueadoPor()) return false;
    const ok = iguaisEmTempoConstante(mestre, x.mestre);
    if (ok) this.falhas = 0;
    else {
      this.falhou();
      if (this.bloqueadoAte > this.agora()) this.abertos.clear(); // 5 erros: tranca todas as sessões
    }
    return ok;
  }

  private exigir(token: string | undefined): Aberto {
    const x = this.sessao(token);
    if (!x) throw new CofreTrancado("O cofre está trancado. Desbloqueie de novo.");
    return x;
  }

  async entradas(token: string | undefined, busca = ""): Promise<string[]> {
    const x = this.exigir(token);
    if (this.agora() - x.listaEm > LISTA_VALIDA_S) {
      const nova = await this.ls(x.mestre);
      if (nova) Object.assign(x, { lista: nova, listaEm: this.agora() });
    }
    const b = semAcento(busca.trim());
    return x.lista.filter((n) => !b || semAcento(n).includes(b));
  }

  private validar(token: string | undefined, nome: string): Aberto {
    const x = this.exigir(token);
    // nome que começa com "-" viraria opção do keepassxc-cli
    if (!x.lista.includes(nome) || nome.startsWith("-")) throw new EntradaInexistente("essa entrada não existe no cofre");
    return x;
  }

  async detalhe(token: string | undefined, nome: string) {
    const x = this.validar(token, nome);
    const uu = (await this.cmd(["show", "-q", "-a", "UserName", "-a", "URL", this.caminho(), nome], x.mestre)).saida.split("\n");
    const notas = (await this.cmd(["show", "-q", "-a", "Notes", this.caminho(), nome], x.mestre)).saida.replace(/\n+$/, "");
    const totp = await this.cmd(["show", "-q", "--totp", this.caminho(), nome], x.mestre);
    return { nome, usuario: uu[0] ?? "", url: uu[1] ?? "", tem_notas: !!notas.trim(), tem_totp: totp.codigo === 0 && /^\d+$/.test(totp.saida.trim()) };
  }

  /** campo: senha (Password), totp (código de 6 dígitos da hora) ou notas (onde ficam códigos de recuperação). */
  async segredo(token: string | undefined, nome: string, campo: string): Promise<string> {
    const x = this.validar(token, nome);
    const args =
      campo === "senha" ? ["show", "-q", "-s", "-a", "Password", this.caminho(), nome]
      : campo === "notas" ? ["show", "-q", "-a", "Notes", this.caminho(), nome]
      : campo === "totp" ? ["show", "-q", "--totp", this.caminho(), nome]
      : null;
    if (!args) throw new EntradaInexistente("campo inválido");
    const r = await this.cmd(args, x.mestre);
    if (r.codigo !== 0) throw new EntradaInexistente("não consegui ler essa entrada");
    return r.saida.replace(/\n+$/, "");
  }

  /** Os itens de docs/senhas.md (o inventário do setup, sem senha), com onde estão no cofre; trancado, no_cofre = null. */
  async oQueGuardar(token: string | undefined): Promise<Record<string, unknown>[]> {
    const itens = await inventario();
    const x = this.sessao(token);
    return itens.map((i) => ({ ...i, no_cofre: x ? noCofre(i, x.lista) : null }));
  }
}

type Item = { entrada?: string; tipo?: string; chave?: string };

/** O mesmo senhas.no_cofre() do Python. */
export function noCofre(item: Item, todas: string[]): string | null {
  if (item.entrada) return todas.includes(item.entrada) ? item.entrada : null;
  if (item.tipo === "memoria") return "(fora do cofre)";
  if (!item.chave) return null;
  return todas.find((e) => semAcento(e).includes(item.chave!)) ?? null;
}

/** O inventário continua no Python (tools/senhas/senhas.py, fonte do docs/senhas.md): o motor só lê. */
export function inventario(): Promise<Item[]> {
  const script = "import json, sys; sys.path.insert(0, 'tools/senhas'); import senhas; print(json.dumps(senhas.inventario(), ensure_ascii=False))";
  return new Promise((ok, erro) =>
    execFile("python3", ["-I", "-c", script], { cwd: raizDoRepositorio(), maxBuffer: 8 * 1024 * 1024 }, (e, saida) =>
      e ? erro(new ErroCofre("não consegui ler o inventário de senhas")) : ok(JSON.parse(saida) as Item[]),
    ),
  );
}
