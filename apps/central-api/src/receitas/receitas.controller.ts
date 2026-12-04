// Rodar receitas, aprovar e acompanhar (ADR 0031, N4): as mesmas regras do /rodar e do /aprovar do FastAPI.
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  Res,
} from "@nestjs/common";
import type { Response } from "express";
import { PrismaService } from "../prisma/prisma.service.js";
import { AuditoriaService } from "../seguranca/auditoria.service.js";
import { type PedidoComSessao, PodeAprovar } from "../seguranca/guarda.js";
import type { SessaoAtiva } from "../seguranca/sessoes.service.js";
import { type Allowlist, carregar, ErroAllowlist, montar, NIVEIS_EXECUTAVEIS, type Nivel, visiveis } from "./allowlist.js";
import { AprovacoesService } from "./aprovacoes.service.js";
import { ErroExecutor, ExecutorService } from "./executor.service.js";
import { DecisaoSchema, ExecucaoSchema, PedidoSchema } from "./receitas.schema.js";

const ID = /^[A-Za-z0-9_-]{1,40}$/;

function pode(s: SessaoAtiva, nivel: Nivel): boolean {
  return NIVEIS_EXECUTAVEIS.indexOf(nivel) <= NIVEIS_EXECUTAVEIS.indexOf(s.nivel_max as Nivel);
}

@Controller("api")
export class ReceitasController {
  /** Lido a cada pedido: mudou o data/central.json, vale na hora (como a reconferência na aprovação exige). */
  private dados(): Allowlist {
    return carregar();
  }

