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
  // Logo AMTECH (conversa de 23/11/2026, rev. 04): símbolo neurônio + placas e ícone mínimo. Nunca esticar, girar, trocar cor ou usar gradiente.
  const LOGO = {
    simbolo: { vb: "0 0 120 124", svg: '<g stroke="currentColor" stroke-width="8" stroke-linecap="round" fill="none"><line x1="60" y1="36" x2="60" y2="10"/><line x1="60" y1="36" x2="35" y2="15"/><line x1="60" y1="36" x2="85" y2="15"/><line x1="60" y1="100" x2="38" y2="113"/><line x1="60" y1="100" x2="82" y2="113"/><line x1="60" y1="100" x2="60" y2="114"/></g><g fill="currentColor"><circle cx="60" cy="9" r="7"/><circle cx="33" cy="14" r="7"/><circle cx="87" cy="14" r="7"/><circle cx="60" cy="36" r="13"/><rect x="56" y="44" width="8" height="52"/><rect x="16" y="54" width="88" height="8" rx="4"/><rect x="28" y="68" width="64" height="8" rx="4"/><rect x="40" y="82" width="40" height="8" rx="4"/><path d="M55 90 L65 90 L63 101 L57 101 Z"/><circle cx="37" cy="114" r="7"/><circle cx="83" cy="114" r="7"/><circle cx="60" cy="116" r="7"/></g><circle cx="60" cy="36" r="4.5" style="fill:var(--hole,var(--branco))"/>' },
    icone: { vb: "0 0 64 64", svg: '<rect width="64" height="64" rx="14" fill="currentColor"/><g style="fill:var(--hole,var(--branco))"><rect x="10" y="12" width="44" height="7" rx="3.5"/><rect x="16" y="23" width="32" height="7" rx="3.5"/><rect x="22" y="34" width="20" height="7" rx="3.5"/><rect x="29" y="40" width="6" height="7"/><circle cx="19" cy="53" r="4.5"/><circle cx="45" cy="53" r="4.5"/></g><g style="stroke:var(--hole,var(--branco))" stroke-width="5" stroke-linecap="round"><line x1="32" y1="46" x2="20" y2="53"/><line x1="32" y1="46" x2="44" y2="53"/></g>' },
  };
  document.querySelectorAll("svg[data-logo]").forEach((s) => { const l = LOGO[s.dataset.logo]; s.setAttribute("viewBox", l.vb); s.innerHTML = l.svg; if (!s.hasAttribute("aria-label")) s.setAttribute("aria-hidden", "true"); });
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
  const MENU = D.telas.map((t) => ({ id: t.id, nome: t.nome, ic: t.icone, barra: t.barra }));
  const ANTIGAS = { ensinar: "criar", rendas: "negocios", tecnico: "setup" };
  function montarMenu(rota) {
    const base = rota.split("/")[0];
    const grupo = ["trilha", "aula", "lab"].includes(base) ? "estudar" : base;  // páginas transversais ficam no rodapé do menu
    $("#nav-principal").innerHTML = MENU.map((m) => `<a class="nav" href="#${m.id}" ${m.id === grupo ? 'aria-current="page"' : ""}>${ic(m.ic)}${m.nome}</a>`).join("");
    $("#nav-rodape").innerHTML = `<a class="nav" href="#decidir" data-decidir>${ic("bell")}Para você decidir<span class="cont">${decisoes.length}</span></a>`
      + `<a class="nav" href="#guardar" ${grupo === "guardar" ? 'aria-current="page"' : ""}>${ic("caixa")}Guardar material</a>`
      + `<a class="nav" href="#perguntar" ${grupo === "perguntar" ? 'aria-current="page"' : ""}>${ic("search")}Perguntar</a>`;
    $("#barra").innerHTML = MENU.filter((m) => m.barra).map((m) => `<a href="#${m.id}" ${m.id === grupo ? 'aria-current="page"' : ""}>${ic(m.ic)}${m.nome}</a>`).join("");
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
        <div class="chips">${["o que estudo hoje?", "guardar um material", "perguntar aos materiais", "abrir rendas"].map((c) => `<button class="chip" type="button" data-chip-inicio="${esc(c)}">${esc(c)}</button>`).join("")}</div>
        <div class="resposta-inicio" id="resposta-inicio"></div></section>`;
    const heroi = `<section class="heroi" aria-labelledby="continuar">
        <div><span class="rotulo">Continue de onde parou · ${esc(nomeTrilha(a.trilha))}</span>
          <h2 id="continuar">${esc(a.id)} · ${esc(a.titulo)}</h2>
          <p>${m ? esc(m.objetivos[0] || "") : "Próximo passo: " + esc(NIVEIS[nv + 1] || "revisar")}. Bloco de 25 min.</p>
          <div class="progresso" style="margin-bottom:16px"><i style="width:${(nv / 4) * 100}%"></i></div>
          <div class="linha"><a class="btn a" href="#aula/${esc(a.id)}">${ic("play")}Continuar</a><button class="btn f" style="color:var(--branco)" type="button" data-foco="${esc(a.id)}">${ic("focus")}Modo foco</button></div>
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
      <section class="cartao" aria-labelledby="t-rendas"><div class="topo-c"><h2 id="t-rendas" style="margin:0">Rendas da onda 0</h2><a href="#negocios" class="btn pq f">Ver todas ${ic("chev", "i16")}</a></div>
        <div class="grade g4">${onda0.map((o) => `<div><span class="etiqueta ${o.estagio === "lancado" ? "ok" : "ne"}">${esc(estagio(o.estagio))}</span><h3 style="margin-top:8px">${esc(o.nome)}</h3><small style="color:var(--texto-2)">${esc(o.proximo).slice(0, 90)}</small></div>`).join("")}</div></section>
    </div>`;
  };

  // Estudar: o coração inspirado nas plataformas de ensino
  // ---------- Estudar (ADR 0026, ampliado em 30/11): Hoje, Trilhas, Conteúdos, Revisar, Leituras, Validar notas, Carreira, Progresso ----------
  // Rotina real (CONTINUAR.md): ~20 h por semana; 4 h por dia é bônus, nunca dívida.
  const ROTINA = [["Domingo", "folga"], ["Segunda", "ofício e setup"], ["Terça", "base do Akita"], ["Quarta", "ofício e setup"], ["Quinta", "bloco profundo"], ["Sexta", "matemática"], ["Sábado", "ofício leve e física"]];
  let filtroConteudo = "todos";
  telas.estudar = () => {
    return `<h1>Estudar</h1><p class="sub" style="margin-bottom:8px">${D.trilhas.length} trilhas e ${Object.keys(assuntos).length} assuntos do seu mapa de estudo. Uma porta só: o próximo bloco.</p>${selo(TELA("estudar").elementos)}`
      + comAbas("estudar", [["hoje", "Hoje", hoje], ["trilhas", "Trilhas", trilhas], ["conteudos", "Conteúdos", conteudos], ["revisar", "Revisar", revisar], ["leituras", "Leituras", leituras], ["validar", "Validar notas", validar], ["carreira", "Carreira", carreira], ["progresso", "Progresso", progresso]]);

    function hoje() {
      const a = assuntos[atual]; const nv = nivel[atual] || 0; const m = moduloDe(atual);
      const dia = new Date().getDay(); const [nomeDia, foco] = ROTINA[dia];
      const proximos = Object.values(assuntos).filter((x) => situacao(x) === "livre").slice(0, 3);
      return `<section class="heroi" style="margin-bottom:16px"><div><span class="rotulo">${esc(nomeDia)} · ${esc(foco)}</span>
          <h2>${dia === 0 ? "Hoje é folga. Descansar também é plano." : `${esc(a.id)} · ${esc(a.titulo)}`}</h2>
          <p>${dia === 0 ? "Nada a cobrar hoje. Amanhã o Professor retoma do ponto em que você parou." : `Próximo nível: ${esc(NIVEIS[Math.min(nv + 1, 4)])}. 4 h por dia é bônus, nunca dívida.`}</p>
          ${dia === 0 ? "" : `<div class="linha"><a class="btn a" href="#aula/${esc(a.id)}">${ic("play")}Começar o bloco</a><button class="btn f" style="color:var(--branco)" type="button" data-foco="${esc(a.id)}">${ic("focus")}Modo foco</button></div>`}</div>
          <div class="anel" style="--v:${(nv / 4) * 100}"><span>${nv}/4</span></div></section>
        <div class="grade g3">
          <section class="cartao"><h2>${ic("book", "i16")} Ler</h2>${m && m.ler.length ? `<ul class="lista">${m.ler.map((l) => `<li><div class="cresce"><strong>${esc(l.obra)}</strong><br><small>${esc(l.trecho)}</small></div></li>`).join("")}</ul>` : `<p style="color:var(--texto-2)">Sem leitura indicada no currículo para ${esc(a.id)}.</p>`}</section>
          <section class="cartao"><h2>${ic("video", "i16")} Assistir antes</h2>${m && m.assistir.length ? `<ul class="lista">${m.assistir.map((v) => `<li><div class="cresce"><a href="${esc(v.url)}" target="_blank" rel="noopener noreferrer">${esc(v.titulo)}</a><br><small>${esc(v.plataforma)} · abre fora; o vídeo nunca entra no setup</small></div></li>`).join("")}</ul>` : `<p style="color:var(--texto-2)">Nenhum curso indicado para ${esc(a.id)}.</p>`}</section>
          <section class="cartao"><h2>${ic("calendar", "i16")} Sua semana</h2><ul class="lista">${ROTINA.slice(1).concat([ROTINA[0]]).map(([d, f]) => `<li style="padding:6px 0"><div class="cresce"><strong${d === nomeDia ? ' style="color:var(--acao)"' : ""}>${esc(d)}</strong> · <small>${esc(f)}</small></div></li>`).join("")}</ul>
            <p style="font-size:12px;color:var(--texto-2);margin:8px 0 0">Provas e entregas da Licenciatura entram aqui pelo Google Agenda, se você decidir conectar (falta).</p></section></div>
        <section class="cartao" style="margin-top:16px"><span class="rotulo">Liberados para depois</span>
          <ul class="lista" style="margin-top:8px">${proximos.map((x) => `<li><span class="estado livre">${ic("play", "i16")}</span><div class="cresce"><a href="#aula/${esc(x.id)}">${esc(x.id)} · ${esc(x.titulo)}</a><br><small>${esc(nomeTrilha(x.trilha))}</small></div></li>`).join("") || "<li>Nada liberado: passe na prova do assunto atual.</li>"}</ul></section>`;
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
    function revisar() {
      const erros = [["0.1", "conceito", "Confundi condição necessária com suficiente"], ["0.1", "atenção", "Troquei o sinal da negação"], ["0.2", "procedimento", "Pulei um passo da tabela-verdade"]];
      return `<div class="grade g4">
          <section class="cartao"><span class="rotulo">Cartões vencidos</span><p class="num" style="font-size:28px;margin:4px 0">12</p><small style="color:var(--texto-2)">Anki, intervalos crescentes</small></section>
          <section class="cartao"><span class="rotulo">Erros no caderno</span><p class="num" style="font-size:28px;margin:4px 0">${erros.length}</p><small style="color:var(--texto-2)">viram questão da próxima prova</small></section>
          <section class="cartao"><span class="rotulo">Fichas a refazer</span><p class="num" style="font-size:28px;margin:4px 0">1</p><small style="color:var(--texto-2)">0.1 · sem consulta, em 7 dias</small></section>
          <section class="cartao"><span class="rotulo">Simulado intercalado</span><p class="num" style="font-size:28px;margin:4px 0">10</p><small style="color:var(--texto-2)">questões de assuntos já feitos</small></section></div>
        <div class="linha" style="margin:16px 0"><button class="btn p" type="button" data-toast="No real: just professor revisar (automático). Abre os cartões vencidos em blocos de 10.">${ic("rotate")}Revisar 10 cartões</button>
          <button class="btn" type="button" data-toast="Falta (A3): simulado que mistura questões de assuntos diferentes já estudados; misturar ajuda a lembrar mais do que repetir um assunto só.">${ic("target")}Fazer simulado intercalado</button></div>
        <section class="cartao"><div class="topo-c"><h2 style="margin:0">Caderno de erros</h2><span class="exemplo">exemplo</span></div>
          <table class="tabela"><thead><tr><th>Assunto</th><th>Tipo</th><th>O que aconteceu</th><th></th></tr></thead><tbody>${erros.map(([a, t, o]) => `<tr><td class="num">${a}</td><td><span class="etiqueta ${t === "conceito" ? "er" : t === "atenção" ? "al" : "ne"}">${t}</span></td><td>${esc(o)}</td><td><small>vira questão e cartão</small></td></tr>`).join("")}</tbody></table>
          <div class="linha" style="margin-top:12px"><button class="btn pq" type="button" data-receita="erro">${ic("pencil", "i16")}Registrar um erro</button><button class="btn pq" type="button" data-receita="atrito">Registrar o que travou</button></div></section>`;
    }
    function leituras() {
      const sit = { tenho: ["ok", "você tem"], comprar: ["al", "comprar"], "gratis-online": ["ne", "grátis online"] };
      return `<div class="grade g-cards">${D.biblioteca.livros.map((l) => { const [cor, txt] = sit[l.situacao] || ["ne", l.situacao];
          return `<section class="cartao"><div class="topo-c"><span class="etiqueta ${cor}">${esc(txt)}</span><small style="color:var(--texto-2)">${l.assuntos.map(esc).join(", ")}</small></div><h3>${esc(l.titulo)}</h3><small style="color:var(--texto-2)">${esc(l.autor)}</small></section>`; }).join("")}</div>
        <section class="cartao" style="margin-top:16px"><div class="topo-c"><h2 style="margin:0">${ic("pencil", "i16")} Registro de leitura</h2><span class="exemplo">exemplo</span></div>
          <ul class="lista"><li><div class="cresce"><strong>Matemática Básica</strong> · Parte I<br><small>12 páginas hoje · resumo com as suas palavras, ligado ao 0.2</small></div></li></ul>
          <div class="quadro"><b>Regra da biblioteca</b>${esc(D.biblioteca.regra)}</div>
          <button class="btn pq" type="button" data-receita="livros">${ic("book", "i16")}Ver a biblioteca no terminal</button></section>`;
    }
    function validar() {
      const passos = [["Cada afirmação tem fonte", "o fontes citar confere o trecho letra por letra na fonte original", "ok"], ["Termos do glossário", "cada termo bate com a definição da fonte", "ok"], ["Contradições", "a IA local aponta onde a nota diverge das fontes; ela não reescreve a sua nota", "al"], ["Exercícios conferem", "N1 a N4 cobram o que a nota diz", "ne"], ["Revisão de quem sabe", "professor da Licenciatura ou mentor confirma; sem isso a nota não vira livro nem aula paga", "ne"]];
      const notas = [["0.1 · Lógica proposicional", "aprovada pela revisão humana", "ok"], ["0.2 · Linguagem matemática e lógica", "1 contradição para você olhar", "al"], ["0.5 · Representação de números", "aguardando a sua escrita", "ne"]];
      return `<p class="sub" style="margin-bottom:12px">Como aluno, você não consegue garantir sozinho que a nota está certa. Por isso cada nota passa por 5 checagens antes de virar aula, livro ou conteúdo.</p>
        <div class="grade g2" style="align-items:start">
          <section class="cartao"><h2>As 5 checagens</h2><ol class="lista">${passos.map(([t, d], i) => `<li><span class="estado livre">${i + 1}</span><div class="cresce"><strong>${esc(t)}</strong><br><small>${esc(d)}</small></div></li>`).join("")}</ol></section>
          <section class="cartao"><div class="topo-c"><h2 style="margin:0">Suas notas</h2><span class="exemplo">exemplo</span></div><ul class="lista">${notas.map(([n, s, c]) => `<li><div class="cresce"><strong>${esc(n)}</strong><br><small>${esc(s)}</small></div><span class="etiqueta ${c}">${c === "ok" ? "validada" : c === "al" ? "atenção" : "pendente"}</span></li>`).join("")}</ul>
            <button class="btn p" type="button" style="margin-top:12px" data-toast="Falta (P0): validar roda as checagens 1 a 4 no notebook e põe a nota na fila de revisão humana; nada é publicado antes do seu ok.">${ic("check", "i16")}Validar uma nota</button></section></div>
        <section class="cartao" style="margin-top:16px"><h2>${ic("artigo", "i16")} Glossário</h2><p style="color:var(--texto-2);margin:0">Falta (A3): cada termo com a definição da fonte e <strong>onde você vai usá-lo</strong> no setup (por exemplo, "commit" ligado ao Git das camadas Windows e Linux), para estudar já sabendo para que serve.</p></section>`;
    }
    function carreira() {
      return `<p class="sub" style="margin-bottom:12px">O Recrutador transforma o que você estudou em respostas de entrevista e te avalia como entrevistador. ${esc(D.recrutador.pronto)}</p>
        <div class="grade g-cards">${D.recrutador.formatos.map((f) => `<section class="cartao"><h3>${esc(f.nome)}</h3><small style="color:var(--texto-2)">${esc(f.estilo)}</small><div class="linha" style="margin-top:12px"><span class="etiqueta ne">0 de 3 simulações</span><button class="btn pq p" type="button" data-receita="recrutador">Simular</button></div></section>`).join("")}</div>
        <section class="cartao" style="margin-top:16px"><h2>Escala do entrevistador</h2><ul class="lista">${Object.entries(D.recrutador.escala).map(([n, t]) => `<li><span class="nivel">${esc(n)}</span><div class="cresce">${esc(t)}</div></li>`).join("")}</ul></section>
        <h2 style="margin-top:24px">Certificações</h2>
        <div class="grade g3">${D.certificacoes.map((t) => `<section class="cartao"><span class="rotulo">${esc(t.nome)}</span><ul class="lista" style="margin-top:8px">${t.itens.slice().sort((a, b) => a.ordem - b.ordem).map((i) => `<li>${ic("award", "i16")}<div class="cresce">${esc(i.nome)}<br><small>${esc(i.status)}</small></div></li>`).join("")}</ul></section>`).join("")}</div>`;
    }
    function progresso() {
      const totalMin = D.modulos.reduce((s, m) => s + (m.min || 0), 0);
      const feitos = D.modulos.filter((m) => (nivel[m.etapa] || 0) >= 3).reduce((s, m) => s + (m.min || 0), 0);
      const semanas = Math.ceil((totalMin - feitos) / 60 / semana.meta);
      return `<div class="grade g4">
          <section class="cartao"><span class="rotulo">Currículo</span><p class="num" style="font-size:24px;margin:4px 0">${D.modulos.length} módulos</p><small style="color:var(--texto-2)">${Math.round(totalMin / 60)} h estimadas no total</small></section>
          <section class="cartao"><span class="rotulo">Previsão a 20 h/semana</span><p class="num" style="font-size:24px;margin:4px 0">~${semanas} semanas</p><small style="color:var(--texto-2)">estimativa pelo tempo de cada módulo</small></section>
          <section class="cartao"><span class="rotulo">Retenção nas revisões</span><p class="num" style="font-size:24px;margin:4px 0">—</p><small style="color:var(--texto-2)">acerto no Anki (falta medir)</small></section>
          <section class="cartao"><span class="rotulo">Estimado × real</span><p class="num" style="font-size:24px;margin:4px 0">—</p><small style="color:var(--texto-2)">vem do just atrito</small></section></div>
        <section class="cartao" style="margin-top:16px"><div class="topo-c"><h2 style="margin:0">Níveis do Professor</h2><span class="exemplo">exemplo</span></div>
          <div class="grade g4">${[1, 2, 3, 4].map((n) => { const q = Object.values(nivel).filter((v) => v >= n).length; return `<div><span class="num" style="font-size:24px">${q}</span><br><small style="color:var(--texto-2)">${esc(NIVEIS[n])}</small></div>`; }).join("")}</div>
          <p style="margin:12px 0 0;font-size:13px;color:var(--texto-2)">“Ensinou” só vale quando você dá a aula de verdade (docs/professor/metodo.md).</p></section>
        <section class="cartao" style="margin-top:16px"><div class="topo-c"><h2 style="margin:0">Sua semana</h2><span class="exemplo">exemplo</span></div>
          <div class="linha" style="justify-content:space-between"><span><span class="num" style="font-size:24px">${semana.horas}</span> / ${semana.meta} h</span><span class="etiqueta ac">${ic("flame", "i16")}${semana.sequencia} dias seguidos</span></div>
          <div class="progresso p" style="margin-top:8px"><i style="width:${(100 * semana.horas) / semana.meta}%"></i></div></section>`;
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
      case "ficha": return `<p>Feche tudo e escreva a ficha dupla: a ideia, o código, por que importa e a ligação com o próximo assunto. Ela vira material de aula e resposta de entrevista (Recrutador).</p><div class="quadro"><b>Pare e responda</b>Ensine em 3 a 5 frases, sem jargão.</div><button class="btn" type="button" data-toast="Falta (P0): validar confere cada afirmação na fonte, aponta contradições pela IA local e põe a nota na fila de revisão humana.">${ic("check", "i16")}Validar esta nota</button>`;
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
  telas.guardar = () => { const aba = abaDe.guardar === "varredura" ? "varredura" : "guardar";
    return `<h1>Guardar material</h1><p class="sub">Uma porta só para tudo que você quer pôr no setup. Fica em ${esc("~/AMtech")}: fora do Git e no backup diário.</p>
    <div class="abas" role="tablist"><button class="aba" role="tab" type="button" data-aba="guardar:guardar" aria-selected="${aba === "guardar"}">Guardar</button><button class="aba" role="tab" type="button" data-aba="guardar:varredura" aria-selected="${aba === "varredura"}">Varredura automática</button></div>
    ${aba === "varredura" ? varredura() : guardarManual()}`; };
  function varredura() {
    const v = D.materiais.varredura; const nomes = Object.fromEntries(DESTINOS.map((d) => [d.id, d.nome]));
    const lote = [["estudo", 14], ["aulas", 6], ["editora", 4], ["midia", 9], ["clientes", 2], ["pessoal", 3]];
    return `<div class="grade g2" style="align-items:start">
      <section class="cartao"><div class="topo-c"><h2 style="margin:0">${ic("search", "i16")} O que o setup vasculha</h2><span class="etiqueta ne">toda noite às ${esc(v.horario)}</span></div>
        <ul class="lista">${v.fontes.map((f) => `<li>${ic(f.tipo === "drive" ? "fora" : "caixa", "i16")}<div class="cresce"><strong>${esc(f.nome)}</strong><br><code class="cmd">${esc(f.caminho)}</code> <span class="etiqueta ok">só leitura</span></div><span class="etiqueta ${f.fase === "M1" ? "ac" : "ne"}">${esc(f.fase)}</span></li>`).join("")}</ul>
        <p style="font-size:13px;color:var(--texto-2)">Nunca altera, move ou apaga a origem. Classifica por regra (0 tokens) e, na dúvida, pela IA local (R$ 0); nada vai para IA na nuvem.</p>
        <div class="linha"><button class="btn p" type="button" data-toast="No real (fase M1): just minerar roda agora e avisa quando o lote estiver pronto.">${ic("search", "i16")}Varrer agora</button>
        <button class="btn" type="button" data-toast="Fase M2: o rclone abre o navegador uma vez para você autorizar o Drive só para leitura; o token fica cifrado, com a senha no KeePassXC.">${ic("fora", "i16")}Autorizar o Drive</button></div></section>
      <section class="cartao"><div class="topo-c"><h2 style="margin:0">${ic("bell", "i16")} Último lote</h2><span class="exemplo">exemplo</span></div>
        <p style="margin:0 0 8px"><span class="num" style="font-size:24px">${lote.reduce((s, x) => s + x[1], 0)}</span> arquivos novos desde ontem</p>
        <ul class="lista">${lote.map(([d, n]) => `<li><span class="etiqueta ${d === "pessoal" ? "er" : "ne"}">${esc(nomes[d])}</span><div class="cresce"><small>${d === "pessoal" ? "não convertidos: só o nome aparece" : d === "aulas" ? "2 com alerta de dado de aluno" : "convertidos e prontos para guardar"}</small></div><span class="num">${n}</span></li>`).join("")}</ul>
        <div class="linha" style="margin-top:12px"><button class="btn p" type="button" data-toast="Foi para “Para você decidir”: aprovar o lote copia para ~/AMtech; você pode ajustar item por item antes.">Revisar e aprovar o lote</button></div>
        <p style="font-size:13px;color:var(--texto-2)">O primeiro lote, com tudo o que já existe, sai em partes de ${v.lote_maximo} arquivos.</p></section></div>`;
  }
  function guardarManual() { return `
    <div class="grade g2" style="align-items:start">
      <section class="cartao">
        <label class="soltar" id="soltar" for="arquivos">${ic("caixa", "i28")}<strong>Solte arquivos aqui ou toque para escolher</strong><span>Nada sai deste navegador. No real, o just guardar move só depois do seu ok.</span></label>
        <input type="file" id="arquivos" multiple hidden data-arquivos>
        <div id="lista-arquivos" style="margin-top:12px"></div>
      </section>
      <section class="cartao"><h2>Para onde cada coisa vai</h2><ul class="lista">${DESTINOS.slice().sort((a, b) => a.ordem - b.ordem).map((d) => `<li><span class="etiqueta ${d.ia_nuvem === "nunca" ? "er" : d.ia_nuvem === "sim" ? "ok" : "al"}">${esc(d.nome)}</span><div class="cresce"><small>${esc(d.exemplos)}</small><br><code class="cmd">${esc(d.pasta)}</code> · <small>${esc(IA_TXT[d.ia_nuvem])}</small></div></li>`).join("")}</ul>
        <div class="quadro"><b>Do celular, sem nuvem</b>Solte o arquivo na pasta Entrada do Syncthing. Ele chega em <code class="cmd">${esc(D.materiais.entrada_celular)}</code> quando o notebook estiver ligado e aparece aqui para você decidir o destino.</div></section>
    </div>
    <section class="cartao" style="margin-top:16px"><h2>${ic("caixa", "i16")} Organizar a pasta Downloads</h2><p style="color:var(--texto-2);margin:0 0 8px">tools/organizar separa os Downloads por tipo. Por padrão só mostra o que faria; mover pede o seu ok.</p><button class="btn pq" type="button" data-toast="No notebook: python3 tools/organizar/downloads.py (só mostra). Com --aplicar, move de verdade.">Ver o que seria organizado</button></section>`; }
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

  telas.delegar = () => cabecalho("delegar", "Escreva do seu jeito. A Central tenta a regra fixa (0 tokens), depois a IA local (R$ 0) e nunca chama IA paga sozinha.") + comAbas("delegar", [["conversa", "Conversa", () => `
    <section class="cartao"><div class="conversa" id="conversa">
      <div class="msg">Oi, Alan. O que você quer que eu faça? Rodo sozinho só o que é automático; o resto pede um clique ou vai para “Para você decidir”.</div>
    </div>
    <form class="caixa-pedido" id="form-pedido"><input id="pedido" placeholder="Ex.: como está o backup?" aria-label="O que você quer fazer?" autocomplete="off"><button class="btn p" type="submit">${ic("send")}Pedir</button></form>
    <div class="chips">${["o que estudo hoje?", "guardar um material", "como está o backup?", "aprovar o PR 53", "criar uma landing page para o mini-curso"].map((c) => `<button class="chip" type="button" data-chip="${esc(c)}">${esc(c)}</button>`).join("")}</div></section>`],
    ["celular", "Celular e contexto", () => `<div class="grade g3" style="align-items:start">
        <section class="cartao"><h2>${ic("bell", "i16")} Bot do Telegram</h2><p style="font-size:13px;color:var(--texto-2);margin:0 0 8px">Responde só ao seu chat e só a comandos fixos (tools/remoto). Nada de comando livre.</p><span class="etiqueta al">parcial</span></section>
        <section class="cartao"><h2>${ic("clock", "i16")} Fila de pedidos do celular</h2><p style="font-size:13px;color:var(--texto-2);margin:0 0 8px">Cada pedido vira um ramo com as mudanças, feito pela melhor IA disponível, e espera o seu ok.</p><button class="btn pq p" type="button" data-receita="fila">Ver a fila</button></section>
        <section class="cartao"><h2>${ic("artigo", "i16")} Contexto para outra IA</h2><p style="font-size:13px;color:var(--texto-2);margin:0 0 8px">Pacote curto para abrir uma conversa nova sem colar o repositório inteiro (tools/sessao). Roda só no terminal, por decisão da allowlist.</p><code class="cmd">python3 tools/sessao/contexto.py --inicio</code></section></div>`]]);

  function rotear(texto) {
    const t = texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (/perguntar|pergunta aos|nos meus materiais/.test(t)) return "#perguntar";
    if (/guardar|material|arquivo|upload|subir arquivo/.test(t)) return "#guardar";
    const alvo = MENU.concat([{ id: "setup", nome: "modo tecnico" }, { id: "negocios", nome: "rendas" }, { id: "criar", nome: "aulas" }]).find((m) => t.includes(m.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()) && /abrir|ir para|ver|mostrar|tela/.test(t));
    return alvo ? "#" + alvo.id : null;
  }
  function responder(texto) {
    const t = texto.toLowerCase(); let degrau, resposta, cls;
    if (/estud|backup|agora|servi/.test(t)) { degrau = "Regra fixa · 0 tokens"; cls = "ok"; resposta = /estud/.test(t) ? `Hoje: ${atual} · ${assuntos[atual].titulo}, bloco 2. Rodei just professor hoje (automático).` : "Último backup às 22h30, snapshot conferido. Rodei just validar (automático)."; }
    else if (/aprov|pagar|publicar|comprar|merge/.test(t)) { degrau = "Decisão sua · 0 tokens"; cls = "al"; resposta = "Isso é decisão sua: coloquei em “Para você decidir”, com validade de 30 min."; }
    else { degrau = "IA local · R$ 0"; cls = "ac"; resposta = "Entendi como trabalho de código. Plano: 1) pedir à fila (just pedir), 2) PR em rascunho, 3) prévia para você conferir. Rodar o plano?"; }
    return `<div class="msg"><div class="degraus"><span class="etiqueta ${cls}">${degrau}</span></div>${esc(resposta)}${cls === "ac" ? `<div class="linha" style="margin-top:8px"><button class="btn pq p" type="button" data-toast="No real: o plano vai para a fila e aparece aqui com progresso ao vivo.">Executar plano</button></div>` : ""}</div>`;
  }

  // ---------- Abas comuns a toda tela (ADR 0028): Comandos, Camadas e Jornadas cobrem 100% do setup ----------
  const abaDe = {}; let filtroCamadas = "";
  const TELA = (id) => D.telas.find((t) => t.id === id);
  const NIVEL_ROT = { automatico: "roda direto", avisa: "roda e avisa", "pede-ok": "pede seu ok", "so-terminal": "só no terminal" };
  const NIVEL_COR = { automatico: "ok", avisa: "ne", "pede-ok": "al", "so-terminal": "er" };
  const blocosPorCamada = {};
  D.blocos.forEach((b) => (blocosPorCamada[b.camada] = blocosPorCamada[b.camada] || []).push(b));
  const blocoPorId = Object.fromEntries(D.blocos.map((b) => [b.id, b]));
  const camadaPorId = Object.fromEntries(D.camadas.map((c) => [c.id, c]));
  function comAbas(id, proprias) {
    const t = TELA(id); const abas = proprias.slice();
    if (t.receitas.length) abas.push(["comandos", `Comandos (${t.receitas.length})`, () => abaComandos(t)]);
    if (t.camadas.length) abas.push(["camadas", `Camadas (${t.camadas.length})`, () => abaCamadas(t)]);
    if (t.fluxos.length) abas.push(["jornadas", `Jornadas (${t.fluxos.length})`, () => abaJornadas(t)]);
    const atualAba = abas.some((a) => a[0] === abaDe[id]) ? abaDe[id] : abas[0][0];
    return `<div class="abas" role="tablist">${abas.map(([a, n]) => `<button class="aba" role="tab" type="button" data-aba="${id}:${a}" aria-selected="${a === atualAba}">${n}</button>`).join("")}</div>
      <div role="tabpanel">${abas.find((a) => a[0] === atualAba)[2]()}</div>`;
  }
  function abaComandos(t) {
    return `<p class="sub" style="margin-bottom:12px">Receitas da allowlist (data/central.json) desta tela. Nada fora daqui roda pela Central.</p>
      <ul class="cartao lista" style="padding:4px 16px">${t.receitas.map((n) => { const r = D.receitas.lista[n];
        return `<li>${ic("terminal", "i16")}<div class="cresce"><code class="cmd">just ${esc(n)}</code> <span class="etiqueta ${NIVEL_COR[r.nivel]}">${NIVEL_ROT[r.nivel]}</span>${r.celular ? ' <span class="etiqueta ne">no celular</span>' : ""}<br><small>${esc(r.descricao)}</small></div>
          <button class="btn pq ${r.nivel === "so-terminal" ? "" : "p"}" type="button" data-receita="${esc(n)}">${r.nivel === "so-terminal" ? "Ver" : "Rodar"}</button></li>`; }).join("")}</ul>`;
  }
  function abaCamadas(t) {
    const f = filtroCamadas.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const casa = (b) => !f || (b.rotulo + " " + b.descricao).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().includes(f);
    return `<input class="busca-campo" type="search" placeholder="Filtrar ferramentas e peças desta tela" value="${esc(filtroCamadas)}" data-filtro-camadas aria-label="Filtrar">
      ${t.camadas.map((c) => { const bs = (blocosPorCamada[c] || []).filter(casa); if (!bs.length) return "";
        return `<div class="camada-titulo"><h2 style="margin:0">${esc(camadaPorId[c].titulo)}</h2><small>${bs.length} de ${(blocosPorCamada[c] || []).length}</small></div>
          <p style="margin:4px 0 0;color:var(--texto-2);font-size:13px">${esc(camadaPorId[c].ponte)}</p>
          <div class="blocos">${bs.map((b) => `<div class="bloco" id="b-${esc(b.id)}"><h3>${esc(b.rotulo)}<span>${b.futuro ? '<span class="etiqueta ne">futuro</span>' : ""}${b.conta ? ' <span class="etiqueta ac">conta</span>' : ""}</span></h3><p>${esc(b.descricao)}</p></div>`).join("")}</div>`; }).join("") || `<p>Nada com “${esc(filtroCamadas)}” nesta tela.</p>`}`;
  }
  function abaJornadas(t) {
    return `<p class="sub" style="margin-bottom:12px">Fluxos de ponta a ponta do setup (data/ecossistema.json). Abra um e peça ao Delegar o próximo passo.</p>
      ${t.fluxos.map((fid) => { const fl = D.fluxos.find((x) => x.id === fid);
        return `<details class="jornada"><summary>${ic("chev", "i16")}${esc(fl.titulo)}<small style="margin-left:auto;color:var(--texto-2)">${fl.passos.length} passos</small></summary>
          <ol>${fl.passos.map((p) => `<li><strong>${esc((blocoPorId[p.bloco] || {}).rotulo || p.bloco)}</strong> · ${esc(p.descricao)}</li>`).join("")}</ol>
          <div style="padding:0 16px 16px"><button class="btn pq p" type="button" data-jornada="${esc(fl.titulo)}">${ic("send", "i16")}Pedir o próximo passo</button></div></details>`; }).join("")}`;
  }
  const MARCA = { pronto: '<i class="bolinha pronto" aria-hidden="true"></i>', parcial: '<i class="bolinha parcial" aria-hidden="true"></i>', falta: '<i class="bolinha falta" aria-hidden="true"></i>' };
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  function contagem(els) { const c = { pronto: 0, parcial: 0, falta: 0 }; els.forEach((e) => c[e.estado]++); return c; }
  function selo(els) { const c = contagem(els);
    return `<a class="selo-estado" href="#setup" data-ir-requisitos title="Ver todos os requisitos">${MARCA.pronto} ${plural(c.pronto, "pronto", "prontos")} · ${MARCA.parcial} ${plural(c.parcial, "parcial", "parciais")} · ${MARCA.falta} ${c.falta === 1 ? "1 falta" : c.falta + " faltam"}</a>`; }
  function cabecalho(id, sub) { const t = TELA(id); return `<h1>${esc(t.nome)}</h1><p class="sub" style="margin-bottom:8px">${esc(sub || t.trabalho)}</p>${selo(t.elementos)}`; }

  telas.criar = () => cabecalho("criar") + comAbas("criar", [
    ["aulas", "Aulas", () => { const comAula = Object.values(assuntos).filter((a) => a.escrito);
      return `<div class="grade g2">
        <section class="cartao"><h2>Pronto para virar aula</h2><ul class="lista">${comAula.map((a) => `<li><span class="estado feito">${ic("check", "i16")}</span><div class="cresce">${esc(a.id)} · ${esc(a.titulo)}<br><small>plano · slides · lista N1–N4 · gabarito · roteiro de 50 min</small></div><button class="btn pq" type="button" data-toast="Foi para “Para você decidir”: liberar ${esc(a.id)} no Instituto vira um PR em rascunho no repositório do Instituto.">Liberar</button></li>`).join("")}</ul></section>
        <section class="cartao"><div class="topo-c"><h2 style="margin:0">Suas turmas</h2><span class="exemplo">exemplo</span></div><ul class="lista">
          <li>${ic("cap", "i16")}<div class="cresce">Técnico em Desenvolvimento de Sistemas · 1º ano<br><small>próxima: Lógica de programação</small></div></li>
          <li>${ic("cap", "i16")}<div class="cresce">Técnico em Informática · 2º ano<br><small>próxima: Arquitetura de computadores</small></div></li></ul>
          <p style="font-size:13px;color:var(--texto-2)">Aqui nunca aparece nome, nota, foto ou voz de aluno.</p>
          <button class="btn" type="button" data-toast="No real: just documentos (fábrica de documentos da escola, modelo da escola).">Gerar documento da escola</button></section></div>`; }],
    ["conteudo", "Conteúdo", () => `<div class="grade g2">
        <section class="cartao"><h2>${ic("video", "i16")} Videoaulas e posts</h2><p style="color:var(--texto-2)">Gravação (OBS), edição (DaVinci ou Kdenlive) e legenda (Whisper local) no notebook; o arquivo final vai para ~/AMtech/midia.</p><a class="btn" href="#guardar">${ic("caixa", "i16")}Guardar um conteúdo</a></section>
        <section class="cartao"><h2>${ic("clock", "i16")} Pipeline de conteúdo</h2><span class="etiqueta al">parado por decisão</span><p style="color:var(--texto-2)">O timer precisa de chave de API paga, que você decidiu não criar (FinOps). Rever em 20/01/2027 (ADR 0022).</p></section></div>`],
    ["livros", "Livros", () => `<section class="cartao"><span class="etiqueta al">${esc(D.livros_estado)}</span>${D.livros.map((l) => `<h2 style="margin:12px 0 4px">${esc(l.titulo)}</h2><p style="margin:0;color:var(--texto-2)">${esc(l.subtitulo)}</p>`).join("")}
        <p style="font-size:13px;color:var(--texto-2);margin-top:12px">Referências e trechos citados ficam em ~/AMtech/editora (Guardar material); só trecho curto, sempre com a fonte.</p></section>`],
  ]);

  telas.negocios = () => cabecalho("negocios") + comAbas("negocios", [
    ["rendas", "Rendas", () => {
      const estagios = ["construcao", "validacao", "lancado"]; const outros = D.ofertas.filter((o) => !estagios.includes(o.estagio));
      const col = (titulo, lista) => `<div class="coluna"><h3>${titulo}<span class="num">${lista.length}</span></h3>${lista.map((o) => `<div class="cartao"><span class="etiqueta ${o.onda === 0 ? "ac" : "ne"}">onda ${o.onda}</span><h3 style="margin-top:8px">${esc(o.nome)}</h3><small style="color:var(--texto-2)">${esc(D.frentes[o.frente] || o.frente)}</small>${o.metrica ? `<p style="margin:8px 0 0;font-size:12px">${ic("target", "i16")} ${esc(o.metrica)}</p>` : ""}</div>`).join("")}</div>`;
      return `<div class="grade g4" style="margin-bottom:24px">
        <div class="cartao"><span class="rotulo">Hora mínima</span><p class="num" style="font-size:24px;margin:4px 0">R$ 45</p><small style="color:var(--texto-2)">regra do plano</small></div>
        <div class="cartao"><span class="rotulo">Teto extra</span><p class="num" style="font-size:24px;margin:4px 0">7 h/sem</p><small style="color:var(--texto-2)">regra do plano</small></div>
        <div class="cartao"><span class="rotulo">Horas em renda</span><p class="num" style="font-size:24px;margin:4px 0">—</p><small style="color:var(--texto-2)">ActivityWatch (fase A4)</small></div>
        <div class="cartao"><span class="rotulo">Portão</span><p class="num" style="font-size:24px;margin:4px 0">3 meses</p><small style="color:var(--texto-2)">por oferta</small></div></div>
        <div class="colunas">${col("Construção", D.ofertas.filter((o) => o.estagio === "construcao"))}${col("Validação", D.ofertas.filter((o) => o.estagio === "validacao"))}${col("Lançado", D.ofertas.filter((o) => o.estagio === "lancado"))}${col("Ideia e fila", outros)}</div>`; }],
    ["empresas", "Empresas", () => `<p class="sub" style="margin-bottom:12px">As ${D.empresas.length} empresas do Grupo AMtech Digital (data/empresas.json). CNPJ só quando cada uma faturar. A planta de cada uma (produtos, sistemas, processos, custos) vem na conversa das empresas.</p>
        <div class="grade g-cards">${D.empresas.map((e) => `<section class="cartao" data-empresa><div class="topo-c"><h3 style="margin:0">${esc(e.nome)}</h3><span class="etiqueta ${e.estado === "ativa" ? "ok" : "ne"}">${esc(e.estado)} · etapa ${e.etapa}</span></div><p style="margin:8px 0 6px">${esc(e.faz)}</p><small style="color:var(--texto-2)">Para: ${esc(e.para_quem)}</small></section>`).join("")}</div>`],
    ["sites", "Sites de clientes", () => `<p class="sub" style="margin-bottom:12px">Kit de sites (data/kitsites.json): a renda da onda 0. Cada entrega passa pelo checklist e sai com laudo.</p>
        <div class="grade g3">${D.kitsites.pacotes.map((k) => `<section class="cartao"><h3>${esc(k.nome)}</h3><ul class="lista">${k.inclui.map((i) => `<li style="padding:4px 0"><small>${esc(i)}</small></li>`).join("")}</ul></section>`).join("")}</div>
        <div class="grade g2" style="margin-top:16px;align-items:start">
          <section class="cartao"><h2>${ic("check", "i16")} Checklist de entrega</h2><ol class="lista">${D.kitsites.entrega.map((i, n) => `<li><span class="estado livre">${n + 1}</span><div class="cresce"><small>${esc(i)}</small></div></li>`).join("")}</ol>
            <div class="linha" style="margin-top:8px"><button class="btn p pq" type="button" data-receita="site">${ic("code", "i16")}Novo site de cliente</button><button class="btn pq" type="button" data-toast="No notebook: python3 tools/kitsites/conferir.py URL gera o laudo em Markdown (nota de 0 a 100). Entrega só com 80 ou mais.">Gerar o laudo</button></div></section>
          <section class="cartao"><h2>${ic("bell", "i16")} Vigia dos sites</h2><p style="margin:0 0 8px">${D.vigia ? `${D.vigia} sites vigiados.` : "Nenhum site vigiado ainda. O primeiro cliente entra aqui: no ar, certificado e tempo de resposta."}</p>
            <h3>Relatório mensal ao cliente</h3><ul class="lista">${D.kitsites.relatorio.map((i) => `<li style="padding:4px 0"><small>${esc(i)}</small></li>`).join("")}</ul>
            <h3 style="margin-top:12px">Avaliador de modelos</h3><p style="font-size:13px;color:var(--texto-2);margin:0 0 8px">tools/avaliador julga uma pasta de modelos de site: útil, adaptar ou descartar.</p><button class="btn pq" type="button" data-toast="No notebook: python3 tools/avaliador/avaliar.py PASTA. Só lê a pasta; não apaga nada.">Avaliar modelos</button></section></div>`],
    ["radar", "Radar de revenda", () => `<section class="cartao" style="max-width:720px"><h2>${ic("target", "i16")} Vale a pena revender?</h2>
        <p style="color:var(--texto-2);margin:0 0 8px">tools/radar avalia um anúncio (preço, frete, tempo seu) e só aprova o que passa da hora mínima de R$ 45.</p>
        <div class="caixa-pedido" style="margin-top:0"><input placeholder="Cole o link ou o texto do anúncio" aria-label="Anúncio" autocomplete="off"><button class="btn p" type="button" data-toast="No notebook: python3 tools/radar/radar.py. Mostra a conta inteira: custo, horas e quanto sobra por hora.">Avaliar</button></div>
        <p style="font-size:13px;color:var(--texto-2);margin:8px 0 0">A decisão de comprar é sua; o radar só faz a conta.</p></section>`],
    ["investimentos", "Investimentos", () => `<section class="cartao" style="max-width:720px"><h2>${ic("trend", "i16")} Suas metodologias, nas 4 classes do ARCA</h2>
        <p style="margin:0 0 8px">${esc(D.investimentos.aviso)}</p>
        <div class="chips" style="margin:0 0 8px">${D.investimentos.classes.map((c) => `<span class="etiqueta ne">${esc(c)}</span>`).join("")}</div>
        <p style="font-size:13px;color:var(--texto-2);margin:0 0 8px">${D.investimentos.regras} regras suas aplicadas ao mesmo tempo. Valores, metas e carteira ficam só no notebook: não aparecem neste protótipo publicado nem vão para IA na nuvem.</p>
        <button class="btn pq" type="button" data-toast="No notebook: python3 tools/investimentos/investimentos.py com a sua planilha local. Resultado só na tela; a decisão é sua.">Aplicar às minhas planilhas</button></section>`],
    ["clientes", "Clientes", () => `<section class="cartao"><h2>Clientes</h2><p style="color:var(--texto-2)">Cada cliente tem a pasta ~/AMtech/clientes/&lt;cliente&gt; (briefing, contrato, entregas), acessos no KeePassXC e projeto no Plane. Nada de cliente vai para IA na nuvem sem termo assinado.</p>
        <div class="linha"><button class="btn p" type="button" data-receita="site">${ic("code", "i16")}Novo site de cliente</button><a class="btn" href="#guardar">${ic("caixa", "i16")}Guardar material de cliente</a></div></section>`],
  ]);

  telas.sistemas = () => cabecalho("sistemas") + comAbas("sistemas", [
    ["projetos", "Projetos", () => `<div class="grade g3">${[["AM Gestão", "Produto único: PDV, pedidos e financeiro", "construção"], ["Minha AMtech", "Este painel (Central v2)", "protótipo"], ["Instituto AMS", "Portal do aluno, outro repositório", "fase I0"]].map(([n, d, e]) => `<section class="cartao"><span class="etiqueta ne">${e}</span><h2 style="margin:8px 0 4px">${n}</h2><p style="margin:0 0 12px;color:var(--texto-2)">${d}</p><a class="btn pq" href="#delegar">${ic("send", "i16")}Pedir código</a></section>`).join("")}</div>
      <section class="cartao" style="margin-top:16px"><div class="topo-c"><h2 style="margin:0">Fila e PRs</h2><span class="exemplo">exemplo</span></div><ul class="lista">
        <li><span class="estado agora">${ic("clock", "i16")}</span><div class="cresce">PR #53 · Minha AMtech v2 (protótipo)<br><small>CI verde · espera o seu merge</small></div><button class="btn pq" type="button" data-decidir>Decidir</button></li>
        <li><span class="estado livre">${ic("code", "i16")}</span><div class="cresce">Fila vazia<br><small>o motor escolhe Claude, grátis ou local por tarefa</small></div></li></ul></section>`],
    ["garimpo", "Garimpo", garimpo],
    ["seguranca", "Segurança", () => `<p class="sub" style="margin-bottom:12px">Pentest só com termo assinado (tools/seguranca). Nos seus sistemas, use o laboratório; no de terceiros, nada roda fora do escopo.</p>
        <div class="grade g3" style="align-items:start">
          <section class="cartao"><h2>${ic("lock", "i16")} 1. Escopo</h2><p style="font-size:13px;color:var(--texto-2);margin:0 0 8px">A guarda de escopo (escopo.py) confere o termo: cliente, alvos, datas e o que é proibido. Fora dele, nada roda.</p><span class="etiqueta er">sem termo, sem teste</span></section>
          <section class="cartao"><h2>${ic("target", "i16")} 2. Nota CVSS 3.1</h2><p style="font-size:13px;color:var(--texto-2);margin:0 0 8px">A calculadora dá a nota base de cada achado, na escala usada em relatórios e CVEs.</p><button class="btn pq" type="button" data-toast="No notebook: python3 tools/seguranca/cvss.py VETOR. Na Central de verdade, vira um formulário aqui.">Calcular uma nota</button></section>
          <section class="cartao"><h2>${ic("artigo", "i16")} 3. Relatório</h2><p style="font-size:13px;color:var(--texto-2);margin:0 0 8px">O relatório junta escopo, achados com nota e correções. Binário de cliente nunca vai para IA na nuvem.</p><a class="btn pq" href="#lab/lab-seguranca">${ic("play", "i16")}Abrir o laboratório</a></section></div>`],
  ]);

  const INDICADORES = ["commit em 6 meses", "licença MIT/Apache/BSD", "poucas dependências", "tipagem forte", "sem vulnerabilidade (OSV)"];
  function garimpo() {
    const cand = [["Candidato A", "MIT", [1, 1, 1, 1, 1]], ["Candidato B", "Apache-2.0", [1, 1, 0, 1, 1]], ["Candidato C", "GPL-3.0", [1, 0, 1, 1, 1]]];
    return `<section class="cartao"><h2>${ic("search", "i16")} O que você precisa?</h2>
        <form class="caixa-pedido" style="margin-top:0" data-garimpo><input id="garimpo-pedido" placeholder="Ex.: parser de NFC-e em TypeScript" aria-label="O que garimpar" autocomplete="off"><button class="btn p" type="submit">${ic("search", "i16")}Garimpar</button></form>
        <p style="font-size:13px;color:var(--texto-2);margin:8px 0 0">G1 busca no GitHub (só repositórios públicos, token só de leitura), no grep.app e no Núcleo, e dá nota pelos 5 indicadores. Não clona nada.</p></section>
      <section class="cartao" style="margin-top:16px"><div class="topo-c"><h2 style="margin:0">Relatório</h2><span class="exemplo">exemplo de como o relatório aparece</span></div>
        <table class="tabela"><thead><tr><th>Candidato</th><th>Licença</th>${INDICADORES.map((i) => `<th>${esc(i)}</th>`).join("")}<th>Uso</th></tr></thead><tbody>
        ${cand.map(([n, l, v]) => `<tr><td><strong>${n}</strong></td><td>${l}</td>${v.map((x) => `<td>${x ? '<span class="etiqueta ok">sim</span>' : '<span class="etiqueta er">não</span>'}</td>`).join("")}<td>${l.startsWith("GPL") ? '<span class="etiqueta al">só estudo</span>' : `<button class="btn pq p" type="button" data-toast="Foi para “Para você decidir”: testar ${n} no isolamento (G2) clona num Podman sem internet e sem as suas chaves.">Testar</button>`}</td></tr>`).join("")}</tbody></table></section>
      <section class="cartao" style="margin-top:16px"><h2>${ic("lock", "i16")} G2 · do isolamento ao PR</h2><ol class="lista">
        ${["Clone num container Podman sem internet e sem as suas chaves", "tree-sitter recorta só o que foi pedido", "O agente escreve os testes; se falhar, próximo candidato", "Syft (SBOM), ScanCode (licença), OSV-Scanner e Trivy (vulnerabilidades), Semgrep e gitleaks", "PR em rascunho com src/lib/vendor/, licença e origem; o merge é seu"].map((t, i) => `<li><span class="estado livre">${i + 1}</span><div class="cresce">${t}</div></li>`).join("")}</ol></section>`;
  }

  let filtroReq = "todos";
  let filtroIdeia = "todos";
  let filtroFerr = "todos";
  function tabelaRequisitos() {
    const ok = (e) => filtroReq === "todos" || e === filtroReq;
    const c = contagem(D.rf);
    const filtros = [["todos", "Todos"], ["pronto", `${MARCA.pronto} Prontos`], ["parcial", `${MARCA.parcial} Parciais`], ["falta", `${MARCA.falta} Faltam`]];
    return `<h2 style="margin-top:24px">Requisitos funcionais <small style="color:var(--texto-2);font:400 13px var(--fonte)">${c.pronto} prontos · ${c.parcial} parciais · ${c.falta} faltam</small></h2>
      <div class="chips" role="group" aria-label="Filtrar por estado" style="margin:0 0 12px">${filtros.map(([id, n]) => `<button class="chip" type="button" data-filtro-req="${id}" aria-pressed="${id === filtroReq}">${n}</button>`).join("")}</div>
      <table class="tabela cartao"><thead><tr><th>ID</th><th>Requisito</th><th>Estado</th><th>Fase</th></tr></thead><tbody>${D.rf.filter((r) => ok(r.estado)).map((r) => `<tr><td class="num">${r.id}</td><td>${esc(r.texto)}<br><small style="color:var(--texto-2)">${esc(r.grupo)}</small></td><td>${MARCA[r.estado]} ${r.estado}</td><td><span class="etiqueta ne">${esc(r.fase)}</span></td></tr>`).join("")}</tbody></table>
      <h2 style="margin-top:24px">Requisitos não funcionais</h2>
      <table class="tabela cartao"><thead><tr><th>ID</th><th>Tipo e requisito</th><th>Meta</th><th>Estado</th></tr></thead><tbody>${D.rnf.filter((r) => ok(r.estado)).map((r) => `<tr><td class="num">${r.id}</td><td><strong>${esc(r.tipo)}</strong><br><small>${esc(r.requisito)}</small></td><td><small>${esc(r.meta)}</small></td><td>${MARCA[r.estado]} ${r.estado}</td></tr>`).join("")}</tbody></table>
      <h2 style="margin-top:24px">Páginas e elementos</h2>
      <div class="grade g-cards">${D.telas.concat(D.transversais).map((t) => { const els = t.elementos.filter((e) => ok(e.estado)); return els.length ? `<section class="cartao"><h3>${esc(t.nome)}</h3><ul class="lista">${els.map((e) => `<li style="padding:6px 0">${MARCA[e.estado]} <small>${esc(e.nome)}</small></li>`).join("")}</ul></section>` : ""; }).join("")}</div>
      <p style="font-size:13px;color:var(--texto-2);margin-top:12px">Em toda página: ${D.elementos_comuns.map(esc).join(" · ")}.</p>`;
  }
  function coberturaSetup() { const itens = Object.entries(D.cobertura); const fora = itens.filter(([, v]) => v.fora);
    return `<section class="cartao" style="margin-top:16px"><h2>Módulos e dados do setup</h2><p style="margin:0 0 8px"><span class="num">${itens.length - fora.length}</span> de ${itens.length} pastas de tools/ e arquivos de data/ têm tela; o teste falha se um novo ficar sem. Ficam fora, com motivo:</p>
      <ul class="lista">${fora.map(([k, v]) => `<li><div class="cresce"><code class="cmd">${esc(k)}</code><br><small>${esc(v.fora)}</small></div></li>`).join("")}</ul></section>`; }
  const TRANSV = (id) => D.transversais.find((t) => t.id === id);
  function cabecalhoT(id) { const t = TRANSV(id); return `<h1>${esc(t.nome)}</h1><p class="sub" style="margin-bottom:8px">${esc(t.trabalho)}</p>${selo(t.elementos)}`; }

  telas.perguntar = () => cabecalhoT("perguntar") + `
    <section class="cartao"><h2>${ic("search", "i16")} Pergunte aos seus materiais</h2>
      <form class="caixa-pedido" style="margin-top:0" data-perguntar><input id="pergunta" placeholder="Ex.: onde explico complemento de dois nas minhas notas?" aria-label="Pergunta" autocomplete="off"><button class="btn p" type="submit">${ic("search", "i16")}Perguntar</button></form>
      <p style="font-size:13px;color:var(--texto-2);margin:8px 0 0">Fase P0 (falta): a IA local responde só com o que está em ~/AMtech, citando arquivo e página; o fontes citar confere cada trecho. Resposta sem citação não vale para conteúdo.</p></section>
    <section class="cartao" style="margin-top:16px"><div class="topo-c"><h2 style="margin:0">Como a resposta vai aparecer</h2><span class="exemplo">exemplo</span></div>
      <p>Resposta curta, com cada frase ligada à fonte.</p>
      <ul class="lista"><li>${ic("artigo", "i16")}<div class="cresce"><strong>notas/0.5-representacao.md</strong><br><small>seção “Complemento de dois”, linhas 40 a 58 · trecho conferido</small></div></li>
      <li>${ic("book", "i16")}<div class="cresce"><strong>Livro que você tem, cap. 2</strong><br><small>página 37 · só o trecho citado, nunca o livro inteiro</small></div></li></ul></section>`;

  telas.auditoria = () => cabecalhoT("auditoria") + `
    <section class="cartao"><div class="topo-c"><h2 style="margin:0">Últimas ações</h2><span class="exemplo">exemplo</span></div>
      <table class="tabela"><thead><tr><th>Quando</th><th>Quem</th><th>O quê</th><th>Resultado</th></tr></thead><tbody>
      ${[["hoje 06:12", "você (celular)", "aprovou just backup", "ok"], ["hoje 06:10", "setup", "resumo da manhã", "ok"], ["ontem 23:15", "setup", "varredura das pastas (M1)", "38 novos"], ["ontem 22:30", "setup", "backup diário", "ok"]].map((l) => `<tr>${l.map((x, i) => `<td>${i === 3 ? `<span class="etiqueta ok">${esc(x)}</span>` : esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table>
      <p style="font-size:13px;color:var(--texto-2)">Na v1 a trilha já é assinada (HMAC) e conferida na tela; o filtro por área e pessoa é parcial e a exportação falta.</p></section>`;

  telas.configuracoes = () => cabecalhoT("configuracoes") + `
    <div class="grade g2" style="align-items:start">
      <section class="cartao"><h2>${ic("sidebar", "i16")} Aparência e rotina</h2><ul class="lista">
        <li><div class="cresce">Menu fixo neste aparelho</div><button class="btn pq" type="button" data-menu-config>${menuFixo ? "Ligado" : "Desligado"}</button></li>
        <li><div class="cresce">Silêncio das 22h30 às 6h30 e no domingo<br><small>parcial: a tela já mostra; os avisos ainda não respeitam</small></div><span class="etiqueta al">parcial</span></li></ul></section>
      <section class="cartao"><h2>${ic("lock", "i16")} Acesso</h2><ul class="lista">
        <li><div class="cresce">Usuários, papéis e organizações<br><small>dono, leitor e bot no banco desde a v1</small></div><span class="etiqueta al">parcial</span></li>
        <li><div class="cresce">Aparelhos e sessões abertas</div><span class="etiqueta er">falta</span></li>
        <li><div class="cresce">Login forte (código de 6 dígitos ou passkey)<br><small>obrigatório antes da caixa postal</small></div><span class="etiqueta er">falta</span></li></ul></section>
      <section class="cartao"><h2>${ic("fora", "i16")} Conexões</h2><ul class="lista">
        <li><div class="cresce">Google (Drive só leitura, Agenda só leitura)</div><span class="etiqueta er">falta</span></li>
        <li><div class="cresce">GitHub (token só leitura)</div><span class="etiqueta er">falta</span></li>
        <li><div class="cresce">E-mails pessoais (mbsync)</div><span class="etiqueta er">falta</span></li></ul></section>
    </div>`;

  telas.setup = () => cabecalho("setup") + comAbas("setup", [
    ["hoje", "Visão geral", () => `<div class="grade g4">${Object.entries(D.receitas.por_nivel).map(([k, v]) => `<div class="cartao"><span class="rotulo">${esc(NIVEL_ROT[k] || "proibidas (não aparecem)")}</span><p class="num" style="font-size:24px;margin:4px 0">${v}</p></div>`).join("")}</div>
      <div class="grade g3" style="margin-top:16px">
        <section class="cartao"><h2>${ic("rotate", "i16")} Backup</h2><p style="color:var(--texto-2)">restic todo dia às 22h30; cópia no HD externo por <code class="cmd">just backup-externo</code>.</p><button class="btn pq p" type="button" data-receita="validar">Conferir agora</button></section>
        <section class="cartao"><h2>${ic("terminal", "i16")} Serviços</h2><p style="color:var(--texto-2)">Perfis sempre, trabalho, sob demanda e laboratório; portas só em 127.0.0.1.</p><button class="btn pq p" type="button" data-receita="ligado">Ver o que está ligado</button></section>
        <section class="cartao"><h2>${ic("wrench", "i16")} Modo técnico</h2><p style="color:var(--texto-2)">As telas da Central v1 (Comandos, Serviços, Auditoria, Núcleo, Roteiro, Ajuda) continuam para quando algo der errado.</p><div class="linha"><a class="btn pq" href="#auditoria">${ic("rotate", "i16")}Auditoria</a><a class="btn pq" href="#configuracoes">${ic("wrench", "i16")}Configurações</a></div></section></div>`],
    ["cofre", "Cofre", () => `<section class="cartao" style="max-width:640px"><h2>${ic("lock", "i16")} Cofre (KeePassXC)</h2>
        <p style="color:var(--texto-2)">A Central lê o seu cofre .kdbx pelo keepassxc-cli e não guarda nada (ADR 0025). Desbloqueio por sessão, de 5 a 60 min; no celular, cada senha pede a senha mestra de novo; 5 erros trancam por 15 min. Nunca vai para a caixa postal.</p>
        <div class="quadro"><b>Trazer as senhas do Chrome</b>tools/organizar/senhas_csv.py prepara a exportação do Chrome/Google para importar no KeePassXC. Roda só no notebook, e o arquivo exportado é apagado no fim.</div>
        <button class="btn p" type="button" data-toast="No protótipo o cofre não abre. Na Central do notebook, o botão pede a senha mestra numa janela própria.">${ic("lock", "i16")}Abrir o cofre</button></section>`],
    ["custos", "Custos", () => { const cont = {}; D.custos.forEach((c) => (cont[c.decisao] = (cont[c.decisao] || 0) + 1));
      return `<p class="sub" style="margin-bottom:12px">${D.custos.length} itens de data/custos.json, com a decisão de cada um. O valor real de cada mês ainda falta medir (FinOps).</p>
        <div class="chips" style="margin:0 0 12px">${Object.entries(cont).map(([k, v]) => `<span class="etiqueta ne">${esc(k)} · ${v}</span>`).join("")}</div>
        <table class="tabela cartao"><thead><tr><th>Item</th><th>Hoje</th><th>Decisão</th><th>Motivo</th></tr></thead><tbody>${D.custos.map((c) => `<tr><td><strong>${esc(c.item)}</strong></td><td>${esc(c.hoje)}</td><td><span class="etiqueta ${c.decisao === "manter" ? "ok" : "ne"}">${esc(c.decisao)}</span></td><td><small>${esc(c.motivo)}</small></td></tr>`).join("")}</tbody></table>`; }],
    ["ferramentas", "Ferramentas", () => { const perfis = ["sempre", "trabalho", "laboratorio", "sob-demanda"];
      const lista = D.ferramentas.filter((f) => filtroFerr === "todos" || (filtroFerr === "parada" ? f.decisao !== "normal" : f.perfil === filtroFerr));
      const grupos = {}; lista.forEach((f) => (grupos[f.grupo] = grupos[f.grupo] || []).push(f));
      const cont = (p) => D.ferramentas.filter((f) => f.perfil === p).length;
      return `<p class="sub" style="margin-bottom:12px">${D.ferramentas.length} ferramentas de data/ferramentas.json, o item 1 do plano em vigor. O protótipo não sabe o que está instalado no seu notebook: na Central de verdade, cada linha mostra "instalada", "falta" ou "parada", conferida pelo just validar.</p>
        <div class="grade g4" style="margin-bottom:12px">${perfis.map((p) => `<div class="cartao"><span class="rotulo">${esc(p === "laboratorio" ? "laboratório" : p)}</span><p class="num" style="font-size:24px;margin:4px 0">${cont(p)}</p></div>`).join("")}</div>
        <div class="linha" style="margin-bottom:12px"><button class="btn p" type="button" data-receita="validar">${ic("check", "i16")}Conferir o que está instalado</button><button class="btn" type="button" data-receita="instalar">${ic("terminal", "i16")}Instalar o que falta do perfil</button></div>
        <div class="chips" role="group" aria-label="Filtrar por perfil" style="margin:0 0 12px">${[["todos", "Todas"], ["sempre", "Sempre"], ["trabalho", "Trabalho"], ["laboratorio", "Laboratório"], ["sob-demanda", "Sob demanda"], ["parada", "Paradas por decisão"]].map(([id, n]) => `<button class="chip" type="button" data-filtro-ferr="${id}" aria-pressed="${id === filtroFerr}">${n}</button>`).join("")}</div>
        ${Object.entries(grupos).map(([g, fs]) => `<details class="cartao jornada" style="margin-bottom:8px"><summary><strong>${esc(g)}</strong> <span class="num" style="color:var(--texto-2)">${fs.length}</span></summary><ul class="lista">${fs.map((f) => `<li data-ferramenta><div class="cresce">${esc(f.nome)}<br><small>${esc(f.tipo)} · ${esc(f.perfil)}${f.obrigatoria ? " · obrigatória" : ""}</small></div>${f.decisao !== "normal" ? `<span class="etiqueta al">${esc(f.decisao)}</span>` : '<span class="etiqueta ne">conferir</span>'}</li>`).join("")}</ul></details>`).join("")}`; }],
    ["implantacao", "Implantação", () => { const total = D.implantacao.reduce((s, f) => s + f.passos, 0);
      return `<section class="cartao" style="margin-bottom:16px"><h2>${ic("play", "i16")} Trilha rápida</h2><p style="margin:0 0 8px">${esc(D.rapida.objetivo)}</p><p style="font-size:13px;color:var(--texto-2);margin:0 0 8px">${esc(D.rapida.regra)}</p>
          <ol class="lista">${D.rapida.sessoes.map((x, i) => `<li><span class="estado livre">${i + 1}</span><div class="cresce"><strong>${esc(x.titulo)}</strong><br><small>${x.minutos} min</small></div></li>`).join("")}</ol>
          <button class="btn pq p" type="button" data-receita="feito">${ic("check", "i16")}Marcar um passo como feito</button></section>
        <section class="cartao"><h2>Roteiro completo</h2><p style="font-size:13px;color:var(--texto-2);margin:0 0 8px">${D.implantacao.length} fases e ${total} passos de data/implantacao.json. Na Central de verdade, cada fase mostra o que já foi feito (just feito ID).</p>
          <ul class="lista">${D.implantacao.map((f) => `<li data-fase><div class="cresce"><strong>${esc(f.titulo)}</strong><br><small>${f.passos} passos${f.minutos ? " · ~" + Math.round(f.minutos / 60 * 10) / 10 + " h" : ""}</small></div></li>`).join("")}</ul></section>`; }],
    ["recursos", "Recursos", () => `<p class="sub" style="margin-bottom:12px">Auditoria de recursos (data/recursos.json, auditada em ${esc(D.recursos.auditado_em)}): cada tarefa tem uma ferramenta principal e uma reserva, e nada depende dos créditos de uma só.</p>
        <table class="tabela cartao"><thead><tr><th>Tarefa</th><th>Principal</th><th>Reserva</th><th>Portão</th></tr></thead><tbody>${D.recursos.rotas.map((r) => `<tr><td><strong>${esc(r.tarefa)}</strong></td><td><small>${esc(r.primaria)}</small></td><td><small>${esc(r.reserva)}</small></td><td><small>${esc(r.portao)}</small></td></tr>`).join("")}</tbody></table>
        <section class="cartao" style="margin-top:16px"><h2>${ic("terminal", "i16")} Este modelo cabe no meu computador?</h2><p style="color:var(--texto-2);margin:0 0 8px">tools/ia estima a memória para rodar e para treinar (QLoRA) antes de baixar um modelo.</p><button class="btn pq" type="button" data-toast="No notebook: python3 tools/ia/cabe.py MODELO. Na Central de verdade, vira um campo aqui.">Estimar um modelo</button></section>`],
    ["ideias", "Ideias", () => { const NIV = [["agora", "Adotar agora"], ["2027", "Em 2027"], ["futuro", "Futurista"]];
      const nomeDe = (id) => (D.telas.find((t) => t.id === id) || {}).nome || id;
      return `<p class="sub" style="margin-bottom:12px">${D.ideias.length} ideias de data/central-telas.json, fora do plano em vigor. Cada uma só entra quando você aprovar; aí ganha fase e requisitos.</p>
        <div class="chips" role="group" aria-label="Filtrar por horizonte" style="margin:0 0 12px">${[["todos", "Todas"]].concat(NIV).map(([id, n]) => `<button class="chip" type="button" data-filtro-ideia="${id}" aria-pressed="${id === filtroIdeia}">${n}</button>`).join("")}</div>
        ${NIV.filter(([id]) => filtroIdeia === "todos" || id === filtroIdeia).map(([id, n]) => `<h2 style="margin-top:20px">${n}</h2><div class="grade g-cards">${D.ideias.filter((x) => x.nivel === id).map((x) => `<section class="cartao"><div class="topo-c"><h3 style="margin:0">${esc(x.nome)}</h3><span class="etiqueta ${x.estado === "aprovada" ? "ok" : "ne"}">${esc(x.estado)}</span></div>
          <p style="margin:8px 0">${esc(x.o_que)}</p>
          <p style="font-size:13px;margin:0 0 6px"><strong>Tela:</strong> ${esc(nomeDe(x.destino))} · <strong>Responsável:</strong> ${esc(x.papel)} · <strong>Custo:</strong> ${esc(x.custo)}</p>
          <p style="font-size:13px;margin:0 0 6px"><strong>Usa:</strong> ${x.usa.map(esc).join(", ")}</p>
          <p style="font-size:13px;color:var(--texto-2);margin:0 0 10px">${ic("lock", "i16")} ${esc(x.regra)}${x.depende ? `<br>Depende de: ${x.depende.map(esc).join(", ")}` : ""}</p>
          ${x.estado === "proposta" ? `<button class="btn pq" type="button" data-propor-ideia="${x.id}">${ic("check", "i16")}Levar para o plano</button>` : ""}</section>`).join("")}</div>`).join("")}`; }],
    ["requisitos", "Requisitos", () => { const n = { atendido: 0, parcial: 0, falta: 0 }; D.papeis.forEach((p) => n[p.prototipo]++);
      return `<div class="grade g4" style="margin-bottom:16px">
          <div class="cartao"><span class="rotulo">Camadas com tela</span><p class="num" style="font-size:24px;margin:4px 0">${D.camadas.length}/${D.camadas.length}</p></div>
          <div class="cartao"><span class="rotulo">Receitas com tela</span><p class="num" style="font-size:24px;margin:4px 0">${Object.keys(D.receitas.lista).length}/${Object.keys(D.receitas.lista).length}</p></div>
          <div class="cartao"><span class="rotulo">Jornadas com tela</span><p class="num" style="font-size:24px;margin:4px 0">${D.fluxos.length}/${D.fluxos.length}</p></div>
          <div class="cartao"><span class="rotulo">Papéis</span><p class="num" style="font-size:24px;margin:4px 0">${n.atendido} · ${n.parcial} · ${n.falta}</p><small style="color:var(--texto-2)">atendido · parcial · falta</small></div></div>
        <table class="tabela cartao"><thead><tr><th>Papel</th><th>Requisito</th><th>No protótipo</th><th>O que falta</th></tr></thead><tbody>${D.papeis.map((p) => `<tr><td><strong>${esc(p.papel)}</strong></td><td>${esc(p.requisito)}</td><td><span class="etiqueta ${{ atendido: "ok", parcial: "al", falta: "er" }[p.prototipo]}">${p.prototipo}</span></td><td><small>${esc(p.falta)}</small></td></tr>`).join("")}</tbody></table>
        ${coberturaSetup()}
        ${tabelaRequisitos()}
        <p style="font-size:13px;color:var(--texto-2)">Matriz completa: docs/central/requisitos.md (gerada de data/central-telas.json; o teste falha se uma camada, receita ou jornada ficar sem tela).</p>`; }],
  ]);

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
    f.innerHTML = `<span class="rotulo" style="color:var(--texto-sobre-escuro)">Modo foco · ${esc(a.id)}</span><h1 style="color:var(--branco);font-size:28px">${esc(a.titulo)}</h1>
      <div class="relogio num" id="relogio" aria-live="off">25:00</div><p class="objetivo">Um objetivo só neste bloco. Menu, avisos e Telegram ficam em silêncio até você sair.</p>
      <div class="linha" style="justify-content:center"><button class="btn a" type="button" id="iniciar">${ic("play")}Começar</button><button class="btn" type="button" id="terminar">Terminar o bloco</button><button class="btn f" style="color:var(--branco)" type="button" id="sair-foco">Sair</button></div>`;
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
    const telasL = MENU.map((m) => ({ rot: m.nome, dica: "tela", ir: "#" + m.id, ic: m.ic }));
    const blocosL = b.length >= 2 ? D.blocos.map((x) => ({ rot: x.rotulo, dica: camadaPorId[x.camada].titulo, ir: "#bloco/" + x.id, ic: "layers" })) : [];
    const acoes = [{ rot: "Perguntar aos seus materiais", dica: "página", ir: "#perguntar", ic: "search" }, { rot: "Auditoria", dica: "página", ir: "#auditoria", ic: "rotate" }, { rot: "Configurações", dica: "página", ir: "#configuracoes", ic: "wrench" }, { rot: "Requisitos da Central", dica: "página", ir: "#requisitos", ic: "check" }, { rot: "Ideias para a Central", dica: "página", ir: "#ideias", ic: "check" }, { rot: "Guardar material", dica: "ação", ir: "#guardar", ic: "caixa" }, { rot: menuFixo ? "Desligar o menu fixo" : "Ligar o menu fixo", dica: "ação", ir: "#menu", ic: "sidebar" }, { rot: "Para você decidir", dica: "ação", ir: "#decidir", ic: "bell" }, { rot: "Modo foco no assunto atual", dica: "ação", ir: "#foco", ic: "focus" }];
    const as = Object.values(assuntos).map((a) => ({ rot: `${a.id} · ${a.titulo}`, dica: nomeTrilha(a.trilha), ir: "#aula/" + a.id, ic: situacao(a) === "trancado" ? "lock" : "book" }));
    resultados = telasL.concat(acoes, as, blocosL).filter((r) => !b || n(r.rot + " " + r.dica).includes(b)).slice(0, 12); sel = 0; pintarPaleta();
  }
  function pintarPaleta() {
    $("#paleta-lista").innerHTML = resultados.map((r, i) => `<li><button type="button" class="${i === sel ? "sel" : ""}" data-ir="${esc(r.ir)}">${ic(r.ic, "i16")}${esc(r.rot)}<small>${esc(r.dica)}</small></button></li>`).join("") || `<li style="padding:12px;color:var(--texto-2)">Nada encontrado. Tente outra palavra ou peça em Delegar.</li>`;
  }
  function ir(destino) {
    abrirPaleta(false);
    if (destino === "#decidir") return abrirGaveta(true);
    if (destino === "#foco") return abrirFoco(atual);
    if (destino === "#menu") return alternarMenu();
    if (destino === "#requisitos") { abaDe.setup = "requisitos"; location.hash = "#setup"; render(); return; }
    if (destino === "#ideias") { abaDe.setup = "ideias"; location.hash = "#setup"; render(); return; }
    if (destino.startsWith("#bloco/")) { const bl = blocoPorId[destino.slice(7)]; const t = D.telas.find((x) => x.camadas.includes(bl.camada));
      abaDe[t.id] = "camadas"; filtroCamadas = bl.rotulo; location.hash = "#" + t.id; return; }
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
    let [base, arg] = rota.split("/");
    if (ANTIGAS[base]) { base = ANTIGAS[base]; history.replaceState(null, "", "#" + base); }
    if (base !== "aula") passoAtual = 0;
    if (proximoPasso !== null) { passoAtual = proximoPasso; proximoPasso = null; }
    const tela = telas[base] || telas.inicio;
    $("#conteudo").innerHTML = tela(arg);
    montarMenu(rota); pintarIcones();
    const h = new Date().getHours() * 60 + new Date().getMinutes();
    $("#silencio").classList.toggle("ligado", h >= 22 * 60 + 30 || h < 6 * 60 + 30 || new Date().getDay() === 0);
    document.title = (MENU.find((m) => m.id === base)?.nome || ({ aula: "Aula", trilha: "Trilha", lab: "Laboratório", guardar: "Guardar material", perguntar: "Perguntar", auditoria: "Auditoria", configuracoes: "Configurações" }[base] || "Minha AMtech")) + " · Minha AMtech";
  }
  let rotaAnterior = ""; let proximoPasso = null;
  document.addEventListener("click", (e) => { const a = e.target.closest("[data-ir-passo]"); if (a) proximoPasso = Number(a.dataset.irPasso); }, true);
  window.addEventListener("hashchange", () => { render(); const r = location.hash.split("/")[0]; if (r !== rotaAnterior) { $("#conteudo").focus({ preventScroll: true }); window.scrollTo(0, 0); } rotaAnterior = r; });

  // Delegação de eventos: nada de onclick no HTML (CSP)
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-filtro-ferr],[data-filtro-ideia],[data-propor-ideia],[data-filtro-req],[data-menu-config],[data-ir-requisitos],[data-receita],[data-jornada],[data-chip-inicio],[data-guardar],[data-aba],[data-passo],[data-foco],[data-decidir],[data-aprovar],[data-recusar],[data-toast],[data-chip],[data-ir],[data-marcar],[data-rodar],[data-lab-subir],[data-ancora],[data-filtro]");
    if (!el) return;
    if (el.dataset.filtroReq) { filtroReq = el.dataset.filtroReq; render(); $(`[data-filtro-req="${filtroReq}"]`).focus(); }
    else if (el.hasAttribute("data-menu-config")) alternarMenu();
    else if (el.hasAttribute("data-filtro-ferr")) { filtroFerr = el.dataset.filtroFerr; render(); }
    else if (el.hasAttribute("data-filtro-ideia")) { filtroIdeia = el.dataset.filtroIdeia; render(); }
    else if (el.hasAttribute("data-propor-ideia")) { const x = D.ideias.find((i) => i.id === el.dataset.proporIdeia);
      if (x && !decisoes.some((d) => d.id === "i-" + x.id)) decisoes.unshift({ id: "i-" + x.id, titulo: "Levar para o plano: " + x.nome, detalhe: "Vira estado aprovada, ganha fase e requisitos num PR pequeno, com a sua decisão registrada.", nivel: "pede-ok", validade: 60 });
      montarMenu(location.hash.slice(1) || "inicio"); toast(`Foi para “Para você decidir”: ${esc(x ? x.nome : "")}. Nada muda no plano sem o seu ok.`); }
    else if (el.hasAttribute("data-ir-requisitos")) { e.preventDefault(); abaDe.setup = "requisitos"; filtroReq = "todos"; location.hash = "#setup"; render(); }
    else if (el.dataset.receita) rodarReceita(el.dataset.receita);
    else if (el.dataset.jornada) { abaDe.delegar = "conversa"; location.hash = "#delegar"; setTimeout(() => { $("#pedido").value = "Próximo passo da jornada: " + el.dataset.jornada; $("#pedido").focus(); }, 60); }
    else if (el.dataset.chipInicio) { $("#pedido-inicio").value = el.dataset.chipInicio; $("#form-inicio").requestSubmit(); }
    else if (el.hasAttribute("data-guardar")) { const n = arquivos.length; const resumo = DESTINOS.filter((d) => arquivos.some((f) => f.destino === d.id)).map((d) => d.nome).join(", "); arquivos = []; pintarArquivos(); toast(`No real: <code>just guardar</code> move ${n} arquivo(s) para ${esc(resumo)}, registra no núcleo e vai para a auditoria.`); }
    else if (el.dataset.aba) { const [t, a] = el.dataset.aba.split(":"); abaDe[t] = a; render(); $(`[data-aba="${t}:${a}"]`).focus(); }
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
    if (e.target.matches("[data-perguntar]")) { e.preventDefault(); toast("Fase P0 (falta): a IA local vai responder só com os seus materiais, citando arquivo e página. Abaixo, um exemplo de como aparece."); return; }
    if (e.target.matches("[data-garimpo]")) { e.preventDefault(); const v = $("#garimpo-pedido").value.trim(); if (!v) return;
      toast(`No real (fase G1): <code>just garimpar</code> busca “${esc(v)}” e grava o relatório no Núcleo. Abaixo, um exemplo de como ele aparece.`); return; }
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
  function rodarReceita(n) {
    const r = D.receitas.lista[n]; if (!r) return;
    if (r.nivel === "pede-ok") {
      if (!decisoes.some((d) => d.id === "r-" + n)) decisoes.unshift({ id: "r-" + n, titulo: "Rodar just " + n, detalhe: r.descricao, nivel: "pede-ok", validade: 30 });
      montarMenu(location.hash.slice(1) || "inicio"); toast(`Foi para “Para você decidir”: <code>just ${esc(n)}</code> pede o seu ok (vale 30 min).`);
    } else if (r.nivel === "so-terminal") toast(`<code>just ${esc(n)}</code> roda só no terminal do Ubuntu, por decisão da allowlist.`);
    else toast(`No real: <code>just ${esc(n)}</code> ${r.nivel === "avisa" ? "roda e avisa no celular" : "roda direto"}, com saída ao vivo, e vai para a auditoria.`);
  }
  let tempoFiltro;
  document.addEventListener("input", (e) => {
    if (e.target.dataset.filtroCamadas !== undefined) { filtroCamadas = e.target.value; clearTimeout(tempoFiltro); tempoFiltro = setTimeout(() => { const pos = e.target.selectionStart; render(); const c = $("[data-filtro-camadas]"); if (c) { c.focus(); c.setSelectionRange(pos, pos); } }, 180); return; } if (e.target.dataset.nota) { notas[e.target.dataset.nota] = e.target.value; guardar("notas", notas); } });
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
