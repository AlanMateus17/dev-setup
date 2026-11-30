// Escrito à mão. Protótipo navegável da Minha AMtech v2 (ADR 0026): JavaScript só de arquivo, como exige a CSP da Central.
// Catálogo (trilhas, módulos, certificações, rendas, receitas) vem de dados.js; progresso, horas e pedidos são EXEMPLO.
"use strict";
(function () {
  const D = window.DADOS;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Ícones Lucide (ISC), só os usados. Tamanhos 16, 20 e 28 (Aura).
  const ICONES = {
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    cap: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
    trend: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    code: '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    play: '<path d="M6 3l14 9-14 9z"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    chev: '<path d="m9 18 6-6-6-6"/>',
    award: '<circle cx="12" cy="8" r="6"/><path d="M15.48 12.89 17 22l-5-3-5 3 1.52-9.11"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    layers: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
    rotate: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    focus: '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    video: '<path d="m16 13 5.22 3.48a.5.5 0 0 0 .78-.42V7.87a.5.5 0 0 0-.75-.43L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
    artigo: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8M16 13H8M16 17H8"/>',
    lab: '<path d="M10 2v7.31"/><path d="M14 9.3V2"/><path d="M8.5 2h7"/><path d="M14 9.3a6.5 6.5 0 1 1-4 0"/><path d="M5.52 16h12.96"/>',
    terminal: '<path d="m4 17 6-6-6-6"/><path d="M12 19h8"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    sidebar: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
    caixa: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    fora: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  };
  const ic = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n] || ""}</svg>`;
  const pintarIcones = (r = document) => r.querySelectorAll("svg[data-i]").forEach((s) => { s.innerHTML = ICONES[s.dataset.i] || ""; s.setAttribute("aria-hidden", "true"); s.setAttribute("viewBox", "0 0 24 24"); s.removeAttribute("data-i"); });

  // ---------- Estado de EXEMPLO (no real vem do nucleo.db pela Central) ----------
  // Níveis do Professor: 0 nada · 1 viu a aula · 2 fez a prática · 3 passou na prova · 4 ensinou
  const nivel = { "0.1": 3, "0.2": 1 };
  const atual = "0.2";
  const semana = { horas: 7.5, meta: 20, sequencia: 4, dias: [3, 2, 0, 3, 1, 2, 0] };
  const decisoes = [
    { id: "d1", titulo: "Juntar o PR #53 (Minha AMtech v2)", detalhe: "Merge na main. Para confirmar, digite o número do PR.", nivel: "pede-ok", validade: 24, digitar: "53" },
    { id: "d2", titulo: "Colher o assunto 0.1 para virar aula", detalhe: "Gera plano, lista N1–N4 e cartões a partir das suas notas. Nada é publicado.", nivel: "pede-ok", validade: 18 },
    { id: "d3", titulo: "Restaurar o backup de teste", detalhe: "just validar --restaurar compara o snapshot com o SSD. Leva ~10 min.", nivel: "pede-ok", validade: 9 },
  ];
  const guardar = (k, v) => { try { localStorage.setItem("amtech-proto-" + k, JSON.stringify(v)); } catch (e) { /* armazenamento indisponível: segue em memória */ } };
  const ler = (k, padrao) => { try { const v = localStorage.getItem("amtech-proto-" + k); return v ? JSON.parse(v) : padrao; } catch (e) { return padrao; } };
  const notas = ler("notas", {});
  let menuFixo = ler("menu-fixo", true);

  // ---------- Dados derivados ----------
  const assuntos = {};
  D.trilhas.forEach((t) => t.assuntos.forEach((a) => { assuntos[a.id] = Object.assign({ trilha: t.id }, a); }));
  const nomeTrilha = (id) => (id.startsWith("H") ? "Aprofundamento " + id : "Etapa " + id);
  const liberado = (a) => a.depende.every((d) => (nivel[d] || 0) >= 3);
  const situacao = (a) => (nivel[a.id] || 0) >= 3 ? "feito" : a.id === atual ? "agora" : liberado(a) ? "livre" : "trancado";
  const progressoTrilha = (t) => Math.round((100 * t.assuntos.filter((a) => (nivel[a.id] || 0) >= 3).length) / t.assuntos.length);
  const moduloDe = (id) => D.modulos.find((m) => m.etapa === id);
  const NIVEIS = D.niveis;
  const ESTAGIO = { construcao: "construção", validacao: "validação", lancado: "lançado" };
  const estagio = (e) => ESTAGIO[e] || e;
  const MOTIVO_TRANCADO = (a) => "Abre quando você passar na prova de " + a.depende.filter((d) => (nivel[d] || 0) < 3).join(", ");

  // ---------- Navegação ----------
  const MENU = [
    { id: "inicio", nome: "Início", ic: "home" },
    { id: "delegar", nome: "Delegar", ic: "send" },
    { id: "estudar", nome: "Estudar", ic: "book" },
    { id: "ensinar", nome: "Ensinar", ic: "cap" },
    { id: "rendas", nome: "Rendas", ic: "trend" },
    { id: "sistemas", nome: "Sistemas", ic: "code" },
  ];
  function montarMenu(rota) {
    const base = rota.split("/")[0];
    const grupo = ["trilha", "aula", "lab"].includes(base) ? "estudar" : base;
    $("#nav-principal").innerHTML = MENU.map((m) => `<a class="nav" href="#${m.id}" ${m.id === grupo ? 'aria-current="page"' : ""}>${ic(m.ic)}${m.nome}</a>`).join("")
      + `<a class="nav" href="#decidir" data-decidir>${ic("bell")}Para você decidir<span class="cont">${decisoes.length}</span></a>`;
    $("#nav-rodape").innerHTML = `<a class="nav" href="#tecnico" ${grupo === "tecnico" ? 'aria-current="page"' : ""}>${ic("wrench")}Modo técnico</a>`;
    $("#barra").innerHTML = MENU.slice(0, 5).map((m) => `<a href="#${m.id}" ${m.id === grupo ? 'aria-current="page"' : ""}>${ic(m.ic)}${m.nome}</a>`).join("");
    $("#ponto-decidir").style.display = decisoes.length ? "block" : "none";
  }

  // ---------- Telas ----------
  const telas = {};

  telas.inicio = () => {
    const a = assuntos[atual]; const m = moduloDe(atual); const nv = nivel[atual] || 0;
    const h = new Date().getHours(); const saud = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
    const onda0 = D.ofertas.filter((o) => o.onda === 0);
    const caixa = `<section class="pedido-topo" aria-label="O que você quer fazer?">
        <form class="caixa-pedido" id="form-inicio"><input id="pedido-inicio" placeholder="O que você quer fazer? Ex.: guardar um material, o que estudo hoje?" aria-label="O que você quer fazer?" autocomplete="off"><button class="btn p" type="submit">${ic("send")}Pedir</button></form>
        <div class="chips">${["o que estudo hoje?", "guardar um material", "abrir rendas", "como está o backup?"].map((c) => `<button class="chip" type="button" data-chip-inicio="${esc(c)}">${esc(c)}</button>`).join("")}</div>
        <div class="resposta-inicio" id="resposta-inicio"></div></section>`;
    const heroi = `<section class="heroi" aria-labelledby="continuar">
        <div><span class="rotulo">Continue de onde parou · ${esc(nomeTrilha(a.trilha))}</span>
          <h2 id="continuar">${esc(a.id)} · ${esc(a.titulo)}</h2>
          <p>${m ? esc(m.objetivos[0] || "") : "Próximo passo: " + esc(NIVEIS[nv + 1] || "revisar")}. Bloco de 25 min.</p>
          <div class="progresso" style="margin-bottom:16px"><i style="width:${(nv / 4) * 100}%"></i></div>
          <div class="linha"><a class="btn a" href="#aula/${esc(a.id)}">${ic("play")}Continuar</a><button class="btn f" style="color:#fff" type="button" data-foco="${esc(a.id)}">${ic("focus")}Modo foco</button></div>
        </div>
        <div class="anel" style="--v:${(nv / 4) * 100}"><span>${nv}/4</span></div>
      </section>`;
    const decidir = `<section class="cartao" aria-labelledby="t-decidir"><div class="topo-c"><h2 id="t-decidir" style="margin:0">Para você decidir</h2><span class="etiqueta al">${decisoes.length}</span></div>
          <ul class="lista">${decisoes.slice(0, 2).map((d) => `<li><div class="cresce"><strong>${esc(d.titulo)}</strong><br><small>vale por ${d.validade} min</small></div></li>`).join("") || "<li>Nada esperando você.</li>"}</ul>
          <button class="btn pq" type="button" data-decidir style="margin-top:8px;width:100%">Ver e decidir</button></section>`;
    if (!menuFixo) return `<h1>${saud}, Alan</h1><p class="sub">Menu fixo desligado: peça o que quiser. O menu fica no botão ☰ e no Ctrl K.</p>
      <div class="grade" style="gap:24px">${caixa}${decidir}${heroi}</div>`;
    return `<h1>${saud}, Alan</h1><p class="sub">Uma coisa por vez. Abaixo, só o que importa agora.</p>
    <div class="grade" style="gap:24px">${caixa}
      ${heroi}
      <div class="grade g3">
        ${decidir}
        <section class="cartao" aria-labelledby="t-semana"><div class="topo-c"><h2 id="t-semana" style="margin:0">Sua semana</h2><span class="exemplo">exemplo</span></div>
          <div class="linha" style="justify-content:space-between"><span><span class="num" style="font-size:24px">${semana.horas}</span> / ${semana.meta} h</span><span class="etiqueta ac">${ic("flame", "i16")}${semana.sequencia} dias seguidos</span></div>
          <div class="progresso p" style="margin-top:8px"><i style="width:${(100 * semana.horas) / semana.meta}%"></i></div>
          <div class="dias">${["S", "T", "Q", "Q", "S", "S", "D"].map((d, i) => `<div class="dia">${d}<i class="n${semana.dias[i]}" title="${semana.dias[i]} blocos"></i></div>`).join("")}</div></section>
        <section class="cartao" aria-labelledby="t-hoje"><div class="topo-c"><h2 id="t-hoje" style="margin:0">Hoje</h2><span class="exemplo">sua rotina</span></div>
          <ul class="lista"><li>${ic("book", "i16")}<div class="cresce">6h30 · bloco de estudo</div></li><li>${ic("cap", "i16")}<div class="cresce">Escola · aulas do EMTI</div></li><li>${ic("moon", "i16")}<div class="cresce">22h30 · backup e silêncio</div></li></ul></section>
      </div>
      <section class="cartao" aria-labelledby="t-rendas"><div class="topo-c"><h2 id="t-rendas" style="margin:0">Rendas da onda 0</h2><a href="#rendas" class="btn pq f">Ver todas ${ic("chev", "i16")}</a></div>
        <div class="grade g4">${onda0.map((o) => `<div><span class="etiqueta ${o.estagio === "lancado" ? "ok" : "ne"}">${esc(estagio(o.estagio))}</span><h3 style="margin-top:8px">${esc(o.nome)}</h3><small style="color:var(--texto-2)">${esc(o.proximo).slice(0, 90)}</small></div>`).join("")}</div></section>
    </div>`;
  };

  // Estudar: o coração inspirado nas plataformas de ensino
  let abaEstudo = "jornada"; let filtroConteudo = "todos";
  telas.estudar = () => {
    const abas = [["jornada", "Minha jornada"], ["trilhas", "Trilhas"], ["conteudos", "Conteúdos"], ["revisoes", "Revisões"], ["certificacoes", "Certificações"], ["agenda", "Agenda"]];
    return `<h1>Estudar</h1><p class="sub">${D.trilhas.length} trilhas e ${Object.keys(assuntos).length} assuntos do seu mapa de estudo. Uma porta só: o próximo bloco.</p>
      <div class="abas" role="tablist">${abas.map(([id, n]) => `<button class="aba" role="tab" type="button" data-aba="${id}" aria-selected="${id === abaEstudo}">${n}</button>`).join("")}</div>
      <div role="tabpanel">${({ jornada, trilhas, conteudos, revisoes, certificacoes, agenda })[abaEstudo]()}</div>`;

    function jornada() {
      const a = assuntos[atual]; const nv = nivel[atual] || 0;
      const proximos = Object.values(assuntos).filter((x) => situacao(x) === "livre").slice(0, 4);
      return `<div class="grade g2">
        <section class="cartao"><span class="rotulo">Agora</span><h2 style="margin:4px 0">${esc(a.id)} · ${esc(a.titulo)}</h2>
          <ol class="lista" style="margin-top:8px">${NIVEIS.slice(1).map((n, i) => `<li><span class="estado ${i < nv ? "feito" : i === nv ? "agora" : "trancado"}">${i < nv ? ic("check", "i16") : i + 1}</span><div class="cresce">${esc(n[0].toUpperCase() + n.slice(1))}</div></li>`).join("")}</ol>
          <a class="btn p" href="#aula/${esc(a.id)}" style="margin-top:12px">${ic("play")}Continuar o bloco</a></section>
        <section class="cartao"><span class="rotulo">Liberados para depois</span>
          <ul class="lista" style="margin-top:8px">${proximos.map((x) => `<li><span class="estado livre">${ic("play", "i16")}</span><div class="cresce"><a href="#aula/${esc(x.id)}">${esc(x.id)} · ${esc(x.titulo)}</a><br><small>${esc(nomeTrilha(x.trilha))}</small></div></li>`).join("") || "<li>Nada liberado: passe na prova do assunto atual.</li>"}</ul>
          <p style="color:var(--texto-2);margin:12px 0 0;font-size:13px">Um assunto só abre quando você passa na prova dos que ele depende, como as trilhas da Rocketseat e da DIO.</p></section>
      </div>
      <section class="cartao" style="margin-top:16px"><div class="topo-c"><h2 style="margin:0">Níveis do Professor</h2><span class="exemplo">exemplo</span></div>
        <div class="grade g4">${[1, 2, 3, 4].map((n) => { const q = Object.values(nivel).filter((v) => v >= n).length; return `<div><span class="num" style="font-size:24px">${q}</span><br><small style="color:var(--texto-2)">${esc(NIVEIS[n])}</small></div>`; }).join("")}</div>
        <p style="margin:12px 0 0;font-size:13px;color:var(--texto-2)">“Ensinou” só vale quando você dá a aula de verdade (docs/professor/metodo.md).</p></section>`;
    }
    function trilhas() {
      return `<div class="grade g-cards">${D.trilhas.map((t) => { const p = progressoTrilha(t); const esc_ = t.assuntos.filter((a) => a.escrito).length;
        return `<a class="cartao link" href="#trilha/${esc(t.id)}"><div class="topo-c"><span class="rotulo">${esc(nomeTrilha(t.id))}</span>${p === 100 ? `<span class="etiqueta ok">${ic("award", "i16")}concluída</span>` : ""}</div>
          <h3>${esc(t.assuntos[0].titulo)}${t.assuntos.length > 1 ? " e mais " + (t.assuntos.length - 1) : ""}</h3>
          <p style="margin:4px 0 12px;color:var(--texto-2);font-size:13px">${t.assuntos.length} assuntos · ${esc_} com aula escrita</p>
          <div class="progresso"><i style="width:${p}%"></i></div><small style="color:var(--texto-2)">${p}% concluído</small></a>`; }).join("")}</div>`;
    }
    function conteudos() {
      const filtros = [["todos", "Todos"], ["video", "Videoaulas"], ["artigo", "Artigos"], ["lab", "Laboratórios"]];
      const videos = D.modulos.flatMap((m) => m.leituras.filter((x) => x.video).map((x) => ({ tipo: "video", titulo: x.titulo, sub: "Akitando · " + m.etapa + " · abre fora", href: x.url, fora: true })));
      const artigos = Object.values(assuntos).filter((a) => a.escrito || D.docs[a.id]).map((a) => ({ tipo: "artigo", titulo: a.id + " · " + a.titulo, sub: (a.escrito ? "seu texto escrito" : "por escrever") + (D.docs[a.id] ? " · " + D.docs[a.id].length + " fonte(s) oficial(is)" : ""), href: "#aula/" + a.id, passo: 2 }));
      const labs = D.laboratorios.map((l) => ({ tipo: "lab", titulo: l.titulo, sub: (l.tipo === "navegador" ? "no navegador" : "no notebook") + " · " + NIVEL_TXT[l.nivel] + " · " + l.assuntos.join(", "), href: "#lab/" + l.id }));
      const itens = [].concat(videos, artigos, labs).filter((x) => filtroConteudo === "todos" || x.tipo === filtroConteudo);
      const nomes = { video: "Videoaula", artigo: "Artigo", lab: "Laboratório" };
      return `<div class="chips" role="group" aria-label="Tipo de conteúdo" style="margin:0 0 16px">${filtros.map(([id, n]) => `<button class="chip" type="button" data-filtro="${id}" aria-pressed="${id === filtroConteudo}">${n}</button>`).join("")}</div>
        ${filtroConteudo === "video" || filtroConteudo === "todos" ? `<div class="cartao" style="margin-bottom:16px"><div class="linha">${ic("video")}<div class="cresce"><strong>Suas videoaulas: 0</strong><br><small style="color:var(--texto-2)">Gravadas por você, guardadas no notebook e no backup, nunca no Git nem em IA. Aparecem aqui e no passo Videoaula de cada assunto.</small></div></div></div>` : ""}
        <div class="grade g-cards">${itens.map((x) => `<a class="cartao link" href="${esc(x.href)}" ${x.fora ? 'target="_blank" rel="noopener noreferrer"' : (x.passo !== undefined ? `data-ir-passo="${x.passo}"` : "")}><div class="topo-c"><span class="etiqueta ${x.tipo === "lab" ? "ok" : x.tipo === "video" ? "ac" : "ne"}">${ic(x.tipo, "i16")}${nomes[x.tipo]}</span>${x.fora ? ic("fora", "i16") : ""}</div><h3>${esc(x.titulo)}</h3><small style="color:var(--texto-2)">${esc(x.sub)}</small></a>`).join("")}</div>`;
    }
    function revisoes() {
      return `<div class="grade g3"><section class="cartao"><span class="rotulo">Cartões vencidos</span><p class="num" style="font-size:32px;margin:4px 0">12</p><span class="exemplo">exemplo · Anki</span></section>
        <section class="cartao"><span class="rotulo">Erros registrados</span><p class="num" style="font-size:32px;margin:4px 0">3</p><small style="color:var(--texto-2)">viram questão da próxima prova</small></section>
        <section class="cartao"><span class="rotulo">Ficha sem consulta</span><p class="num" style="font-size:32px;margin:4px 0">1</p><small style="color:var(--texto-2)">0.1 · refazer em 7 dias</small></section></div>
        <button class="btn p" type="button" data-toast="No real: just professor revisar (automático). Abre os cartões vencidos em blocos de 10." style="margin-top:16px">${ic("rotate")}Revisar agora (10 cartões)</button>`;
    }
    function certificacoes() {
      return `<div class="grade g3">${D.certificacoes.map((t) => `<section class="cartao"><span class="rotulo">${esc(t.nome)}</span><ul class="lista" style="margin-top:8px">${t.itens.sort((a, b) => a.ordem - b.ordem).map((i) => `<li>${ic("award", "i16")}<div class="cresce">${esc(i.nome)}<br><small>${esc(i.status)}</small></div></li>`).join("")}</ul></section>`).join("")}</div>
        <p style="color:var(--texto-2);font-size:13px">Vem de data/certificacoes.json. Certificado próprio por trilha concluída fica para o Instituto (fase I4).</p>`;
    }
    function agenda() {
      const blocos = [["Seg", "noite", "Bloco profundo"], ["Ter–Sáb", "6h30", "Bloco de 25 min + revisão"], ["Qui", "manhã", "Bloco profundo"], ["Dom", "—", "Folga"]];
      return `<section class="cartao"><h2>Sua semana de estudo</h2><ul class="lista">${blocos.map(([d, h, o]) => `<li>${ic("calendar", "i16")}<div class="cresce"><strong>${d}</strong> · ${h}<br><small>${o}</small></div></li>`).join("")}</ul>
        <p style="color:var(--texto-2);font-size:13px;margin:12px 0 0">Datas da Licenciatura (provas e entregas) entram aqui pelo Google Agenda, como o calendário acadêmico da Estácio. Precisa da sua decisão de conectar.</p></section>`;
    }
  };

  telas.trilha = (id) => {
    const t = D.trilhas.find((x) => x.id === id); if (!t) return telas.estudar();
    return `<div class="migalha"><a href="#estudar">Estudar</a>${ic("chev", "i16")}<span>${esc(nomeTrilha(t.id))}</span></div>
      <h1>${esc(nomeTrilha(t.id))}</h1><p class="sub">${t.assuntos.length} assuntos, na ordem do mapa. Os trancados mostram do que dependem.</p>
      <div class="cartao" style="margin-bottom:16px"><div class="linha" style="justify-content:space-between"><strong>${progressoTrilha(t)}% concluído</strong><span class="exemplo">progresso de exemplo</span></div><div class="progresso" style="margin-top:8px"><i style="width:${progressoTrilha(t)}%"></i></div></div>
      <ol class="cartao lista" style="padding:4px 16px">${t.assuntos.map((a) => { const s = situacao(a);
        const marca = { feito: ic("check", "i16"), agora: ic("play", "i16"), livre: ic("play", "i16"), trancado: ic("lock", "i16") }[s];
        const nome = s === "trancado" ? `<span>${esc(a.id)} · ${esc(a.titulo)}</span><br><small>${esc(MOTIVO_TRANCADO(a))}</small>` : `<a href="#aula/${esc(a.id)}">${esc(a.id)} · ${esc(a.titulo)}</a><br><small>${esc(NIVEIS[nivel[a.id] || 0])}${a.escrito ? " · aula escrita" : " · aula a escrever"}</small>`;
        return `<li><span class="estado ${s}">${marca}</span><div class="cresce">${nome}</div>${s === "agora" ? '<span class="etiqueta ac">agora</span>' : ""}</li>`; }).join("")}</ol>`;
  };

  // Player da aula (padrão Udemy + método do Professor)
  let passoAtual = 0;
  const PASSOS = [
    { n: "Diagnóstico", min: 5, tipo: "diag", ic: "help" }, { n: "Videoaula", min: 25, tipo: "video", ic: "video" }, { n: "Artigo do assunto", min: 25, tipo: "artigo", ic: "artigo" },
    { n: "Laboratório", min: 30, tipo: "lab", ic: "lab" }, { n: "Exercícios N1 a N4", min: 30, tipo: "exe", ic: "target" }, { n: "Ficha sem consulta", min: 15, tipo: "ficha", ic: "pencil" },
    { n: "Prova do assunto", min: 20, tipo: "prova", ic: "award" }, { n: "Colher (vira aula e cartões)", min: 5, tipo: "colher", ic: "rotate" },
  ];
  const labsDe = (id) => D.laboratorios.filter((l) => l.assuntos.includes(id));
  const NIVEL_TXT = { automatico: "roda direto", avisa: "roda e avisa", "pede-ok": "pede seu ok" };
  telas.aula = (id) => {
    const a = assuntos[id]; if (!a) return telas.estudar();
    if (situacao(a) === "trancado") return `<div class="migalha"><a href="#estudar">Estudar</a>${ic("chev", "i16")}<a href="#trilha/${esc(a.trilha)}">${esc(nomeTrilha(a.trilha))}</a></div><div class="cartao"><span class="estado trancado">${ic("lock", "i16")}</span><h1 style="margin-top:12px">${esc(a.id)} · ${esc(a.titulo)}</h1><p>${esc(MOTIVO_TRANCADO(a))}.</p><a class="btn p" href="#aula/${esc(atual)}">Voltar ao assunto atual</a></div>`;
    const m = moduloDe(id); const p = PASSOS[passoAtual]; const nv = nivel[id] || 0;
    const feitoAte = nv >= 3 ? PASSOS.length : nv >= 2 ? 5 : nv >= 1 ? 3 : 0;
    return `<div class="migalha"><a href="#estudar">Estudar</a>${ic("chev", "i16")}<a href="#trilha/${esc(a.trilha)}">${esc(nomeTrilha(a.trilha))}</a>${ic("chev", "i16")}<span>${esc(a.id)}</span></div>
    <div class="player">
      <div>
        <section class="cartao palco">
          <div class="topo-c"><span class="rotulo">${esc(p.n)} · ${p.min} min</span><button class="btn pq" type="button" data-foco="${esc(id)}">${ic("focus", "i16")}Modo foco</button></div>
          <h1>${esc(a.id)} · ${esc(a.titulo)}</h1>
          ${conteudoPasso(p, a, m)}
          <div class="linha" style="margin-top:24px;justify-content:space-between">
            <button class="btn" type="button" data-passo="${passoAtual - 1}" ${passoAtual === 0 ? "disabled" : ""}>Anterior</button>
            <button class="btn p" type="button" data-passo="${passoAtual + 1}" ${passoAtual === PASSOS.length - 1 ? "disabled" : ""}>Próximo passo ${ic("chev", "i16")}</button>
          </div>
        </section>
        <section class="cartao notas" style="margin-top:16px"><div class="topo-c"><h2 style="margin:0">${ic("pencil", "i16")} Suas notas deste assunto</h2><small style="color:var(--texto-2)">ficam no seu notebook</small></div>
          <label for="nota" class="rotulo">Marcadas em: ${esc(p.n)}</label>
          <textarea id="nota" data-nota="${esc(id)}" placeholder="Escreva com as suas palavras. No real, vai para o Obsidian pelo fechar.">${esc(notas[id] || "")}</textarea></section>
      </div>
      <aside class="cartao sumario" aria-label="Conteúdo do assunto"><h2>Conteúdo do assunto</h2>
        <div style="padding:0 16px 12px"><div class="progresso"><i style="width:${(100 * feitoAte) / PASSOS.length}%"></i></div><small style="color:var(--texto-2)">${feitoAte} de ${PASSOS.length} passos · ${PASSOS.reduce((s, x) => s + x.min, 0)} min</small></div>
        ${PASSOS.map((x, i) => `<button class="passo" type="button" data-passo="${i}" ${i === passoAtual ? 'aria-current="step"' : ""}><span class="estado ${i < feitoAte ? "feito" : i === passoAtual ? "agora" : "livre"}">${i < feitoAte ? ic("check", "i16") : ic(x.ic, "i16")}</span><span>${esc(x.n)}<small>${x.min} min</small></span></button>`).join("")}
      </aside>
    </div>`;
  };
  function conteudoPasso(p, a, m) {
    const obj = m ? `<h3>Objetivos (no máximo 3)</h3><ul>${m.objetivos.map((o) => `<li>${esc(o)}</li>`).join("")}</ul>` : `<p style="color:var(--texto-2)">Este assunto ainda não tem módulo no Professor${a.escrito ? "" : " nem aula escrita"}. No real, o botão abaixo pede a aula à fila.</p>`;
    switch (p.tipo) {
      case "diag": return `${obj}<div class="quadro"><b>Pare e responda</b>Sem consultar nada: o que você já sabe sobre “${esc(a.titulo)}”? Escreva em 3 linhas nas notas. O diagnóstico decide quanto tempo cada bloco leva.</div>`;
      case "video": return videoaula(a, m);
      case "artigo": return artigo(a, m, obj);
      case "lab": return laboratorio(a, m);
      case "exe": return `<p>Os quatro níveis do livro Lógica e Máquina, com gabarito comentado (o porquê de cada resposta).</p>${[["N1", "Reconhecimento"], ["N2", "Aplicação direta"], ["N3", "Combinada e “encontre o erro”"], ["N4", "Desafio ou mini-projeto real"]].map(([n, d]) => `<div class="exercicio"><span class="nivel">${n}</span><div class="cresce"><strong>${d}</strong><br><small style="color:var(--texto-2)">No real: questões do AM Mentor, corrigidas na hora</small></div><button class="btn pq" type="button" data-toast="No real: abre as questões ${n} de ${esc(a.id)}.">Fazer</button></div>`).join("")}`;
      case "ficha": return `<p>Feche tudo e escreva a ficha dupla: a ideia, o código, por que importa e a ligação com o próximo assunto. Ela vira material de aula e resposta de entrevista (Recrutador).</p><div class="quadro"><b>Pare e responda</b>Ensine em 3 a 5 frases, sem jargão.</div>`;
      case "prova": return `<p>A prova do assunto decide o nível “passou na prova” e abre os assuntos que dependem deste. Errou? Vira cartão e volta na revisão, como as avaliações da Estácio, mas sem nota para ninguém além de você.</p><button class="btn p" type="button" data-toast="No real: just professor prova ${esc(a.id)} (automático).">${ic("target")}Começar a prova</button>`;
      default: return `<p>Colher transforma as suas notas em aula, lista N1–N4 e cartões do Anki. Como gera material para a turma, pede o seu ok.</p><button class="btn a" type="button" data-toast="Foi para “Para você decidir”: colher ${esc(a.id)} (pede seu ok, vale 30 min).">Pedir para colher</button>`;
    }
  }

  // ---------- Videoaula: só vídeo seu (no notebook) ou indicado por link; curso pago nunca entra ----------
  function videoaula(a, m) {
    const indicados = (m ? m.leituras : []).filter((x) => x.video);
    return `<p>Vídeos <strong>seus</strong> ficam no notebook (pasta de vídeos, fora do Git e fora de IA) e tocam aqui. Vídeo de outra pessoa abre no site dela.</p>
      <div class="video-caixa" id="video-caixa">
        <div class="video-vazio" id="video-vazio">${ic("video", "i28")}<strong>Ainda não há videoaula sua de ${esc(a.id)}</strong><span>Teste o player com um vídeo do seu computador: ele toca só neste navegador, nada é enviado.</span>
          <label class="btn a">${ic("video", "i16")}Escolher vídeo<input type="file" accept="video/*" data-video hidden></label></div>
        <video id="video" controls playsinline preload="metadata" hidden></video>
      </div>
      <div class="linha" style="margin-top:12px">
        <label class="rotulo" for="velocidade">Velocidade</label><select id="velocidade" data-velocidade class="campo">${[0.75, 1, 1.25, 1.5, 2].map((v) => `<option value="${v}" ${v === 1 ? "selected" : ""}>${v}×</option>`).join("")}</select>
        <button class="btn pq" type="button" data-marcar>${ic("pencil", "i16")}Marcar este momento nas notas</button>
        <label class="btn pq">Legenda .vtt<input type="file" accept=".vtt,text/vtt" data-legenda hidden></label>
      </div>
      <h3 style="margin-top:20px">Indicados (abrem fora)</h3>
      ${indicados.length ? `<ul class="lista">${indicados.map((x) => `<li>${ic("video", "i16")}<div class="cresce"><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.titulo)}</a><br><small>Akitando · vídeo com transcrição no blog</small></div>${ic("fora", "i16")}</li>`).join("")}</ul>`
        : `<p style="color:var(--texto-2)">Nenhum vídeo indicado para este assunto no currículo.</p>`}
      <div class="quadro"><b>Curso que você assina (Alura)</b>A tela diz qual curso assistir antes e cobra depois, mas o vídeo e a transcrição nunca entram no setup (regra “Nunca”).</div>`;
  }

  // ---------- Artigo: o seu texto do mapa-de-estudo, com fontes oficiais e licença ----------
  function artigo(a, m, obj) {
    const docs = D.docs[a.id] || [];
    const leituras = (m ? m.leituras : []).filter((x) => !x.video);
    const secoes = [["ideia", "A ideia"], ["codigo", "O código"], ["importa", "Por que importa"], ["conexao", "Ligação com o próximo assunto"]];
    const minutos = 8 + leituras.reduce((s, x) => s + x.min, 0);
    return `<article class="artigo">
      <div class="linha" style="color:var(--texto-2);font-size:13px">${ic("clock", "i16")}~${minutos} min de leitura · ${a.escrito ? "texto escrito no mapa-de-estudo" : "texto ainda não escrito"}</div>
      <nav class="sumario-artigo" aria-label="Seções do artigo">${secoes.map(([id, n]) => `<a href="#aula/${esc(a.id)}" data-ancora="sec-${id}">${n}</a>`).join("")}</nav>
      ${obj}
      ${secoes.map(([id, n]) => `<h2 id="sec-${id}">${n}</h2><p class="por-escrever">${a.escrito ? "Aqui entra a sua seção “" + n + "” de mapa-de-estudo/assuntos/" + esc(a.id) + ".md, convertida de Markdown pela Central." : "Seção por escrever. O texto é seu, com trechos das fontes oficiais abaixo; não é gerado por IA."}</p>${id === "importa" ? `<div class="quadro erro"><b>Erro comum</b>Avançar sem conseguir explicar com as próprias palavras. O protocolo de fim de bloco existe para isso.</div>` : ""}`).join("")}
      <div class="quadro tenta"><b>Agora você tenta</b>${esc(m ? m.pratica : "A prática aparece aqui quando o assunto tiver módulo no Professor.")}</div>
      <h2>Fontes oficiais</h2>
      <ul class="lista">${docs.map((d) => `<li>${ic("book", "i16")}<div class="cresce"><a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">${esc(d.titulo)}</a><br><small>licença: ${esc(d.licenca)}</small></div></li>`).join("")}
        ${(m ? m.fontes : []).map((f) => `<li>${ic("fora", "i16")}<div class="cresce"><a href="${esc(f)}" target="_blank" rel="noopener noreferrer">${esc(f.replace(/^https?:\/\//, ""))}</a></div></li>`).join("")}</ul>
      ${docs.length || (m && m.fontes.length) ? "" : `<p style="color:var(--texto-2)">Nenhuma fonte oficial ligada a ${esc(a.id)} ainda (data/fontes.json).</p>`}
      ${leituras.length ? `<h2>Para ler antes (Akita)</h2><ul class="lista">${leituras.map((x) => `<li>${ic("artigo", "i16")}<div class="cresce"><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.titulo)}</a><br><small>${x.min} min</small></div></li>`).join("")}</ul>` : ""}
    </article>`;
  }

  // ---------- Laboratório: no navegador (Web Worker) ou no notebook (containers do repositório, pela allowlist) ----------
  const EXEMPLO_JS = "// Exemplo de laboratório (os exercícios reais vêm do AM Mentor).\n// Escreva implica(p, q): verdadeiro, a não ser quando p é verdadeiro e q é falso.\nfunction implica(p, q) {\n  return !p || q;\n}\nconsole.log(implica(true, false));";
  function laboratorio(a, m) {
    const labs = labsDe(a.id);
    if (!labs.length) return `<p>Nenhum laboratório ligado a ${esc(a.id)} em data/laboratorios.json.</p><h3>Laboratórios que existem</h3><ul class="lista">${D.laboratorios.map((l) => `<li>${ic(l.tipo === "navegador" ? "code" : "terminal", "i16")}<div class="cresce">${esc(l.titulo)}<br><small>${l.assuntos.map(esc).join(", ")}</small></div></li>`).join("")}</ul>`;
    return labs.map((l) => labCartao(l, m)).join("");
  }
  function labCartao(l, m) {
    return l.tipo === "navegador" ? `<section class="lab">
        <div class="topo-c"><h3 style="margin:0">${ic("code", "i16")} ${esc(l.titulo)}</h3><span class="etiqueta ok">${NIVEL_TXT[l.nivel]}</span></div>
        <p style="color:var(--texto-2);margin:4px 0 8px">${esc(l.onde)}</p>
        <label class="rotulo" for="codigo">Seu código</label>
        <textarea id="codigo" class="codigo" spellcheck="false">${esc(EXEMPLO_JS)}</textarea>
        <div class="linha" style="margin-top:8px"><button class="btn p" type="button" data-rodar>${ic("play", "i16")}Rodar e testar</button><span class="exemplo">exercício de exemplo</span></div>
        <pre class="saida" id="saida" aria-live="polite">A saída e os testes aparecem aqui.</pre></section>`
      : `<section class="lab">
        <div class="topo-c"><h3 style="margin:0">${ic("terminal", "i16")} ${esc(l.titulo)}</h3><span class="etiqueta ${l.nivel === "pede-ok" ? "al" : "ok"}">${NIVEL_TXT[l.nivel]}</span></div>
        <p style="color:var(--texto-2);margin:4px 0 8px">${esc(l.onde)}</p>
        <ol class="lista">
          <li><span class="estado livre">1</span><div class="cresce"><strong>Subir</strong><br><code class="cmd">${esc(l.subir)}</code></div><button class="btn pq p" type="button" data-lab-subir="${esc(l.id)}">Subir</button></li>
          <li><span class="estado livre">2</span><div class="cresce"><strong>Tarefa</strong><br><small>${esc(m ? m.pratica : "A tarefa vem do módulo do Professor deste assunto.")}</small></div></li>
          <li><span class="estado livre">3</span><div class="cresce"><strong>Conferir</strong><br><small>${esc(l.conferir)}</small></div></li>
          <li><span class="estado livre">4</span><div class="cresce"><strong>Limpar</strong><br><code class="cmd">${esc(l.limpar)}</code></div><button class="btn pq" type="button" data-toast="No real: ${esc(l.limpar)} (roda direto e vai para a auditoria).">Limpar</button></li>
        </ol></section>`;
  }
  telas.lab = (id) => {
    const l = D.laboratorios.find((x) => x.id === id); if (!l) return telas.estudar();
    const m = moduloDe(l.assuntos[0]);
    return `<div class="migalha"><a href="#estudar">Estudar</a>${ic("chev", "i16")}<span>Laboratório</span></div>
      <h1>${esc(l.titulo)}</h1><p class="sub">Usado nos assuntos ${l.assuntos.map((a) => `<a href="#aula/${esc(a)}">${esc(a)}</a>`).join(", ")}.</p>
      <div class="cartao" style="max-width:820px">${labCartao(l, m)}</div>`;
  };
  function rodarJs() {
    const codigo = $("#codigo").value; const saida = $("#saida"); saida.textContent = "Rodando…";
    const testes = "const __t=[[true,true,true],[true,false,false],[false,true,true],[false,false,true]];let __ok=0;" +
      "if(typeof implica!=='function'){__log.push('✗ Não achei a função implica.');}else{for(const [p,q,e] of __t){const r=implica(p,q);if(r===e){__ok++;}else{__log.push('✗ implica('+p+', '+q+') deu '+r+', esperado '+e);}}__log.push(__ok+' de 4 testes passaram'+(__ok===4?' ✓':''));}";
    const fonte = "self.onmessage=(e)=>{const __log=[];const console={log:(...x)=>__log.push(x.map(String).join(' '))};try{(new Function('console','__log',e.data+'\\n;'+" + JSON.stringify(testes) + "))(console,__log);}catch(err){__log.push('Erro: '+err.message);}postMessage(__log.join('\\n'));};";
    let url, w;
    try { url = URL.createObjectURL(new Blob([fonte], { type: "text/javascript" })); w = new Worker(url); }
    catch (e) { saida.textContent = "Este navegador não deixou criar o Worker. Na Central, a CSP libera worker-src blob:."; return; }
    const limite = setTimeout(() => { w.terminate(); URL.revokeObjectURL(url); saida.textContent = "Parei depois de 2 s: o código entrou em laço infinito?"; }, 2000);
    w.onmessage = (e) => { clearTimeout(limite); w.terminate(); URL.revokeObjectURL(url); saida.textContent = e.data || "(sem saída)"; };
    w.postMessage(codigo);
  }

  // ---------- Guardar material (ADR 0027, decisão 5): sugere o destino, mostra a regra, só move com o seu ok ----------
  const DESTINOS = D.materiais.destinos;
  const IA_TXT = { nunca: "nunca vai para IA na nuvem", trecho: "só trecho curto citado", "depois-da-limpeza": "só depois da limpeza de dados de aluno", "com-termo": "só com termo assinado do cliente", sim: "pode ir para IA" };
  let arquivos = [];
  function sugerir(nome) {
    const n = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    let melhor = null, pontos = 0;
    DESTINOS.forEach((d) => { const p = d.sinais.filter((s) => n.includes(s)).length; if (p > pontos) { pontos = p; melhor = d.id; } });
    return { destino: melhor, certeza: pontos > 0 };
  }
  telas.guardar = () => `<h1>Guardar material</h1><p class="sub">Uma porta só para tudo que você quer pôr no setup. Fica em ${esc("~/AMtech")}: fora do Git e no backup diário.</p>
    <div class="grade g2" style="align-items:start">
      <section class="cartao">
        <label class="soltar" id="soltar" for="arquivos">${ic("caixa", "i28")}<strong>Solte arquivos aqui ou toque para escolher</strong><span>Nada sai deste navegador. No real, o just guardar move só depois do seu ok.</span></label>
        <input type="file" id="arquivos" multiple hidden data-arquivos>
        <div id="lista-arquivos" style="margin-top:12px"></div>
      </section>
      <section class="cartao"><h2>Para onde cada coisa vai</h2><ul class="lista">${DESTINOS.slice().sort((a, b) => a.ordem - b.ordem).map((d) => `<li><span class="etiqueta ${d.ia_nuvem === "nunca" ? "er" : d.ia_nuvem === "sim" ? "ok" : "al"}">${esc(d.nome)}</span><div class="cresce"><small>${esc(d.exemplos)}</small><br><code class="cmd">${esc(d.pasta)}</code> · <small>${esc(IA_TXT[d.ia_nuvem])}</small></div></li>`).join("")}</ul>
        <div class="quadro"><b>Do celular, sem nuvem</b>Solte o arquivo na pasta Entrada do Syncthing. Ele chega em <code class="cmd">${esc(D.materiais.entrada_celular)}</code> quando o notebook estiver ligado e aparece aqui para você decidir o destino.</div></section>
    </div>`;
  function pintarArquivos() {
    const el = $("#lista-arquivos"); if (!el) return;
    el.innerHTML = arquivos.length ? arquivos.map((f, i) => { const d = DESTINOS.find((x) => x.id === f.destino);
      return `<div class="arquivo"><div><div class="nome">${esc(f.nome)}</div><small style="color:var(--texto-2)">${f.certeza ? "sugestão pelo nome" : "não reconheci: escolha o destino"}${d ? " · " + esc(d.regra) : ""}</small></div>
        <select class="campo" data-destino="${i}" aria-label="Destino de ${esc(f.nome)}"><option value="">Escolha…</option>${DESTINOS.map((x) => `<option value="${x.id}" ${x.id === f.destino ? "selected" : ""}>${esc(x.nome)}</option>`).join("")}</select></div>`; }).join("")
      + `<button class="btn p" type="button" data-guardar style="margin-top:12px;width:100%" ${arquivos.every((f) => f.destino) ? "" : "disabled"}>${ic("check", "i16")}Guardar ${arquivos.length} arquivo(s)</button>`
      : "";
    pintarIcones(el);
  }
  function receberArquivos(lista) {
    arquivos = arquivos.concat(Array.from(lista).map((f) => Object.assign({ nome: f.name }, sugerir(f.name)))); pintarArquivos();
  }

  telas.delegar = () => `<h1>Delegar</h1><p class="sub">Escreva do seu jeito. A Central tenta a regra fixa (0 tokens), depois a IA local (R$ 0) e nunca chama IA paga sozinha.</p>
    <section class="cartao"><div class="conversa" id="conversa">
      <div class="msg">Oi, Alan. O que você quer que eu faça? Rodo sozinho só o que é automático; o resto pede um clique ou vai para “Para você decidir”.</div>
    </div>
    <form class="caixa-pedido" id="form-pedido"><input id="pedido" placeholder="Ex.: como está o backup?" aria-label="O que você quer fazer?" autocomplete="off"><button class="btn p" type="submit">${ic("send")}Pedir</button></form>
    <div class="chips">${["o que estudo hoje?", "guardar um material", "como está o backup?", "aprovar o PR 53", "criar uma landing page para o mini-curso"].map((c) => `<button class="chip" type="button" data-chip="${esc(c)}">${esc(c)}</button>`).join("")}</div></section>`;

  function rotear(texto) {
    const t = texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (/guardar|material|arquivo|upload|subir arquivo/.test(t)) return "#guardar";
    const alvo = MENU.concat([{ id: "tecnico", nome: "modo tecnico" }]).find((m) => t.includes(m.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()) && /abrir|ir para|ver|mostrar|tela/.test(t));
    return alvo ? "#" + alvo.id : null;
  }
  function responder(texto) {
    const t = texto.toLowerCase(); let degrau, resposta, cls;
    if (/estud|backup|agora|servi/.test(t)) { degrau = "Regra fixa · 0 tokens"; cls = "ok"; resposta = /estud/.test(t) ? `Hoje: ${atual} · ${assuntos[atual].titulo}, bloco 2. Rodei just professor hoje (automático).` : "Último backup às 22h30, snapshot conferido. Rodei just validar (automático)."; }
    else if (/aprov|pagar|publicar|comprar|merge/.test(t)) { degrau = "Decisão sua · 0 tokens"; cls = "al"; resposta = "Isso é decisão sua: coloquei em “Para você decidir”, com validade de 30 min."; }
    else { degrau = "IA local · R$ 0"; cls = "ac"; resposta = "Entendi como trabalho de código. Plano: 1) pedir à fila (just pedir), 2) PR em rascunho, 3) prévia para você conferir. Rodar o plano?"; }
    return `<div class="msg"><div class="degraus"><span class="etiqueta ${cls}">${degrau}</span></div>${esc(resposta)}${cls === "ac" ? `<div class="linha" style="margin-top:8px"><button class="btn pq p" type="button" data-toast="No real: o plano vai para a fila e aparece aqui com progresso ao vivo.">Executar plano</button></div>` : ""}</div>`;
  }

  telas.ensinar = () => {
    const comAula = Object.values(assuntos).filter((a) => a.escrito);
    return `<h1>Ensinar</h1><p class="sub">Material da turma sai do que você estudou. Aqui não aparece nome de aluno, nunca.</p>
    <div class="grade g2">
      <section class="cartao"><h2>Pronto para virar aula</h2><ul class="lista">${comAula.map((a) => `<li><span class="estado feito">${ic("check", "i16")}</span><div class="cresce">${esc(a.id)} · ${esc(a.titulo)}<br><small>plano · slides · lista N1–N4 · gabarito · roteiro de 50 min</small></div><button class="btn pq" type="button" data-toast="Foi para “Para você decidir”: liberar ${esc(a.id)} no Instituto vira um PR em rascunho no repositório do Instituto.">Liberar</button></li>`).join("")}</ul></section>
      <section class="cartao"><div class="topo-c"><h2 style="margin:0">Suas turmas</h2><span class="exemplo">exemplo</span></div><ul class="lista">
        <li>${ic("cap", "i16")}<div class="cresce">Técnico em Desenvolvimento de Sistemas · 1º ano<br><small>próxima: Lógica de programação</small></div></li>
        <li>${ic("cap", "i16")}<div class="cresce">Técnico em Informática · 2º ano<br><small>próxima: Arquitetura de computadores</small></div></li></ul>
        <button class="btn" type="button" style="margin-top:12px" data-toast="No real: just documentos (fábrica de documentos da escola, modelo da escola).">Gerar documento da escola</button></section>
    </div>`;
  };

  telas.rendas = () => {
    const estagios = ["construcao", "validacao", "lancado"]; const outros = D.ofertas.filter((o) => !estagios.includes(o.estagio));
    const col = (titulo, lista) => `<div class="coluna"><h3>${titulo}<span class="num">${lista.length}</span></h3>${lista.map((o) => `<div class="cartao"><span class="etiqueta ${o.onda === 0 ? "ac" : "ne"}">onda ${o.onda}</span><h3 style="margin-top:8px">${esc(o.nome)}</h3><small style="color:var(--texto-2)">${esc(D.frentes[o.frente] || o.frente)}</small></div>`).join("")}</div>`;
    return `<h1>Rendas</h1><p class="sub">Ondas 0 e 1 do portfólio. A pergunta da tela: estou ganhando mais com menos horas?</p>
    <div class="grade g4" style="margin-bottom:24px">
      <div class="cartao"><span class="rotulo">Hora mínima</span><p class="num" style="font-size:24px;margin:4px 0">R$ 45</p><small style="color:var(--texto-2)">regra do plano</small></div>
      <div class="cartao"><span class="rotulo">Teto extra</span><p class="num" style="font-size:24px;margin:4px 0">7 h/sem</p><small style="color:var(--texto-2)">regra do plano</small></div>
      <div class="cartao"><span class="rotulo">Horas em renda</span><p class="num" style="font-size:24px;margin:4px 0">—</p><small style="color:var(--texto-2)">ActivityWatch (fase A4)</small></div>
      <div class="cartao"><span class="rotulo">Portão</span><p class="num" style="font-size:24px;margin:4px 0">3 meses</p><small style="color:var(--texto-2)">por oferta</small></div></div>
    <div class="colunas">${col("Construção", D.ofertas.filter((o) => o.estagio === "construcao"))}${col("Validação", D.ofertas.filter((o) => o.estagio === "validacao"))}${col("Lançado", D.ofertas.filter((o) => o.estagio === "lancado"))}${col("Ideia e fila", outros)}</div>`;
  };

  telas.sistemas = () => `<h1>Sistemas</h1><p class="sub">Construir sem lembrar comando: pedir, acompanhar a fila e conferir a prévia.</p>
    <div class="grade g3">${[["AM Gestão", "Produto único: PDV, pedidos e financeiro", "construcao"], ["Minha AMtech", "Este painel (Central v2)", "protótipo"], ["Instituto AMS", "Portal do aluno, outro repositório", "fase I0"]].map(([n, d, e]) => `<section class="cartao"><span class="etiqueta ne">${e}</span><h2 style="margin:8px 0 4px">${n}</h2><p style="margin:0 0 12px;color:var(--texto-2)">${d}</p><a class="btn pq" href="#delegar">${ic("send", "i16")}Pedir código</a></section>`).join("")}</div>
    <section class="cartao" style="margin-top:16px"><div class="topo-c"><h2 style="margin:0">Fila e PRs</h2><span class="exemplo">exemplo</span></div><ul class="lista">
      <li><span class="estado agora">${ic("clock", "i16")}</span><div class="cresce">PR #53 · Minha AMtech v2 (protótipo)<br><small>CI verde · espera o seu merge</small></div><button class="btn pq" type="button" data-decidir>Decidir</button></li>
      <li><span class="estado livre">${ic("code", "i16")}</span><div class="cresce">Fila vazia<br><small>o motor escolhe Claude, grátis ou local por tarefa</small></div></li></ul></section>`;

  telas.tecnico = () => `<h1>Modo técnico</h1><p class="sub">As telas da Central v1 continuam aqui, para quando algo der errado.</p>
    <div class="grade g4" style="margin-bottom:16px">${Object.entries(D.receitas.por_nivel).map(([k, v]) => `<div class="cartao"><span class="rotulo">${esc({ automatico: "roda direto", avisa: "roda e avisa", "pede-ok": "pede seu ok", "so-terminal": "só no terminal", proibido: "proibido" }[k] || k)}</span><p class="num" style="font-size:24px;margin:4px 0">${v}</p></div>`).join("")}</div>
    <section class="cartao"><h2>Telas da v1</h2><ul class="lista">${["Comandos", "Serviços", "Auditoria", "Núcleo", "Roteiro", "Cofre", "Ajuda"].map((n) => `<li>${ic("wrench", "i16")}<div class="cresce">${n}</div>${ic("chev", "i16")}</li>`).join("")}</ul>
    <p style="color:var(--texto-2);font-size:13px;margin:12px 0 0">${D.receitas.total} receitas na allowlist (data/central.json). Nada muda no motor: a v2 é uma casca nova.</p></section>`;

  // ---------- Gaveta "Para você decidir" ----------
  function pintarDecisoes() {
    $("#decisoes").innerHTML = decisoes.length ? decisoes.map((d) => `<div class="decisao" data-id="${d.id}"><div class="topo-c"><strong>${esc(d.titulo)}</strong><span class="etiqueta al">${ic("clock", "i16")}${d.validade} min</span></div><p style="margin:0;color:var(--texto-2)">${esc(d.detalhe)}</p>
      ${d.digitar ? `<label class="rotulo" for="dig-${d.id}" style="display:block;margin-top:12px">Digite ${esc(d.digitar)} para confirmar</label><input id="dig-${d.id}" inputmode="numeric" style="min-height:44px;width:100%;border:1px solid var(--borda);border-radius:var(--r);padding:0 12px">` : ""}
      <div class="acoes"><button class="btn p pq" type="button" data-aprovar="${d.id}">${ic("check", "i16")}Aprovar</button><button class="btn pq" type="button" data-recusar="${d.id}">Recusar</button></div></div>`).join("")
      : `<div style="text-align:center;padding:48px 0;color:var(--texto-2)">${ic("check", "i28")}<p>Nada esperando você. Bom trabalho.</p></div>`;
  }
  function abrirGaveta(abrir) {
    $("#gaveta").classList.toggle("aberta", abrir); $("#veu").classList.toggle("aberto", abrir); $("#gaveta").setAttribute("aria-hidden", String(!abrir));
    if (abrir) { pintarDecisoes(); setTimeout(() => $("#fechar-gaveta").focus(), 50); }
  }

  // ---------- Modo foco (25 min + protocolo de fim de bloco) ----------
  let relogio = null; let resta = 25 * 60;
  function abrirFoco(id) {
    const a = assuntos[id]; resta = 25 * 60; clearInterval(relogio); relogio = null;
    const f = $("#foco"); f.classList.add("aberto");
    const pintar = () => { const mm = String(Math.floor(resta / 60)).padStart(2, "0"); const ss = String(resta % 60).padStart(2, "0"); const r = $("#relogio"); if (r) r.textContent = `${mm}:${ss}`; };
    f.innerHTML = `<span class="rotulo" style="color:#C9D8DB">Modo foco · ${esc(a.id)}</span><h1 style="color:#fff;font-size:28px">${esc(a.titulo)}</h1>
      <div class="relogio num" id="relogio" aria-live="off">25:00</div><p class="objetivo">Um objetivo só neste bloco. Menu, avisos e Telegram ficam em silêncio até você sair.</p>
      <div class="linha" style="justify-content:center"><button class="btn a" type="button" id="iniciar">${ic("play")}Começar</button><button class="btn" type="button" id="terminar">Terminar o bloco</button><button class="btn f" style="color:#fff" type="button" id="sair-foco">Sair</button></div>`;
    $("#iniciar").addEventListener("click", (e) => {
      if (relogio) { clearInterval(relogio); relogio = null; e.currentTarget.innerHTML = ic("play") + "Continuar"; return; }
      e.currentTarget.innerHTML = "Pausar";
      relogio = setInterval(() => { resta = Math.max(0, resta - 1); pintar(); if (!resta) { clearInterval(relogio); relogio = null; protocolo(a); } }, 1000);
    });
    $("#terminar").addEventListener("click", () => protocolo(a));
    $("#sair-foco").addEventListener("click", fecharFoco);
    $("#iniciar").focus();
  }
  function protocolo(a) {
    clearInterval(relogio); relogio = null; const usados = Math.max(1, Math.round((25 * 60 - resta) / 60));
    const itens = ["Fechei o material", "Reconstruí de cabeça o que o bloco resolveu e por quê", "Ensinei em 3 a 5 frases sem jargão", "Fiz de 1 a 3 cartões de conceito", "Anotei o tempo real"];
    $("#foco").innerHTML = `<form class="protocolo" id="form-protocolo"><h2>Fim do bloco · ${usados} min</h2><p style="margin:0 0 8px;color:var(--texto-2)">Protocolo do Professor: só avance depois dos cinco.</p>
      ${itens.map((t, i) => `<label><input type="checkbox" required id="p${i}">${t}</label>`).join("")}
      <div class="linha" style="margin-top:16px"><button class="btn p" type="submit">Fechar o bloco</button><button class="btn f" type="button" id="voltar-foco">Voltar</button></div></form>`;
    $("#form-protocolo").addEventListener("submit", (e) => { e.preventDefault(); fecharFoco(); toast(`Bloco fechado. No real: <code>just professor fechar ${esc(a.id)} ${usados}</code> (roda e avisa).`); });
    $("#voltar-foco").addEventListener("click", fecharFoco);
    $("#p0").focus();
  }
  function fecharFoco() { clearInterval(relogio); relogio = null; $("#foco").classList.remove("aberto"); $("#foco").innerHTML = ""; }

  // ---------- Paleta de comandos (Ctrl+K) ----------
  let resultados = []; let sel = 0;
  function abrirPaleta(abrir) {
    $("#paleta").classList.toggle("aberta", abrir); $("#veu").classList.toggle("aberto", abrir);
    if (abrir) { $("#paleta-busca").value = ""; filtrar(""); $("#paleta-busca").focus(); }
  }
  function filtrar(q) {
    const n = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); const b = n(q.trim());
    const telasL = MENU.concat([{ id: "tecnico", nome: "Modo técnico", ic: "wrench" }]).map((m) => ({ rot: m.nome, dica: "tela", ir: "#" + m.id, ic: m.ic }));
    const acoes = [{ rot: "Guardar material", dica: "ação", ir: "#guardar", ic: "caixa" }, { rot: menuFixo ? "Desligar o menu fixo" : "Ligar o menu fixo", dica: "ação", ir: "#menu", ic: "sidebar" }, { rot: "Para você decidir", dica: "ação", ir: "#decidir", ic: "bell" }, { rot: "Modo foco no assunto atual", dica: "ação", ir: "#foco", ic: "focus" }];
    const as = Object.values(assuntos).map((a) => ({ rot: `${a.id} · ${a.titulo}`, dica: nomeTrilha(a.trilha), ir: "#aula/" + a.id, ic: situacao(a) === "trancado" ? "lock" : "book" }));
    resultados = telasL.concat(acoes, as).filter((r) => !b || n(r.rot + " " + r.dica).includes(b)).slice(0, 12); sel = 0; pintarPaleta();
  }
  function pintarPaleta() {
    $("#paleta-lista").innerHTML = resultados.map((r, i) => `<li><button type="button" class="${i === sel ? "sel" : ""}" data-ir="${esc(r.ir)}">${ic(r.ic, "i16")}${esc(r.rot)}<small>${esc(r.dica)}</small></button></li>`).join("") || `<li style="padding:12px;color:var(--texto-2)">Nada encontrado. Tente outra palavra ou peça em Delegar.</li>`;
  }
  function ir(destino) {
    abrirPaleta(false);
    if (destino === "#decidir") return abrirGaveta(true);
    if (destino === "#foco") return abrirFoco(atual);
    if (destino === "#menu") return alternarMenu();
    location.hash = destino;
  }

  // ---------- Toast ----------
  let tt;
  function toast(html) { const t = $("#toast"); t.innerHTML = html; t.classList.add("ver"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("ver"), 4200); }

  // ---------- Roteador ----------
  function aplicarMenu() {
    document.body.classList.toggle("sem-menu", !menuFixo);
    $("#alternar-menu").setAttribute("aria-pressed", String(menuFixo));
    $("#rotulo-menu").textContent = menuFixo ? "Menu fixo" : "Menu fixo: desligado";
  }
  function render() {
    let rota = location.hash.slice(1) || "inicio";
    if (rota === "decidir") { abrirGaveta(true); rota = "inicio"; history.replaceState(null, "", "#inicio"); }
    const [base, arg] = rota.split("/");
    if (base !== "aula") passoAtual = 0;
    if (proximoPasso !== null) { passoAtual = proximoPasso; proximoPasso = null; }
    const tela = telas[base] || telas.inicio;
    $("#conteudo").innerHTML = tela(arg);
    montarMenu(rota); pintarIcones();
    const h = new Date().getHours() * 60 + new Date().getMinutes();
    $("#silencio").classList.toggle("ligado", h >= 22 * 60 + 30 || h < 6 * 60 + 30 || new Date().getDay() === 0);
    document.title = (MENU.find((m) => m.id === base)?.nome || ({ aula: "Aula", trilha: "Trilha", lab: "Laboratório", guardar: "Guardar material" }[base] || "Minha AMtech")) + " · Minha AMtech";
  }
  let rotaAnterior = ""; let proximoPasso = null;
  document.addEventListener("click", (e) => { const a = e.target.closest("[data-ir-passo]"); if (a) proximoPasso = Number(a.dataset.irPasso); }, true);
  window.addEventListener("hashchange", () => { render(); const r = location.hash.split("/")[0]; if (r !== rotaAnterior) { $("#conteudo").focus({ preventScroll: true }); window.scrollTo(0, 0); } rotaAnterior = r; });

  // Delegação de eventos: nada de onclick no HTML (CSP)
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-chip-inicio],[data-guardar],[data-aba],[data-passo],[data-foco],[data-decidir],[data-aprovar],[data-recusar],[data-toast],[data-chip],[data-ir],[data-marcar],[data-rodar],[data-lab-subir],[data-ancora],[data-filtro]");
    if (!el) return;
    if (el.dataset.chipInicio) { $("#pedido-inicio").value = el.dataset.chipInicio; $("#form-inicio").requestSubmit(); }
    else if (el.hasAttribute("data-guardar")) { const n = arquivos.length; const resumo = DESTINOS.filter((d) => arquivos.some((f) => f.destino === d.id)).map((d) => d.nome).join(", "); arquivos = []; pintarArquivos(); toast(`No real: <code>just guardar</code> move ${n} arquivo(s) para ${esc(resumo)}, registra no núcleo e vai para a auditoria.`); }
    else if (el.dataset.aba) { abaEstudo = el.dataset.aba; render(); $(`[data-aba="${abaEstudo}"]`).focus(); }
    else if (el.dataset.passo !== undefined) { passoAtual = Math.max(0, Math.min(PASSOS.length - 1, Number(el.dataset.passo))); render(); }
    else if (el.dataset.foco) abrirFoco(el.dataset.foco);
    else if (el.hasAttribute("data-decidir")) { e.preventDefault(); abrirGaveta(true); }
    else if (el.dataset.aprovar || el.dataset.recusar) {
      const id = el.dataset.aprovar || el.dataset.recusar; const d = decisoes.find((x) => x.id === id);
      if (el.dataset.aprovar && d.digitar && $("#dig-" + id).value.trim() !== d.digitar) { toast(`Para aprovar, digite ${esc(d.digitar)}. Nada foi feito.`); $("#dig-" + id).focus(); return; }
      decisoes.splice(decisoes.indexOf(d), 1); pintarDecisoes(); render();
      toast(el.dataset.aprovar ? `Aprovado: ${esc(d.titulo)}. Uso único, foi para a auditoria.` : `Recusado: ${esc(d.titulo)}.`);
    }
    else if (el.dataset.toast) toast(esc(el.dataset.toast).replace(/just [a-z-]+[^.(]*/g, (m) => `<code>${m.trim()}</code>`));
    else if (el.dataset.chip) { $("#pedido").value = el.dataset.chip; $("#form-pedido").requestSubmit(); }
    else if (el.dataset.ir) ir(el.dataset.ir);
    else if (el.hasAttribute("data-marcar")) marcarMomento();
    else if (el.hasAttribute("data-rodar")) rodarJs();
    else if (el.dataset.labSubir) subirLab(el.dataset.labSubir);
    else if (el.dataset.ancora) { e.preventDefault(); const alvo = document.getElementById(el.dataset.ancora); if (alvo) alvo.scrollIntoView({ behavior: "smooth", block: "start" }); }
    else if (el.dataset.filtro) { filtroConteudo = el.dataset.filtro; render(); $(`[data-filtro="${filtroConteudo}"]`).focus(); }
  });
  document.addEventListener("change", (e) => {
    if (e.target.dataset.arquivos !== undefined) { receberArquivos(e.target.files); e.target.value = ""; return; }
    if (e.target.dataset.destino !== undefined) { const f = arquivos[Number(e.target.dataset.destino)]; f.destino = e.target.value || null; f.certeza = true; pintarArquivos(); return; }
    const v = $("#video");
    if (e.target.dataset.video !== undefined && e.target.files[0]) {
      if (v.src) URL.revokeObjectURL(v.src);
      v.src = URL.createObjectURL(e.target.files[0]); v.hidden = false; $("#video-vazio").hidden = true;
      toast("Tocando só neste navegador. Na Central, o vídeo vem da sua pasta de vídeos no notebook.");
    } else if (e.target.dataset.legenda !== undefined && e.target.files[0]) {
      if (!v.src) { toast("Escolha o vídeo antes da legenda."); return; }
      v.querySelectorAll("track").forEach((t) => t.remove());
      const t = document.createElement("track"); t.kind = "subtitles"; t.srclang = "pt"; t.label = "Português"; t.default = true;
      t.src = URL.createObjectURL(e.target.files[0]); v.appendChild(t); toast("Legenda carregada.");
    } else if (e.target.dataset.velocidade !== undefined && v) v.playbackRate = Number(e.target.value);
  });
  function marcarMomento() {
    const v = $("#video"); const nota = $("#nota");
    if (!v || !v.src) { toast("Escolha um vídeo primeiro."); return; }
    const t = Math.floor(v.currentTime); const marca = `[${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}] `;
    nota.value = (nota.value ? nota.value + "\n" : "") + marca; nota.dispatchEvent(new Event("input", { bubbles: true })); nota.focus();
  }
  function subirLab(id) {
    const l = D.laboratorios.find((x) => x.id === id);
    if (l.nivel === "pede-ok") {
      if (!decisoes.some((d) => d.id === "lab-" + id)) decisoes.unshift({ id: "lab-" + id, titulo: "Subir o laboratório " + l.titulo, detalhe: l.subir + " · " + l.onde, nivel: "pede-ok", validade: 30 });
      montarMenu(location.hash.slice(1) || "inicio"); toast("Foi para “Para você decidir”: sobe containers no notebook, então pede o seu ok (vale 30 min).");
    } else toast(`No real: <code>${esc(l.subir)}</code> (roda direto e vai para a auditoria).`);
  }
  document.addEventListener("submit", (e) => {
    if (e.target.id === "form-inicio") {
      e.preventDefault(); const v = $("#pedido-inicio").value.trim(); if (!v) return;
      const destino = rotear(v); if (destino) { location.hash = destino; return; }
      $("#resposta-inicio").innerHTML = responder(v); pintarIcones($("#resposta-inicio")); $("#pedido-inicio").value = ""; return;
    }
    if (e.target.id !== "form-pedido") return; e.preventDefault();
    const v = $("#pedido").value.trim(); if (!v) return;
    const destino = rotear(v); if (destino) { location.hash = destino; return; }
    const c = $("#conversa"); c.insertAdjacentHTML("beforeend", `<div class="msg eu">${esc(v)}</div>` + responder(v)); pintarIcones(c); $("#pedido").value = "";
  });
  ["dragover", "dragleave", "drop"].forEach((tipo) => document.addEventListener(tipo, (e) => {
    const z = e.target.closest && e.target.closest("#soltar"); if (!z) return; e.preventDefault();
    z.classList.toggle("sobre", tipo === "dragover"); if (tipo === "drop") receberArquivos(e.dataTransfer.files);
  }));
  document.addEventListener("input", (e) => { if (e.target.dataset.nota) { notas[e.target.dataset.nota] = e.target.value; guardar("notas", notas); } });
  function alternarMenu() { menuFixo = !menuFixo; guardar("menu-fixo", menuFixo); aplicarMenu(); render(); toast(menuFixo ? "Menu fixo ligado neste aparelho." : "Menu fixo desligado neste aparelho. Ele fica no botão ☰ e no Ctrl K."); }
  $("#alternar-menu").addEventListener("click", alternarMenu);
  $("#abrir-menu").addEventListener("click", () => abrirPaleta(true));
  $("#abrir-paleta").addEventListener("click", () => abrirPaleta(true));
  $("#abrir-decidir").addEventListener("click", () => abrirGaveta(true));
  $("#fechar-gaveta").addEventListener("click", () => abrirGaveta(false));
  $("#veu").addEventListener("click", () => { abrirGaveta(false); abrirPaleta(false); });
  $("#paleta-busca").addEventListener("input", (e) => filtrar(e.target.value));
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); abrirPaleta(!$("#paleta").classList.contains("aberta")); return; }
    if (e.key === "Escape") { if ($("#foco").classList.contains("aberto")) fecharFoco(); abrirGaveta(false); abrirPaleta(false); return; }
    if ($("#paleta").classList.contains("aberta")) {
      if (e.key === "ArrowDown") { sel = Math.min(resultados.length - 1, sel + 1); pintarPaleta(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); pintarPaleta(); e.preventDefault(); }
      else if (e.key === "Enter" && resultados[sel]) { ir(resultados[sel].ir); e.preventDefault(); }
    }
  });

  pintarIcones(); aplicarMenu(); render();
})();