  constructor(
    @Inject(ExecutorService) private readonly executor: ExecutorService,
    @Inject(AprovacoesService) private readonly aprovacoes: AprovacoesService,
    @Inject(AuditoriaService) private readonly auditoria: AuditoriaService,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  @Get("receitas")
  receitas(@Req() req: PedidoComSessao) {
    const s = req.sessao!;
    return Object.fromEntries(
      Object.entries(visiveis(this.dados())).map(([area, lista]) => [
        area,
        lista.map(({ nome, receita: r }) => ({
          nome,
          descricao: r.descricao ?? "",
          nivel: r.nivel,
          celular: !!r.celular,
          args: (r.args ?? []).map((a) => ({ nome: a.nome, obrigatorio: a.obrigatorio ?? true, tipo: a.tipo ?? "padrao" })),
          subcomandos: Object.keys(r.subcomandos ?? {}),
          opcoes: [...(r.opcoes ?? []), ...(r.opcoes_pede_ok ?? [])],
          pode_pedir: (NIVEIS_EXECUTAVEIS as readonly string[]).includes(r.nivel) && pode(s, r.nivel as Nivel),
        })),
      ]),
    );
  }

  @Post("rodar")
  async rodar(@Body() corpo: unknown, @Req() req: PedidoComSessao, @Res({ passthrough: true }) res: Response) {
    const s = req.sessao!;
    const dados = this.dados();
    const p = PedidoSchema.safeParse(corpo);
    if (!p.success) throw new BadRequestException({ erro: "Pedido fora do formato: mande receita, e se precisar campos, opcoes e subcomando." });
    const pedido = p.data;
    let args: string[], nivel: Nivel;
    try {
      [args, nivel] = montar(dados, pedido);
    } catch (e) {
      if (!(e instanceof ErroAllowlist)) throw e;
      await this.auditoria.auditar("receita.recusada", { organizacao_id: s.organizacao_id, usuario_id: s.usuario_id, alvo: pedido.receita, resultado: e.message });
      throw new BadRequestException({ erro: `Recusado: ${e.message}` });
    }
    if (!pode(s, nivel)) {
      await this.auditoria.auditar("receita.sem-permissao", { organizacao_id: s.organizacao_id, usuario_id: s.usuario_id, alvo: pedido.receita, nivel });
      throw new ForbiddenException({ erro: "O seu papel não permite isso." });
    }
    if (nivel === "pede-ok") {
      const id = await this.aprovacoes.criar(s.organizacao_id, pedido.receita, args, s.usuario_id, "web", dados.aprovacao?.validade_min ?? 30, pedido);
      await this.auditoria.auditar("aprovacao.pedida", {
        organizacao_id: s.organizacao_id, usuario_id: s.usuario_id, alvo: `${id} ${pedido.receita} ${JSON.stringify(args)}`, nivel,
      });
      res.status(202);
      return { aprovacao: id };
    }
    res.status(201);
    return { execucao: await this.iniciar(s, dados, pedido.receita, args, nivel, "web") };
  }

  private async iniciar(s: SessaoAtiva, dados: Allowlist, receita: string, args: string[], nivel: Nivel, origem: string): Promise<string> {
    const r = dados.receitas[receita];
    try {
      return await this.executor.iniciar(receita, args, {
        nivel, organizacao_id: s.organizacao_id, usuario_id: s.usuario_id, origem, timeout: Number(r.timeout ?? 900), python: r.python,
      });
    } catch (e) {
      if (e instanceof ErroExecutor) throw new ConflictException({ erro: e.message });
      throw e;
    }
  }

  @Get("aprovacoes")
  async pendentes(@Req() req: PedidoComSessao) {
    const lista = await this.aprovacoes.pendentes(req.sessao!.organizacao_id);
    const receitas = this.dados().receitas;
    return {
      pode_aprovar: req.sessao!.pode_aprovar,
      pendentes: lista.map((a) => ({
        id: a.id,
        receita: a.receita,
        // A descrição em português da allowlist: a tela (N5) mostra a primeira frase no lugar do nome técnico.
        descricao: (Object.hasOwn(receitas, a.receita) ? receitas[a.receita].descricao : undefined) ?? "",
        args: a.args,
        origem: a.origem,
        criado: a.criado,
        expira: a.expira,
      })),
    };
  }

  @PodeAprovar()
  @Post("aprovacoes/:id")
  @HttpCode(200)
  async decidir(@Param("id") id: string, @Body() corpo: unknown, @Req() req: PedidoComSessao) {
    const s = req.sessao!;
    const dados = this.dados();
    const d = DecisaoSchema.safeParse(corpo);
    if (!d.success || !ID.test(id)) throw new BadRequestException({ erro: "Mande acao: aprovar ou recusar." });
    const aprovar = d.data.acao === "aprovar";
    const atual = await this.aprovacoes.buscar(id, s.organizacao_id);
    if (!atual) throw new NotFoundException({ erro: "Aprovação não encontrada." });
    const args = atual.args as string[];
    if (aprovar) {
      const r = Object.hasOwn(dados.receitas, atual.receita) ? dados.receitas[atual.receita] : undefined;
      if (!r || !(NIVEIS_EXECUTAVEIS as readonly string[]).includes(r.nivel)) {
        throw new ConflictException({ erro: "Essa receita não pode mais rodar pela Central (allowlist mudou)." });
      }
      if (r.confirmacao_dupla && (d.data.confirmacao ?? "").trim() !== (args[0] ?? "")) {
        throw new BadRequestException({ erro: "A confirmação não bate. Nada foi feito." });
      }
      const orig = (atual.pedido ?? {}) as { campos?: Record<string, string>; opcoes?: string[]; subcomando?: string | null };
      if (Object.keys(orig).length) {
        let args2: string[];
        try {
          [args2] = montar(dados, { receita: atual.receita, ...orig });
        } catch (e) {
          if (!(e instanceof ErroAllowlist)) throw e;
          throw new ConflictException({ erro: `A allowlist mudou e este pedido não passa mais: ${e.message}. Nada foi feito.` });
        }
        if (JSON.stringify(args2) !== JSON.stringify(args)) {
          throw new ConflictException({ erro: "A allowlist mudou os argumentos deste pedido. Peça de novo. Nada foi feito." });
        }
      }
      const problema = this.executor.semVaga([atual.receita]);
      if (problema) throw new ConflictException({ erro: problema });
    }
    const decidida = await this.aprovacoes.decidir(id, s.organizacao_id, s.usuario_id, aprovar);
    if (!decidida) throw new ConflictException({ erro: "Essa aprovação já foi decidida ou expirou. Peça de novo." });
    await this.auditoria.auditar(`aprovacao.${aprovar ? "aprovada" : "recusada"}`, {
      organizacao_id: s.organizacao_id, usuario_id: s.usuario_id, alvo: `${id} ${atual.receita}`, nivel: "pede-ok",
    });
    if (!aprovar) return { ok: true };
    try {
      const execucao = await this.iniciar(s, dados, atual.receita, args, "pede-ok", "aprovacao");
      await this.aprovacoes.ligarExecucao(id, execucao);
      return { execucao };
    } catch (e) {
      await this.aprovacoes.devolver(id); // não começou: a aprovação volta para a lista
      throw e;
    }
  }

  @Get("execucoes/:id")
  async execucao(@Param("id") id: string, @Query("desde") desdeTexto: string | undefined, @Req() req: PedidoComSessao) {
    if (!ID.test(id)) throw new NotFoundException({ erro: "Execução não encontrada." });
    const x = await this.prisma.execucao.findFirst({ where: { id, organizacao_id: req.sessao!.organizacao_id } });
    if (!x) throw new NotFoundException({ erro: "Execução não encontrada." });
    const desde = Math.max(0, Number.parseInt(desdeTexto ?? "0", 10) || 0);
    const lido = this.executor.ler(id, desde);
    if (lido) {
      const [linhas, fim, codigo, nova] = lido;
      return ExecucaoSchema.parse({ id, receita: x.receita, linhas, fim, codigo, desde: nova });
    }
    // Já saiu da memória (ou o motor reiniciou): o que ficou gravado no banco.
    const todas = x.saida ? x.saida.split("\n") : [];
    return ExecucaoSchema.parse({ id, receita: x.receita, linhas: todas.slice(desde), fim: x.fim !== null, codigo: x.codigo, desde: todas.length });
  }
}
