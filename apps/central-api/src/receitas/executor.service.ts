// Executor da Central (ADR 0023, mantida na ADR 0031, N4): roda uma receita do just como lista de argumentos, sem shell,
// com ambiente mínimo e tempo limite. A saída fica em memória (para a tela ao vivo) e vai cortada para central_execucoes no fim.
// Segredos do processo do motor (token do Telegram, chaves de API, GH_TOKEN, a URL do banco) não passam para a receita.
import { type ChildProcess, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Inject, Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import { tokenAleatorio } from "../seguranca/cripto.js";
import { AuditoriaService } from "../seguranca/auditoria.service.js";
import { raizDoRepositorio } from "./allowlist.js";

const ANSI = /\x1b\[[0-9;?]*[A-Za-z]/g;
export const SAIDA_MAX = 20_000;
export const LINHAS_MAX = 5_000;
/** Depois que a receita termina, quanto tempo a saída ainda pode ficar aberta (um filho que escapou não segura a tela). */
export const ESPERA_SAIDA_MS = 2_000;
// Só o que as receitas precisam para funcionar no WSL; nada de token, chave, senha ou URL de banco.
export const AMBIENTE_PERMITIDO = [
  "PATH", "HOME", "USER", "LOGNAME", "LANG", "LC_ALL", "TZ", "SHELL", "XDG_RUNTIME_DIR", "DBUS_SESSION_BUS_ADDRESS",
  "WSL_DISTRO_NAME", "WSL_INTEROP", "WSLENV", "NUCLEO_DB", "FILA_DIR", "AMTECH_DEV", "DOCKER_HOST",
];

export function ambienteMinimo(origem: NodeJS.ProcessEnv = process.env): Record<string, string> {
  const amb: Record<string, string> = {};
  for (const k of AMBIENTE_PERMITIDO) if (origem[k] !== undefined) amb[k] = origem[k]!;
  Object.assign(amb, { TERM: "dumb", NO_COLOR: "1", AMTECH_CENTRAL: "1" });
  amb.PATH ??= "/usr/local/bin:/usr/bin:/bin";
  return amb;
}

export class Execucao {
  linhas: string[] = [];
  descartadas = 0;
  fim = false;
  codigo: number | null = null;
  morta = false;
  constructor(readonly id: string, readonly receita: string) {}

  anotar(linha: string): void {
    this.linhas.push(linha);
    if (this.linhas.length > LINHAS_MAX) {
      const corte = this.linhas.length - LINHAS_MAX;
      this.linhas.splice(0, corte);
      this.descartadas += corte;
    }
  }
}

export type Contexto = { nivel: string; organizacao_id: number; usuario_id: number | null; origem: string; timeout?: number; python?: string };
export class ErroExecutor extends Error {}

@Injectable()
export class ExecutorService {
  /** Trocado nos testes por um just falso. */
  comandoJust: string[] = process.env.CENTRAL_JUST ? [process.env.CENTRAL_JUST] : ["just"];
  maxSimultaneas = 4;
  avisar: ((texto: string) => void) | null = avisarTelegram;
  private readonly vivas = new Map<string, Execucao>();

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditoriaService) private readonly auditoria: AuditoriaService,
  ) {}

  emAndamento(): number {
    return [...this.vivas.values()].filter((e) => !e.fim).length;
  }

  /** Confere ANTES de gastar uma aprovação ou um plano: há vaga para todas estas receitas agora? */
  semVaga(receitas: string[]): string | null {
    const ativas = [...this.vivas.values()].filter((e) => !e.fim).map((e) => e.receita);
    if (ativas.length + receitas.length > this.maxSimultaneas) {
      return `já há ${ativas.length} receita(s) rodando; espere uma terminar e tente de novo (nada foi gasto)`;
    }
    const repetida = receitas.find((r) => ativas.includes(r)) ?? receitas.find((r, i) => receitas.indexOf(r) !== i);
    return repetida ? `'${repetida}' já está rodando; espere terminar e tente de novo (nada foi gasto)` : null;
  }

  async iniciar(receita: string, args: string[], c: Contexto): Promise<string> {
    // A reserva da vaga é síncrona (sem await no meio): dois pedidos ao mesmo tempo não passam juntos.
    const ativas = [...this.vivas.values()].filter((e) => !e.fim);
    if (ativas.length >= this.maxSimultaneas) throw new ErroExecutor(`já há ${ativas.length} receitas rodando; espere uma terminar`);
    if (ativas.some((e) => e.receita === receita)) throw new ErroExecutor(`'${receita}' já está rodando`);
    const ex = new Execucao(tokenAleatorio(9), receita);
    this.vivas.set(ex.id, ex);
    const terminadas = [...this.vivas.values()].filter((e) => e.fim);
    for (const velha of terminadas.slice(0, Math.max(0, terminadas.length - 50))) this.vivas.delete(velha.id);
    try {
      await this.prisma.execucao.create({
        data: { id: ex.id, organizacao_id: c.organizacao_id, usuario_id: c.usuario_id, receita, args, nivel: c.nivel, origem: c.origem, inicio: new Date() },
      });
      await this.auditoria.auditar("receita.inicio", {
        origem: c.origem, organizacao_id: c.organizacao_id, usuario_id: c.usuario_id, alvo: `${receita} ${JSON.stringify(args)}`, nivel: c.nivel,
      });
    } catch (e) {
      this.vivas.delete(ex.id);
      throw e;
    }
    if (c.python) void this.rodarPython(ex, args, c);
    else this.rodarJust(ex, args, c);
    return ex.id;
  }

  private rodarJust(ex: Execucao, args: string[], c: Contexto): void {
    const raiz = raizDoRepositorio();
    const [prog, ...antes] = this.comandoJust;
    const cmd = [...antes, "--justfile", join(raiz, "justfile"), "--working-directory", raiz, ex.receita, ...args];
    const inicio = performance.now();
    let proc: ChildProcess;
    try {
      // detached: a receita vira líder de um grupo próprio, para o tempo esgotado parar o grupo inteiro.
      proc = spawn(prog, cmd, { cwd: raiz, env: ambienteMinimo(), stdio: ["ignore", "pipe", "pipe"], shell: false, detached: true });
    } catch (e) {
      ex.anotar(`Não consegui rodar o just: ${(e as Error).message}`);
      void this.terminar(ex, 127, c);
      return;
    }
    let resto = "";
    const ler = (bloco: Buffer) => {
      resto += bloco.toString("utf8");
      const linhas = resto.split("\n");
      resto = linhas.pop() ?? "";
      for (const l of linhas) ex.anotar(l.replace(/\r$/, "").replace(ANSI, ""));
    };
    proc.stdout!.on("data", ler);
    proc.stderr!.on("data", ler);
    const relogio = setTimeout(() => {
      ex.anotar(`— tempo esgotado (${c.timeout ?? 900} s): parando`);
      ex.morta = true;
      try {
        process.kill(-proc.pid!, "SIGTERM");
      } catch {
        proc.kill("SIGKILL");
      }
    }, (c.timeout ?? 900) * 1000);
    let encerrado = false;
    const encerrar = (codigo: number) => {
      if (encerrado) return;
      encerrado = true;
      clearTimeout(relogio);
      proc.stdout!.destroy();
      proc.stderr!.destroy();
      if (resto) ex.anotar(resto.replace(ANSI, ""));
      ex.anotar(`— terminou em ${((performance.now() - inicio) / 1000).toFixed(1)} s, código ${codigo}`);
      void this.terminar(ex, codigo, c);
    };
    proc.on("error", (e) => {
      ex.anotar(`Não consegui rodar o just: ${e.message}`);
      clearTimeout(relogio);
      encerrado = true;
      void this.terminar(ex, 127, c);
    });
    proc.on("exit", (codigo, sinal) => {
      const final = codigo ?? (sinal ? -({ SIGTERM: 15, SIGKILL: 9, SIGINT: 2 }[sinal as string] ?? 1) : -1);
      // A saída pode fechar logo (normal) ou ficar presa num filho que escapou do grupo: no máximo 2 s de espera.
      let fechadas = 0;
      const fechou = () => ++fechadas === 2 && encerrar(final);
      proc.stdout!.once("close", fechou);
      proc.stderr!.once("close", fechou);
      if (proc.stdout!.closed) fechou();
      if (proc.stderr!.closed) fechou();
      setTimeout(() => encerrar(final), ESPERA_SAIDA_MS).unref();
    });
  }

  private async rodarPython(ex: Execucao, args: string[], c: Contexto): Promise<void> {
    if (c.python !== "fila.adicionar") {
      ex.anotar(`Falhou: ação Python desconhecida: ${c.python}`);
      return this.terminar(ex, 1, c);
    }
    const script =
      "import json, sys; sys.path.insert(0, 'tools/remoto'); import fila; i = fila.adicionar(sys.argv[1]); print(json.dumps({'id': i['id'], 'repo': i['repo']}))";
    const proc = spawn("python3", ["-I", "-c", script, args[0] ?? ""], { cwd: raizDoRepositorio(), env: ambienteMinimo(), stdio: ["ignore", "pipe", "pipe"] });
    let saida = "", erro = "";
    proc.stdout.on("data", (b: Buffer) => (saida += b.toString("utf8")));
    proc.stderr.on("data", (b: Buffer) => (erro += b.toString("utf8")));
    const codigo: number = await new Promise((ok) => {
      proc.on("error", () => ok(127));
      proc.on("close", (cod) => ok(cod ?? 1));
    });
    if (codigo === 0) {
      try {
        const item = JSON.parse(saida.trim().split("\n").pop() ?? "{}");
        ex.anotar(`Na fila: ${item.id} (${item.repo}). O resultado volta como PR em rascunho.`);
      } catch {
        ex.anotar("Na fila. O resultado volta como PR em rascunho.");
      }
    } else {
      ex.anotar(`Falhou: ${erro.trim().split("\n").pop() || `código ${codigo}`}`);
    }
    return this.terminar(ex, codigo === 0 ? 0 : 1, c);
  }

  private async terminar(ex: Execucao, codigo: number, c: Contexto): Promise<void> {
    let saida = (ex.descartadas ? `… (${ex.descartadas} linhas do começo descartadas) …\n` : "") + ex.linhas.join("\n");
    if (saida.length > SAIDA_MAX) saida = saida.slice(0, SAIDA_MAX / 2) + "\n… (cortado) …\n" + saida.slice(-SAIDA_MAX / 2);
    try {
      await this.prisma.execucao.update({ where: { id: ex.id }, data: { fim: new Date(), codigo, saida: saida.toWellFormed() } });
      await this.auditoria.auditar("receita.fim", {
        origem: c.origem, organizacao_id: c.organizacao_id, usuario_id: c.usuario_id, alvo: ex.receita, nivel: c.nivel, resultado: `código ${codigo}`,
      });
    } finally {
      ex.codigo = codigo;
      ex.fim = true;
    }
    if (this.avisar && (c.nivel === "avisa" || codigo !== 0)) {
      try {
        this.avisar(`Central: ${ex.receita} ${codigo === 0 ? "ok" : `FALHOU (código ${codigo})`}`);
      } catch {
        // aviso nunca derruba a execução
      }
    }
  }

  /** desde = posição absoluta já entregue à tela. [linhas novas, terminou, código, nova posição]; null se não está mais na memória. */
  ler(id: string, desde: number): [string[], boolean, number | null, number] | null {
    const ex = this.vivas.get(id);
    if (!ex) return null;
    const linhas = [...ex.linhas];
    return [linhas.slice(Math.max(0, desde - ex.descartadas)), ex.fim, ex.codigo, ex.descartadas + linhas.length];
  }
}

/** Usa o bot que já existe (tools/remoto/bot.py --avisar). Sem telegram.env, não faz nada. */
export function avisarTelegram(texto: string): void {
  if (!existsSync(join(homedir(), ".config", "amtech", "telegram.env"))) return;
  const p = spawn("python3", [join(raizDoRepositorio(), "tools", "remoto", "bot.py"), "--avisar", texto.slice(0, 500)], {
    stdio: "ignore",
    timeout: 30_000,
  });
  p.on("error", () => undefined);
}
