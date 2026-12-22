/* Vivo — cenas animadas e mini banco SQL para as aulas.
 * V.cena(id, async t => {...})        roda ao entrar no slide; para sozinha ao sair
 * V.passos(id, async (t, passo) => …) roda a cada passo (data-s) do slide
 * V.toca(id, fn)                      troca a cena em andamento (use nos botões)
 * t.espera(ms) · t.escreve(el, html, letrasPorSegundo) · t.linha(log, html, classe) · V.sql(texto) colore
 * V.voa(de, para, html)               faz uma etiqueta voar de um elemento até outro
 * new V.Banco().roda(sql)             executa SQL simples e devolve [[texto, classe], …] */
(() => {
  const PAROU = Symbol("parou"), fichas = {}, cenas = {}, passos = {};
  const esc = s => String(s).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  const CHAVES = /^(CREATE|DATABASE|TABLE|INSERT|INTO|VALUES|SELECT|FROM|WHERE|UPDATE|SET|DELETE|DROP|ALTER|ADD|COMMIT|ROLLBACK|CONNECT|USER|PASSWORD|DEFAULT|CHARACTER|PRIMARY|FOREIGN|KEY|REFERENCES|NOT|NULL|AND|OR|LIKE|IS|IN|BETWEEN|ORDER|GROUP|BY|HAVING|ASC|DESC|CHECK|CONSTRAINT|UNIQUE|SHOW|TABLES|TRUE|FALSE|JOIN|INNER|LEFT|RIGHT|FULL|OUTER|CROSS|NATURAL|USING|ON|AS|COUNT|DISTINCT|FIRST|SKIP|CONTAINING|STARTING|WITH|RETURNING|OFFSET|FETCH|NEXT|ROWS|ONLY|CAST|IDENTITY|UNION|ALL|CASE|WHEN|THEN|ELSE|END|IIF|COALESCE|NULLIF|SUM|AVG|MIN|MAX|LIST|EXTRACT|YEAR|MONTH|DAY|DATEADD|DATEDIFF|CURRENT_DATE|CURRENT_TIMESTAMP|UPPER|LOWER|TRIM|SUBSTRING|POSITION|REPLACE|CHAR_LENGTH|ROUND|TRUNC|CEILING|FLOOR|ABS|MOD|LPAD|GRANT|REVOKE|TO|EXISTS|ANY|SOME|VIEW|OPTION|RECURSIVE|SAVEPOINT|RELEASE)$/i;
  const TIPOS = /^(SMALLINT|INTEGER|INT|BIGINT|NUMERIC|DECIMAL|FLOAT|DOUBLE|CHAR|VARCHAR|BLOB|DATE|TIME|TIMESTAMP|BOOLEAN)$/i;
  const sql = s => String(s).replace(/('(?:[^']|'')*'?)|(--.*)|([A-Za-z_]\w*)|(\d+(?:\.\d+)?)|([\s\S])/g, (m, str, com, pal, num) =>
    str ? `<span class="s">${esc(str)}</span>` : com ? `<span class="c">${esc(com)}</span>` : num ? `<span class="n">${num}</span>`
      : pal ? (CHAVES.test(pal) ? `<span class="k">${pal}</span>` : TIPOS.test(pal) ? `<span class="f">${pal}</span>` : pal) : esc(m));

  class Ficha {
    vivo = true;
    async espera(ms) { await new Promise(r => setTimeout(r, ms / V.ritmo)); if (!this.vivo) throw PAROU; }
    async escreve(el, html, vel = 42) {
      el.innerHTML = html;
      const nos = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n; (n = w.nextNode());) nos.push([n, n.nodeValue]);
      nos.forEach(([n]) => (n.nodeValue = ""));
      const cur = document.createElement("span"); cur.className = "caret-dig";
      const total = nos.reduce((a, [, s]) => a + s.length, 0), t0 = performance.now();
      try {
        for (let q = 0; q < total;) {
          await this.espera(16);
          q = Math.min(total, Math.floor((performance.now() - t0) / 1000 * vel * V.ritmo));
          let r = q, ult = nos[0][0];
          for (const [n, s] of nos) { const v = Math.max(0, Math.min(s.length, r)); if (n.nodeValue.length !== v) n.nodeValue = s.slice(0, v); if (v) ult = n; r -= s.length; }
          ult.after(cur);
        }
      } finally { cur.remove(); }
    }
    async linha(log, html, cls = "", vel) {
      const p = document.createElement("p"); p.className = cls; log.append(p);
      const obs = setInterval(() => (log.scrollTop = log.scrollHeight), 60);
      try { await this.escreve(p, html, vel); } finally { clearInterval(obs); log.scrollTop = log.scrollHeight; }
      return p;
    }
  }
  const para = id => { if (fichas[id]) fichas[id].vivo = false; };
  async function toca(id, fn, ...a) {
    para(id); const t = (fichas[id] = new Ficha());
    try { await fn(t, ...a); return true; } catch (e) { if (e !== PAROU) throw e; return false; }
  }
  addEventListener("deck:entra", e => { Object.keys(fichas).forEach(para); const id = e.detail.slide.id; if (cenas[id]) toca(id, cenas[id]); });
  addEventListener("deck:passo", e => { const id = e.detail.slide.id; if (passos[id]) toca(id, passos[id], e.detail.passo); });

  function voa(de, para, html, dur = 750) {
    const s = de.closest(".slide"), r = s.getBoundingClientRect(), k = r.width / 1600;
    const meio = el => { const b = el.getBoundingClientRect(); return [(b.left + b.width / 2 - r.left) / k, (b.top + b.height / 2 - r.top) / k]; };
    const [x0, y0] = meio(de), [x1, y1] = meio(para), el = document.createElement("div");
    el.className = "voador"; el.innerHTML = html; el.style.left = x0 + "px"; el.style.top = y0 + "px"; s.append(el);
    const dx = x1 - x0, dy = y1 - y0;
    return el.animate([{ transform: "translate(-50%,-50%) scale(.6)", opacity: 0 }, { transform: "translate(-50%,-50%) scale(1.1)", opacity: 1, offset: .15 },
      { transform: `translate(calc(-50% + ${dx * .55}px), calc(-50% + ${dy * .5 - 60}px)) scale(1.05)`, opacity: 1, offset: .6 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.4)`, opacity: 0 }], { duration: dur, easing: "cubic-bezier(.4,0,.3,1)" }).finished.then(() => el.remove());
  }

  /* ---------- mini banco ---------- */
  class ErroSQL extends Error { constructor(linhas, dica) { super(linhas[0]); this.linhas = linhas; this.dica = dica; } }
  const falha = (dica, ...l) => { throw new ErroSQL(l, dica); };
  const parte = s => { const o = []; let n = 0, q = false, a = ""; for (const c of s) { if (c === "'") q = !q; if (!q) { if (c === "(") n++; if (c === ")") n--; if (c === "," && !n) { o.push(a.trim()); a = ""; continue; } } a += c; } o.push(a.trim()); return o; };
  const dataOk = s => { const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s); if (!m) return false; const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3])); return d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3]; };
  /* leitor de expressões e condições (três valores: true, false, null) */
  const fichasSQL = s => [...s.matchAll(/('(?:[^']|'')*')|("[^"]*")|(\d+(?:\.\d+)?)|([\p{L}_][\p{L}\d_$]*)|(<>|!=|>=|<=|\|\||[-+*\/=<>(),])|(\S)/gu)].map(m => ({ k: m[1] ? "s" : m[2] ? "q" : m[3] ? "n" : m[4] ? "w" : "o", v: m[0], u: m[0].toUpperCase() }));
  const casas = c => (/^(?:NUM|DEC)/.test(c.t) ? +(/,\s*(\d+)/.exec(c.t)?.[1] || 0) : /^(FLO|DOU)/.test(c.t) ? 2 : 0);
  const emTexto = (v, e) => typeof v === "number" && e ? v.toFixed(e) : String(v);
  const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const FUNCOES = { UPPER: x => x === null ? null : String(x).toUpperCase(), LOWER: x => x === null ? null : String(x).toLowerCase(), CHAR_LENGTH: x => x === null ? null : String(x).length, COALESCE: (...a) => a.find(x => x !== null) ?? null,
    NULLIF: (a, b) => a === b ? null : a, ROUND: (x, c = 0) => x === null ? null : arred(x, c), TRUNC: (x, c = 0) => x === null ? null : corta(x, c), CEILING: x => x === null ? null : Math.ceil(x - 1e-9), CEIL: x => x === null ? null : Math.ceil(x - 1e-9), FLOOR: x => x === null ? null : Math.floor(x + 1e-9), ABS: x => x === null ? null : Math.abs(x), MOD: (a, b) => a === null || b === null ? null : arred(a, 0) % arred(b, 0),
    REPLACE: (s, a, b) => s === null || a === null || b === null ? null : String(s).split(a).join(b), LEFT: (s, n) => s === null ? null : String(s).slice(0, n), RIGHT: (s, n) => s === null ? null : n ? String(s).slice(-n) : "", LPAD: (s, n, c = " ") => s === null ? null : String(s).slice(0, n).padStart(n, c), RPAD: (s, n, c = " ") => s === null ? null : String(s).slice(0, n).padEnd(n, c), REVERSE: s => s === null ? null : [...String(s)].reverse().join("") };
  const chave = c => c.k || c.n; // nome da coluna na linha; com JOIN vira APELIDO.COLUNA
  const NAO_APELIDO = /^(WHERE|GROUP|HAVING|ORDER|OFFSET|FETCH|INNER|LEFT|RIGHT|FULL|CROSS|NATURAL|JOIN|ON|USING|UNION|LIMIT|AS)$/;
  const GRUPO = Symbol("grupo"), AGREGA = /^(COUNT|SUM|AVG|MIN|MAX|LIST)$/;
  const emDia = v => { if (!dataOk(String(v).slice(0, 10))) falha("Data se escreve 'AAAA-MM-DD'.", `conversion error from string "${v}"`); const [a, m, d] = String(v).slice(0, 10).split("-").map(Number); return new Date(Date.UTC(a, m - 1, d)); };
  const deDia = d => d.toISOString().slice(0, 10);
  const somaData = (v, n, u) => { const d = emDia(v); if (u === "DAY" || u === "WEEK") d.setUTCDate(d.getUTCDate() + n * (u === "WEEK" ? 7 : 1)); else { const k = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n * (u === "YEAR" ? 12 : 1)); d.setUTCDate(Math.min(k, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); } return deDia(d); };
  const difData = (a, b, u) => { const x = emDia(a), y = emDia(b), m = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + y.getUTCMonth() - x.getUTCMonth(); return u === "YEAR" ? y.getUTCFullYear() - x.getUTCFullYear() : u === "MONTH" ? m : Math.trunc((y - x) / 864e5 / (u === "WEEK" ? 7 : 1)); };
  const parteData = (v, u) => { const d = emDia(v); return u === "YEAR" ? d.getUTCFullYear() : u === "MONTH" ? d.getUTCMonth() + 1 : u === "DAY" ? d.getUTCDate() : u === "WEEKDAY" ? d.getUTCDay() : falha("Aqui funcionam YEAR, MONTH, DAY e WEEKDAY.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + u); };
  const arred = (x, c) => { const p = 10 ** c; return Math.sign(x) * Math.round(Math.abs(x) * p + 1e-9) / p; }, corta = (x, c) => { const p = 10 ** c; return Math.trunc(x * p + Math.sign(x) * 1e-9) / p; };
  class Leitor {
    constructor(db, t, f, onde, ctx = {}) { this.ctx = ctx; this.db = db; this.t = t; this.f = f; this.i = 0; this.onde = onde; this.livres = []; this.agg = false; this.dentro = 0; }
    mede(fn) { const l = this.livres, a = this.agg, i = this.i; this.livres = []; this.agg = false; const x = fn(), r = { x, livres: this.livres, agg: this.agg, txt: this.f.slice(i, this.i).map(y => y.k === "s" ? y.v : y.u).join(" ") }; this.livres = l; this.agg = a; return r; }
    agrega(fn) {
      if (this.onde !== "SELECT") falha("Os grupos ainda não existem no WHERE. Filtro com " + fn + " vai no HAVING.", "Dynamic SQL Error", "-SQL error code = -104", "-Cannot use an aggregate or window function in a WHERE clause, use HAVING (for aggregate only) instead");
      if (this.dentro) this.erro("Não dá para pôr uma agregação dentro de outra."); this.agg = true;
      if (fn === "COUNT" && this.come("*")) { this.quer(")"); return { n: fn, e: 0, f: l => l[GRUPO].length }; }
      const dist = this.come("DISTINCT"); this.dentro++; const a = this.expr(); let sep = ","; if (fn === "LIST" && this.come(",")) { const b = this.expr(); sep = b.f({}); } this.dentro--; this.quer(")");
      return { n: fn, e: fn === "COUNT" || fn === "LIST" ? 0 : a.e, d: /M(IN|AX)/.test(fn) && a.d, f: l => { let v = l[GRUPO].map(a.f).filter(x => x !== null); if (dist) v = [...new Set(v)]; if (fn === "COUNT") return v.length; if (!v.length) return null;
        if (fn === "LIST") return v.map(x => emTexto(x, a.e)).join(sep); if (fn === "MIN" || fn === "MAX") return v.reduce((x, y) => (fn === "MIN" ? y < x : y > x) ? y : x);
        if (v.some(x => typeof x !== "number")) falha("Só dá para somar números.", `conversion error from string "${v.find(x => typeof x !== "number")}"`); const s = v.reduce((x, y) => x + y, 0); return fn === "SUM" ? +s.toFixed(a.e) : corta(s / v.length, a.e); } };
    }
    interna() { // tokens de ( SELECT … ), com o cursor já depois do "("
      const ini = this.i; for (let n = 1; this.i < this.f.length; this.i++) { const v = this.f[this.i].v; if (v === "(") n++; else if (v === ")" && !--n) return this.f.slice(ini, this.i++); }
      this.erro("Faltou fechar o parêntese da subconsulta.");
    }
    sub(uma) { // devolve { c, e, d, linhas(l) }; roda de novo só quando depende da linha de fora
      const f = this.interna(), t = this.t, ctx = this.ctx, esc = { t, l: {}, acima: ctx.fora, usa: [] }, longe = []; for (let e = ctx.fora; e; e = e.acima) longe.push([e, e.usa.length]);
      const r = this.db.bloco(f, { cte: ctx.cte, fora: esc, seco: true }), fixo = !esc.usa.length; let guardado;
      if (!this.dentro) this.livres.push(...esc.usa);
      if (uma && r.cab.length !== 1) falha(`A subconsulta trouxe ${r.cab.length} colunas. Aqui ela só pode ter uma.`, "Dynamic SQL Error", "-SQL error code = -104", "-Invalid command");
      return { n: r.cab[0], e: r.es[0], c: { n: r.cab[0], t: r.tp[0] }, d: r.tp[0] === "DATE", linhas: l => { if (fixo && guardado) return guardado; return (guardado = this.db.bloco(f, { cte: ctx.cte, fora: { t, l, acima: ctx.fora, usa: [] } }).lin); } };
    }
    unidade() { const u = this.come("DAY", "WEEK", "MONTH", "YEAR", "WEEKDAY"); return u || this.erro("Aqui vai a unidade: DAY, WEEK, MONTH ou YEAR."); }
    especial(fn) { // funções com sintaxe própria; devolve null se não for uma delas
      const nulo = (as, f) => l => { const v = as.map(a => a.f(l)); return v.includes(null) ? null : f(...v); }, fecha = r => (this.quer(")"), r), tx = String; let a, b, c, u;
      switch (fn) {
        case "EXTRACT": u = this.unidade(); this.quer("FROM"); a = this.expr(); return fecha({ n: fn, e: 0, f: nulo([a], v => parteData(v, u)) });
        case "DATEADD": if (this.ve("DAY", "WEEK", "MONTH", "YEAR")) { u = this.unidade(); this.quer(","); a = this.expr(); this.quer(","); } else { a = this.expr(); u = this.unidade(); this.quer("TO"); } b = this.expr(); return fecha({ n: fn, e: 0, d: true, f: nulo([a, b], (n, v) => somaData(v, n, u)) });
        case "DATEDIFF": u = this.unidade(); if (this.come(",")) { a = this.expr(); this.quer(","); } else { this.quer("FROM"); a = this.expr(); this.quer("TO"); } b = this.expr(); return fecha({ n: fn, e: 0, f: nulo([a, b], (x, y) => difData(x, y, u)) });
        case "SUBSTRING": a = this.expr(); this.quer("FROM"); b = this.expr(); c = this.come("FOR") ? this.expr() : { f: () => 1e6 }; return fecha({ n: fn, e: 0, f: nulo([a, b, c], (s, i, n) => tx(s).slice(Math.max(0, i - 1), Math.max(0, i - 1 + n))) });
        case "POSITION": a = this.expr(); this.come("IN") || this.quer(","); b = this.expr(); return fecha({ n: fn, e: 0, f: nulo([a, b], (x, s) => tx(s).indexOf(x) + 1) });
        case "TRIM": u = this.come("BOTH", "LEADING", "TRAILING"); if (u) this.come("FROM"); a = this.expr(); return fecha({ n: fn, e: 0, f: nulo([a], s => u === "LEADING" ? tx(s).replace(/^ +/, "") : u === "TRAILING" ? tx(s).replace(/ +$/, "") : tx(s).replace(/^ +| +$/g, "")) });
        case "IIF": { const q = this.ou(); this.quer(","); a = this.expr(); this.quer(","); b = this.expr(); return fecha({ n: "CASE", e: Math.max(a.e, b.e), d: a.d && b.d, f: l => (q(l) === true ? a : b).f(l) }); }
      }
      return null;
    }
    caso() { const base = this.ve("WHEN") ? null : this.expr(), ws = []; let s = null; while (this.come("WHEN")) { let q; if (base) { const c = this.compara(base, this.expr()); q = l => c(l) === 0; } else q = this.ou(); this.quer("THEN"); ws.push([q, this.expr()]); } if (!ws.length) this.erro(); if (this.come("ELSE")) s = this.expr(); this.quer("END"); const e = Math.max(...ws.map(w => w[1].e), s ? s.e : 0); return { n: "CASE", e, f: l => { const w = ws.find(w => w[0](l) === true); return w ? w[1].f(l) : s ? s.f(l) : null; } }; }
    ve(...us) { const x = this.f[this.i]; return !!x && (x.k === "w" || x.k === "o") && us.includes(x.u); }
    come(...us) { return this.ve(...us) ? this.f[this.i++].u : ""; }
    erro(dica) { const x = this.f[this.i]; falha(dica || "Confira o comando perto daqui.", "Dynamic SQL Error", "-SQL error code = -104", ...(x ? ["-Token unknown", "-" + x.v] : ["-Unexpected end of command"])); }
    quer(u) { this.come(u) || this.erro(); }
    acabou() { if (this.i < this.f.length) this.erro(); }
    conta(op, a, b) {
      const e = op === "*" || op === "/" ? a.e + b.e : Math.max(a.e, b.e), n = { "+": "ADD", "-": "SUBTRACT", "*": "MULTIPLY", "/": "DIVIDE", "||": "CONCATENATION" }[op];
      if (op === "||") return { n, e: 0, f: l => { const x = a.f(l), y = b.f(l); return x === null || y === null ? null : emTexto(x, a.e) + emTexto(y, b.e); } };
      if ((a.d || b.d) && (op === "+" || op === "-")) return a.d && b.d ? { n, e: 0, f: l => { const x = a.f(l), y = b.f(l); return x === null || y === null ? null : difData(y, x, "DAY"); } } : { n, e: 0, d: true, f: l => { const x = a.f(l), y = b.f(l); return x === null || y === null ? null : a.d ? somaData(x, op === "+" ? +y : -y, "DAY") : somaData(y, +x, "DAY"); } };
      return { n, e, f: l => { let x = a.f(l), y = b.f(l); if (x === null || y === null) return null;
        for (const v of [x, y]) if (typeof v === "boolean" || isNaN(Number(v))) falha("Só dá para fazer conta com número.", `conversion error from string "${v}"`);
        x = +x; y = +y; if (op === "/") { if (!y) falha("Não existe divisão por zero.", "arithmetic exception, numeric overflow, or string truncation", "-Integer divide by zero."); const p = 10 ** e, r = x / y * p; return Math.trunc(r + Math.sign(r) * 1e-9) / p; }
        return +(op === "+" ? x + y : op === "-" ? x - y : x * y).toFixed(e); } };
    }
    expr() { let a = this.termo(), o; while ((o = this.come("+", "-", "||"))) a = this.conta(o, a, this.termo()); return a; }
    termo() { let a = this.fator(), o; while ((o = this.come("*", "/"))) a = this.conta(o, a, this.fator()); return a; }
    fator() {
      const x = this.f[this.i], k = (v, e = 0) => { this.i++; return { n: "CONSTANT", e, f: () => v }; };
      if (!x) this.erro();
      if (this.come("-")) { const a = this.fator(); return { ...a, c: undefined, f: l => { const v = a.f(l); return v === null ? null : -v; } }; }
      if (this.come("(")) {
        if (this.ve("SELECT")) { const q = this.sub(true); return { n: q.n, e: q.e, c: q.c, d: q.d, sub: true, f: l => { const x = q.linhas(l); if (x.length > 1) falha(`A subconsulta devolveu ${x.length} linhas, e aqui só cabe um valor. Para uma lista, use IN.`, "multiple rows in singleton select"); return x.length ? x[0][0] : null; } }; }
        const a = this.expr(); this.quer(")"); return a; }
      if (x.k === "s") return k(x.v.slice(1, -1).replace(/''/g, "'"));
      if (x.k === "n") return k(+x.v, (x.v.split(".")[1] || "").length);
      if (x.k === "q") { const c = this.t.c.find(c => c.n === x.v.slice(1, -1)); if (!c) falha("Aspas duplas são para nomes de colunas. Texto vai entre 'aspas simples'.", "Dynamic SQL Error", "-SQL error code = -206", "-Column unknown", "-" + x.v); this.i++; const ch = chave(c); if (!this.dentro) this.livres.push(ch); return { n: c.n, e: casas(c), c, f: l => l[ch] }; }
      if (x.k !== "w") this.erro();
      if (x.u === "NULL") return k(null); if (x.u === "TRUE") return k(true); if (x.u === "FALSE") return k(false); if (x.u === "CURRENT_DATE") return { ...k(hojeISO()), n: x.u, d: true }; if (x.u === "CURRENT_TIMESTAMP") return { ...k(hojeISO() + " " + new Date().toTimeString().slice(0, 8)), n: x.u, d: true };
      if (x.u === "CASE") { this.i++; return this.caso(); }
      const prox = this.f[this.i + 1];
      if (x.u === "DATE" && prox?.k === "s") { this.i++; return { ...this.fator(), d: true }; }
      if (prox?.v === "(") {
        this.i += 2;
        if (x.u === "CAST") { const a = this.expr(); this.quer("AS"); let tp = ""; for (let n = 0; this.f[this.i] && (n || !this.ve(")")); this.i++) { const y = this.f[this.i].u; n += y === "(" ? 1 : y === ")" ? -1 : 0; tp += y; } this.quer(")"); const c = { n: "CAST", t: tp }; return { n: "CAST", e: casas(c), f: l => this.db.encaixa("", c, a.f(l)) }; }
        if (AGREGA.test(x.u)) return this.agrega(x.u); const es = this.especial(x.u); if (es) return es;
        const fn = FUNCOES[x.u]; if (!fn) falha("Essa função não funciona aqui no simulador.", "Dynamic SQL Error", "-SQL error code = -804", "-Function unknown", "-" + x.u);
        const as = [this.expr()]; while (this.come(",")) as.push(this.expr()); this.quer(")"); return { n: x.u, e: x.u === "COALESCE" ? Math.max(...as.map(a => a.e)) : /^(ROUND|TRUNC|ABS|NULLIF)$/.test(x.u) ? as[0].e : 0, d: x.u === "COALESCE" && as[0].d, f: l => fn(...as.map(a => a.f(l))) };
      }
      const [c, fora] = this.coluna(), ch = chave(c); if (fora) { fora.usa.push(ch); return { n: c.n, e: casas(c), c, fora: true, d: c.t === "DATE", f: () => fora.l[ch] ?? null }; }
      if (!this.dentro) this.livres.push(ch); return { n: c.n, e: casas(c), c, d: c.t === "DATE", f: l => l[ch] };
    }
    coluna() { // NOME ou APELIDO.NOME
      const x = this.f[this.i], some = (dica, nome) => falha(dica, "Dynamic SQL Error", "-SQL error code = -206", "-Column unknown", "-" + nome);
      if (this.f[this.i + 1]?.v === "." && this.f[this.i + 2]?.k === "w") {
        const y = this.f[this.i + 2]; if (!this.t.c.some(c => c.a === x.u)) for (let e = this.ctx.fora; e; e = e.acima) { const c = e.t.c.find(c => c.a === x.u && c.n === y.u); if (c) { this.i += 3; return [c, e]; } }
        const tem = this.t.c.some(c => c.a === x.u), real = this.t.c.find(c => c.tn === x.u);
        const c = this.t.c.find(c => c.a === x.u && c.n === y.u) || some(tem ? `A tabela ${x.u} não tem a coluna ${y.u}.` : real ? `Você deu o apelido ${real.a} para ${x.u}. Agora use ${real.a}.${y.u}.` : `Nenhuma tabela do FROM se chama ${x.u}.`, x.u + "." + y.u);
        this.i += 3; return [c];
      }
      const cs = this.t.c.filter(c => c.n === x.u && !c.oculta);
      if (!cs.length) for (let e = this.ctx.fora; e; e = e.acima) { const c = e.t.c.find(c => c.n === x.u && !c.oculta); if (c) { this.i++; return [c, e]; } }
      if (!cs.length) some("Essa coluna não existe na tabela. Se for um texto, faltaram as 'aspas simples'.", x.u);
      if (cs.length > 1) falha(`${x.u} existe nas duas tabelas. Diga de qual: ${cs[0].a}.${x.u}.`, "Dynamic SQL Error", "-SQL error code = -204", `-Ambiguous field name between table ${cs[0].tn} and table ${cs[1].tn}`, "-" + x.u);
      this.i++; return [cs[0]];
    }
    compara(a, b) { return l => { let x = a.f(l), y = b.f(l); if (x === null || y === null) return null;
      for (const [c, v] of [[a.c, y], [b.c, x]]) if (c?.t === "DATE" && !dataOk(String(v))) falha("Data se escreve 'AAAA-MM-DD'.", `conversion error from string "${v}"`);
      if (typeof x !== typeof y && (typeof x === "number" || typeof y === "number")) { for (const v of [x, y]) if (typeof v === "boolean" || v === "" || isNaN(Number(v))) falha("Você comparou número com texto.", `conversion error from string "${v}"`); x = +x; y = +y; }
      else if (typeof x !== typeof y) { x = String(x).toUpperCase(); y = String(y).toUpperCase(); }
      return x < y ? -1 : x > y ? 1 : 0; }; }
    ou() { let a = this.e(); while (this.come("OR")) { const x = a, y = this.e(); a = l => { const p = x(l), q = y(l); return p || q ? true : p === null || q === null ? null : false; }; } return a; }
    e() { let a = this.nao(); while (this.come("AND")) { const x = a, y = this.nao(); a = l => { const p = x(l), q = y(l); return p === false || q === false ? false : p === null || q === null ? null : true; }; } return a; }
    nao() { if (!this.come("NOT")) return this.teste(); const a = this.nao(); return l => { const v = a(l); return v === null ? null : !v; }; }
    grupo() { if (!this.ve("(") || this.f[this.i + 1]?.u === "SELECT") return false; for (let j = this.i, n = 0; j < this.f.length; j++) { const u = this.f[j].u; if (u === "(" && this.f[j + 1]?.u === "SELECT") { for (let k = 0; j < this.f.length; j++) { if (this.f[j].v === "(") k++; else if (this.f[j].v === ")" && !--k) break; } continue; } if (u === "EXISTS") return true; if (u === "(") n++; else if (u === ")") { if (!--n) return false; } else if (this.f[j].k !== "s" && /^(<>|!=|>=|<=|=|<|>|LIKE|IS|IN|BETWEEN|CONTAINING|STARTING)$/.test(u)) return true; } return false; }
    teste() {
      if (this.ve("EXISTS") && this.f[this.i + 1]?.v === "(") { this.i += 2; if (!this.ve("SELECT")) this.erro("Depois do EXISTS vem uma subconsulta: EXISTS (SELECT …)."); const q = this.sub(); return l => q.linhas(l).length > 0; }
      if (this.grupo()) { this.i++; const a = this.ou(); this.quer(")"); return a; }
      const a = this.expr();
      if (this.come("IS")) { const n = this.come("NOT"); this.quer("NULL"); return l => (a.f(l) === null) === !n; }
      const neg = this.come("NOT"), sai = f => neg ? l => { const v = f(l); return v === null ? null : !v; } : f;
      if (this.come("BETWEEN")) { const x = this.compara(a, this.expr()); this.quer("AND"); const y = this.compara(a, this.expr()); return sai(l => { const p = x(l), q = y(l); return p === null || q === null ? null : p >= 0 && q <= 0; }); }
      if (this.come("IN")) { this.quer("("); if (this.ve("SELECT")) { const q = this.sub(true); let v; const c = this.compara(a, { ...q, f: () => v }), rs = l => q.linhas(l).map(x => { v = x[0]; return c(l); }); return sai(l => { const r = rs(l); return r.includes(0) ? true : r.includes(null) ? null : false; }); } const cs = [this.compara(a, this.expr())]; while (this.come(",")) cs.push(this.compara(a, this.expr())); this.quer(")"); return sai(l => { const r = cs.map(c => c(l)); return r.includes(0) ? true : r.includes(null) ? null : false; }); }
      const op = this.come("LIKE", "CONTAINING", "STARTING");
      if (op) { if (op === "STARTING") this.come("WITH"); const b = this.expr(); return sai(l => { let x = a.f(l), y = b.f(l); if (x === null || y === null) return null; x = emTexto(x, a.e); y = String(y);
        return op === "CONTAINING" ? x.toLowerCase().includes(y.toLowerCase()) : op === "STARTING" ? x.startsWith(y) : new RegExp("^" + y.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".") + "$", "s").test(x); }); }
      if (neg) this.erro();
      const o = this.come("=", "<>", "!=", ">", "<", ">=", "<="); if (!o) this.erro("Confira o WHERE: falta comparar com alguma coisa.");
      const bate = r => r === null ? null : o === "=" ? r === 0 : o === "<>" || o === "!=" ? r !== 0 : o === ">" ? r > 0 : o === "<" ? r < 0 : o === ">=" ? r >= 0 : r <= 0;
      if (this.ve("ANY", "SOME", "ALL") && this.f[this.i + 1]?.v === "(") { const todos = this.come("ANY", "SOME", "ALL") === "ALL"; this.quer("("); if (!this.ve("SELECT")) this.erro("ANY e ALL precisam de uma subconsulta."); const q = this.sub(true); let v; const c = this.compara(a, { ...q, f: () => v }), rs = l => q.linhas(l).map(x => { v = x[0]; return c(l); }); return l => { const r = rs(l).map(bate); return r.includes(!todos) ? !todos : r.includes(null) ? null : todos; }; }
      const c = this.compara(a, this.expr());
      return l => { const r = c(l); return r === null ? null : o === "=" ? r === 0 : o === "<>" || o === "!=" ? r !== 0 : o === ">" ? r > 0 : o === "<" ? r < 0 : o === ">=" ? r >= 0 : r <= 0; };
    }
  }
  class Banco {
    t = {}; salvo = {}; v = {}; sp = [];
    copia(x) { return Object.fromEntries(Object.entries(x).map(([n, t]) => [n, { ...t, l: t.l.map(l => ({ ...l })) }])); }
    tab(n) { n = n.toUpperCase(); return this.t[n] || falha("Essa tabela não existe. Já fez o CREATE TABLE?", "Dynamic SQL Error", "-SQL error code = -204", "-Table unknown", "-" + n); }
    col(t, n) { n = n.toUpperCase(); return t.c.find(c => c.n === n) || falha("Essa coluna não existe na tabela.", "Dynamic SQL Error", "-SQL error code = -206", "-Column unknown", "-" + n); }
    val(s) {
      s = s.trim(); let m;
      if ((m = /^(?:DATE\s*)?'((?:[^']|'')*)'$/i.exec(s))) return m[1].replace(/''/g, "'");
      if (/^NULL$/i.test(s)) return null; if (/^TRUE$/i.test(s)) return true; if (/^FALSE$/i.test(s)) return false;
      if (/^[-+]?\d+(\.\d+)?$/.test(s)) return +s;
      falha("Texto e data vão entre aspas simples: 'Ana'.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + s);
    }
    encaixa(tn, c, v) {
      if (v === null) { if (c.nn) falha(`${c.n} é obrigatório (NOT NULL).`, `validation error for column "${tn}"."${c.n}", value "*** null ***"`); return v; }
      const conv = () => falha(`O tipo de ${c.n} é ${c.t}: esse valor não serve.`, `conversion error from string "${v}"`);
      if (/INT/.test(c.t)) { const x = Number(v); if (typeof v === "boolean" || v === "" || isNaN(x)) conv(); if (c.t !== "BIGINT" && Math.abs(x) > 2147483647) falha("Passou do limite do INTEGER.", "arithmetic exception, numeric overflow, or string truncation"); return arred(x, 0); }
      if (/^(NUM|DEC|FLO|DOU)/.test(c.t)) { const x = Number(v); if (typeof v === "boolean" || v === "" || isNaN(x)) conv(); const e = /,\s*(\d+)/.exec(c.t); return e ? +x.toFixed(+e[1]) : x; }
      if (/CHAR/.test(c.t)) { v = typeof v === "boolean" ? String(v).toUpperCase() : String(v); const m = +/\((\d+)/.exec(c.t)?.[1] || 1; if (v.length > m) falha(`Só cabem ${m} letras em ${c.n}.`, "arithmetic exception, numeric overflow, or string truncation", "-string right truncation", `-expected length ${m}, actual ${v.length}`); return v; }
      if (c.t === "DATE") return dataOk(String(v)) ? v : conv();
      if (c.t === "BOOLEAN") { if (typeof v === "boolean") return v; if (/^(true|false)$/i.test(v)) return /^true$/i.test(v); conv(); }
      return v;
    }
    unico(tn, t, lin, menos) {
      t.c.filter(c => c.pk || c.un).forEach(c => { if (lin[c.n] !== null && t.l.some(l => l !== menos && l[c.n] === lin[c.n]))
        falha(`Já existe uma linha com ${c.n} = ${lin[c.n]}. A chave não repete.`, `violation of PRIMARY or UNIQUE KEY constraint "INTEG_2" on table "${tn}"`, `-Problematic key value is ("${c.n}" = ${typeof lin[c.n] === "string" ? `'${lin[c.n]}'` : lin[c.n]})`); });
    }
    alvo(n) { // tabela ou view atualizável
      n = n.toUpperCase(); const v = this.v[n]; if (!v) { const t = this.tab(n); return { n, t, vt: t, cond: () => true }; }
      const b = this.bloco(v.f, { seco: true }).base; if (!b) falha("Essa view tem JOIN, GROUP BY, DISTINCT ou cálculo. Altere direto na tabela.", "Dynamic SQL Error", "-SQL error code = -150", `-Cannot update read-only view ${n}`);
      const t = this.t[b.tn]; return { n, t, tn: b.tn, vt: { c: b.m.map(([x, y]) => ({ ...t.c.find(c => c.n === y), n: x, k: y })) }, cond: l => b.cond(l) === true, check: v.check };
    }
    confere(a, l) { if (a.check && !a.cond(l)) falha("WITH CHECK OPTION: a view não mostraria essa linha, então ela não entra.", `Operation violates CHECK constraint CHECK_1 on view or table ${a.n}`); }
    tabela(r, a, onde) { // resultado vira tabela (derivada, CTE ou view)
      r.cab.forEach((c, i) => { if (!r.nm[i]) falha(`A coluna ${i + 1} é um cálculo: dê um nome com AS.`, "Dynamic SQL Error", "-SQL error code = -104", "-Invalid command", `-no column name specified for column number ${i + 1} in ${onde}`); if (r.cab.indexOf(c) !== i) falha(`Há duas colunas chamadas ${c}. Troque o nome de uma com AS.`, "Dynamic SQL Error", "-SQL error code = -104", "-Invalid command", `-column ${c} was specified multiple times for ${onde}`); });
      return { a, nomes: [a], c: r.cab.map((c, i) => ({ n: c, t: r.tp[i], a, tn: a })), l: r.lin.map(x => Object.fromEntries(r.cab.map((c, i) => [c, x[i]]))) };
    }
    onde(t, w) { if (!w) return () => true; const L = new Leitor(this, t, fichasSQL(w)), c = L.ou(); L.acabou(); return l => c(l) === true; }
    select(s) {
      const r = this.bloco(fichasSQL(s)); this.ult = { cab: r.cab, lin: r.lin, ids: r.ids };
      return r.lin.length ? this.grade(r.cab, r.lin, r.es) : [["-- nenhuma linha encontrada", "dim"]];
    }
    bloco(f, ctx = {}) {
      if (f[0]?.u === "WITH") {
        const L = new Leitor(this, null, f, "SELECT"), cte = { ...ctx.cte }; L.i = 1; if (L.come("RECURSIVE")) falha("WITH RECURSIVE não funciona aqui no simulador. Teste no isql.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-RECURSIVE");
        do { const nome = L.f[L.i]; if (nome?.k !== "w") L.erro("Depois do WITH vem um nome para a consulta."); L.i++; L.quer("AS"); L.quer("("); if (!L.ve("SELECT")) L.erro("Dentro dos parênteses vai um SELECT."); cte[nome.u] = this.tabela(this.bloco(L.interna(), { ...ctx, cte: { ...cte } }), nome.u, `derived table ${nome.u}`); } while (L.come(","));
        if (!L.ve("SELECT")) L.erro("Depois do WITH precisa vir o SELECT que usa a CTE."); f = f.slice(L.i); ctx = { ...ctx, cte };
      }
      const ps = [[]], tds = []; let n = 0, r, ord = [];
      f.forEach((x, i) => { if (x.v === "(") n++; if (x.v === ")") n--; if (!n && x.u === "UNION") { tds.push(f[i + 1]?.u === "ALL"); ps.push([]); } else if (!(x.u === "ALL" && f[i - 1]?.u === "UNION")) ps.at(-1).push(x); });
      if (ps.length === 1) r = this.consulta(ps[0], ctx);
      else {
        const ul = ps.at(-1), k = ul.findIndex((x, i) => x.u === "ORDER" && ul[i + 1]?.u === "BY"), or = k < 0 ? [] : ul.splice(k).slice(2);
        ps.forEach((p, i) => { if (i < ps.length - 1 && p.some(x => x.u === "ORDER")) falha("O ORDER BY vai só no final, depois da última consulta.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-UNION"); if (p[0]?.u !== "SELECT") falha("Depois do UNION vem outro SELECT.", "Dynamic SQL Error", "-SQL error code = -104", "-Unexpected end of command"); });
        const ordena = (l, cs) => [...l].sort((a, b) => { for (const [c, d] of cs) { const x = a[c], y = b[c], q = x === y ? 0 : x === null ? -1 : y === null ? 1 : x > y ? 1 : -1; if (q) return q * d; } return 0; });
        ps.map(p => this.consulta(p, ctx)).forEach((q, i) => { if (!i) return (r = q); if (q.cab.length !== r.cab.length) falha(`A 1ª consulta tem ${r.cab.length} coluna(s) e a outra tem ${q.cab.length}. Precisam ter o mesmo número.`, "Dynamic SQL Error", "-SQL error code = -104", "-Invalid command");
          r.lin = [...r.lin, ...q.lin]; if (!tds[i - 1]) { const v = new Set(); r.lin = ordena(r.lin.filter(x => { const j = JSON.stringify(x); return !v.has(j) && v.add(j); }), r.cab.map((_, c) => [c, 1])); } });
        for (let i = 0; i < or.length; i++) { const x = or[i], c = x.k === "n" ? +x.v - 1 : r.cab.indexOf(x.u); if (!r.cab[c]) falha("No UNION, ordene pelo número da coluna: ORDER BY 1.", "Dynamic SQL Error", "-SQL error code = -104", "-Invalid ORDER BY clause"); const d = /^(ASC|DESC)$/.test(or[i + 1]?.u) ? or[++i].u : ""; ord.push([c, d === "DESC" ? -1 : 1]); if (or[i + 1]?.v === ",") i++; }
        if (ord.length) r.lin = ordena(r.lin, ord); r.ids = r.lin.map(x => x[0]);
      }
      if (ps.length > 1) r.base = null;
      return r;
    }
    fonte(D) { // uma tabela do FROM, com apelido
      const nome = D.f[D.i], ctx = D.ctx; if (nome?.v === "(" && D.f[D.i + 1]?.u === "SELECT") {
        D.i++; const r = this.bloco(D.interna(), { cte: ctx.cte, seco: ctx.seco }), x = D.f[D.i]; let a = "(derivada)"; if (D.come("AS") || (x?.k === "w" && !NAO_APELIDO.test(x.u))) a = D.f[D.i++]?.u || D.erro(); return this.tabela(r, a, `derived table ${a}`); }
      if (!nome || nome.k !== "w") falha("Depois do FROM vem o nome da tabela.", "Dynamic SQL Error", "-SQL error code = -104", nome ? "-Token unknown" : "-Unexpected end of command");
      D.i++; const vw = !ctx.cte?.[nome.u] && this.v[nome.u], t = nome.u === "RDB$DATABASE" ? { c: [], l: [{}] } : ctx.cte?.[nome.u] || (vw ? this.tabela(this.bloco(vw.f, { seco: ctx.seco }), nome.u, "view " + nome.u) : this.tab(nome.u)); let a = nome.u;
      const x = D.f[D.i], y = D.f[D.i + 1]; if (D.come("AS")) a = D.f[D.i]?.k === "w" ? D.f[D.i++].u : D.erro("Depois do AS vem o apelido."); else if (x?.k === "w" && !NAO_APELIDO.test(x.u) && (!y || y.v === "," || y.v === ")" || NAO_APELIDO.test(y.u))) { a = x.u; D.i++; }
      return { a, c: t.c.map(c => ({ ...c, a, tn: nome.u })), l: t.l, nomes: [a], tn: this.t[nome.u] === t ? nome.u : null };
    }
    de(D) { // FROM com JOINs: devolve uma tabela só, já com os pares formados
      let t = D.t = this.fonte(D), junta = false;
      const larga = x => x.c.some(c => c.k) ? x : { ...x, c: x.c.map(c => ({ ...c, k: c.a + "." + c.n })), l: x.l.map(l => Object.fromEntries(x.c.map(c => [c.a + "." + c.n, l[c.n]]))) };
      for (;;) {
        let tipo, nat = false;
        if (D.come(",")) tipo = "CROSS"; else { nat = !!D.come("NATURAL"); tipo = D.come("INNER", "LEFT", "RIGHT", "FULL", "CROSS"); if (/LEFT|RIGHT|FULL/.test(tipo)) D.come("OUTER"); if (!D.come("JOIN")) { if (tipo || nat) D.erro("Faltou a palavra JOIN."); break; } tipo ||= "INNER"; }
        if (!junta) { t = larga(t); junta = true; }
        const cru = this.fonte(D); if (t.nomes.includes(cru.a)) falha(`${cru.a} aparece duas vezes no FROM. Dê um apelido diferente para cada uma.`, "Dynamic SQL Error", "-SQL error code = -204", `-alias ${cru.a} conflicts with an alias in the same statement`);
        const r = larga(cru); let us = null, on = () => true;
        const novo = { nomes: [...t.nomes, r.a], c: [...t.c, ...r.c], l: [] }; D.t = novo;
        if (nat) us = t.c.filter(c => !c.oculta && r.c.some(y => y.n === c.n)).map(c => c.n);
        else if (tipo !== "CROSS") {
          if (D.come("USING")) { D.quer("("); us = []; do { const x = D.f[D.i++]; if (!x || !t.c.some(c => c.n === x.u && !c.oculta) || !r.c.some(c => c.n === x.u)) falha("No USING vai uma coluna que existe, com o mesmo nome, nas duas tabelas.", "Dynamic SQL Error", "-SQL error code = -206", "-Column unknown", "-" + (x?.v || "")); us.push(x.u); } while (D.come(",")); D.quer(")"); }
          else { D.come("ON") || D.erro("Faltou o ON: qual coluna liga as duas tabelas?"); const c = D.ou(); on = l => c(l) === true; }
        }
        const pares = (us || []).map(n => [t.c.find(c => c.n === n && !c.oculta), r.c.find(c => c.n === n)]);
        if (pares.length) on = l => pares.every(([x, y]) => l[x.k] !== null && l[x.k] === l[y.k]);
        const vaz = x => Object.fromEntries(x.c.map(c => [c.k, null])), vt = vaz(t), vr = vaz(r), usou = new Set();
        if (tipo === "RIGHT") r.l.forEach(b => { let n = 0; t.l.forEach(a => { const l = { ...a, ...b }; if (on(l)) { n++; novo.l.push(l); } }); if (!n) novo.l.push({ ...vt, ...b }); });
        else { t.l.forEach(a => { let n = 0; r.l.forEach(b => { const l = { ...a, ...b }; if (on(l)) { n++; usou.add(b); novo.l.push(l); } }); if (!n && /LEFT|FULL/.test(tipo)) novo.l.push({ ...a, ...vr }); }); if (tipo === "FULL") r.l.forEach(b => usou.has(b) || novo.l.push({ ...vt, ...b })); }
        if (pares.length) { const vs = pares.map(([x, y]) => ({ ...x, a: "", tn: x.tn, k: `${novo.nomes.join("+")}.${x.n}`, x: x.k, y: y.k })); pares.flat().forEach(c => { novo.c[novo.c.indexOf(c)] = { ...c, oculta: true }; }); novo.c.unshift(...vs); novo.l.forEach(l => vs.forEach(v => (l[v.k] = l[v.x] ?? l[v.y]))); }
        t = novo;
      }
      return (D.t = t);
    }
    consulta(f, ctx = {}) {
      let n = 0; const k = f.findIndex(x => (x.v === "(" ? n++ : x.v === ")" && n--, x.u === "FROM" && !n));
      if (k < 0) falha("Faltou o FROM: de qual tabela?", "Dynamic SQL Error", "-SQL error code = -104", "-Unexpected end of command");
      const D = new Leitor(this, null, f.slice(k + 1), "WHERE", ctx), t = this.de(D), A = new Leitor(this, t, f.slice(1, k), "SELECT", ctx), igual = (g, c) => g.c && !g.agg ? chave(g.c) === c : g.txt === c;
      const num = L => { const x = L.f[L.i]; if (x?.k !== "n") L.erro("Aqui vai um número."); L.i++; return +x.v; };
      let first = Infinity, skip = 0; if (A.come("FIRST")) first = num(A); if (A.come("SKIP")) skip = num(A); const dist = A.come("DISTINCT"), it = [];
      do {
        const poe = c => { const ch = chave(c); it.push({ n: c.n, e: casas(c), c, f: l => l[ch], livres: [ch], txt: c.n, nm: true }); }, ap = A.f[A.i];
        if (A.ve("*")) { A.i++; t.c.filter(c => !c.oculta).forEach(poe); }
        else if (ap?.k === "w" && A.f[A.i + 1]?.v === "." && A.f[A.i + 2]?.v === "*") { const cs = t.c.filter(c => c.a === ap.u); if (!cs.length) falha(`Nenhuma tabela do FROM se chama ${ap.u}.`, "Dynamic SQL Error", "-SQL error code = -206", "-Column unknown", "-" + ap.u + ".*"); A.i += 3; cs.forEach(poe); }
        else { const { x, ...m } = A.mede(() => A.expr()), i = { ...x, ...m }; if (A.come("AS") || A.f[A.i]?.k === "w") { i.n = A.f[A.i++]?.u || A.erro(); i.nm = true; } else i.nm = !!i.c && !i.sub; it.push(i); }
      } while (A.come(","));
      A.acabou();
      let l = t.l, cond = () => true; if (D.come("WHERE")) { cond = D.ou(); if (!ctx.seco) l = l.filter(x => cond(x) === true); }
      D.onde = "SELECT"; const gr = [], ord = []; let hav = null;
      const item = L => { const x = L.f[L.i], so = !L.f[L.i + 1] || L.f[L.i + 1].k === "w" || L.f[L.i + 1].v === ","; let e; if (so && x?.k === "n") { e = it[+x.v - 1] || L.erro("Não há coluna com esse número."); L.i++; return e; } if (so && x && (e = it.find(y => y.n === x.u))) { L.i++; return e; } const { x: y, ...m } = L.mede(() => L.expr()); return { ...y, ...m }; };
      const agrupa = D.come("GROUP"); if (agrupa) { D.quer("BY"); do gr.push(item(D)); while (D.come(",")); if (gr.some(g => g.agg)) falha("No GROUP BY vão só colunas, sem COUNT, SUM, AVG…", "Dynamic SQL Error", "-SQL error code = -104", "-Cannot use an aggregate or window function in a GROUP BY clause"); }
      if (D.come("HAVING")) hav = D.mede(() => D.ou());
      if (D.ve("WHERE")) D.erro("O WHERE vem antes do GROUP BY.");
      if (D.come("ORDER")) { D.quer("BY"); do { const e = item(D); ord.push([e, D.come("DESC", "ASC") === "DESC" ? -1 : 1]); } while (D.come(",")); }
      if (D.come("OFFSET")) { skip = num(D); D.come("ROWS", "ROW"); } if (D.come("FETCH")) { D.come("NEXT", "FIRST"); first = num(D); D.come("ROWS", "ROW"); D.quer("ONLY"); }
      D.acabou();
      const cmp = (x, y) => x === y ? 0 : x === null ? -1 : y === null ? 1 : x > y ? 1 : -1, junta = agrupa || hav || it.some(i => i.agg) || ord.some(o => o[0].agg);
      if (junta) {
        const pode = i => i.livres.every(c => gr.some(g => igual(g, c))) || gr.some(g => g.txt === i.txt), nao = (i, onde) => falha(gr.length ? `${i.livres.find(c => !gr.some(g => igual(g, c)))} não está no GROUP BY nem dentro de uma função (COUNT, SUM, AVG, MIN, MAX, LIST).` : "Para misturar COUNT com colunas é preciso GROUP BY.", "Dynamic SQL Error", "-SQL error code = -104", onde);
        it.forEach(i => pode(i) || nao(i, "-Invalid expression in the select list (not contained in either an aggregate function or the GROUP BY clause)"));
        if (hav && !pode(hav)) nao(hav, "-Invalid expression in the HAVING clause (neither an aggregate function nor a part of the GROUP BY clause)");
        ord.forEach(([o]) => pode(o) || nao(o, "-Invalid expression in the ORDER BY clause (not contained in either an aggregate function or the GROUP BY clause)"));
        if (!ctx.seco) { const m = new Map(); if (!gr.length) m.set("", [[], l]); else l.forEach(x => { const v = gr.map(g => g.f(x)), j = JSON.stringify(v); if (!m.has(j)) m.set(j, [v, []]); m.get(j)[1].push(x); });
        l = [...m.values()].sort((a, b) => { for (let i = 0; i < gr.length; i++) { const r = cmp(a[0][i], b[0][i]); if (r) return r; } return 0; }).map(([, ls]) => ({ ...ls[0], [GRUPO]: ls })); if (hav) l = l.filter(x => hav.x(x) === true); }
      }
      const cara = { cab: it.map(c => c.n), es: it.map(c => c.e), nm: it.map(c => c.nm), tp: it.map(c => c.c?.t || (c.d ? "DATE" : c.e ? `NUMERIC(18,${c.e})` : "")), base: !junta && !dist && t.tn && first === Infinity && !skip && it.every(c => c.c && !c.fora && !c.sub) ? { tn: t.tn, m: it.map(c => [c.n, chave(c.c)]), cond } : null };
      if (ctx.seco) return { ...cara, lin: [], ids: [] };
      if (ord.length) l = [...l].sort((a, b) => { for (const [e, d] of ord) { const r = cmp(e.f(a), e.f(b)); if (r) return r * d; } return 0; });
      let lin = l.map(x => { const v = it.map(c => c.f(x)); return [v, junta ? v[0] : t.c.length ? x[chave(t.c[0])] : 0]; });
      if (dist) { const v = new Set(); lin = lin.filter(([r]) => { const j = JSON.stringify(r); return !v.has(j) && v.add(j); }); }
      lin = lin.slice(skip, skip + first);
      return { ...cara, lin: lin.map(x => x[0]), ids: lin.map(x => x[1]) };
    }
    exec(s) {
      s = s.replace(/--.*$/gm, "").trim().replace(/;\s*$/, "").replace(/\s+/g, " "); let m; this.ult = null;
      if (!s) return [];
      if ((m = /^CREATE TABLE (\w+) ?\((.*)\)$/i.exec(s))) {
        const n = m[1].toUpperCase(); if (this.t[n] || this.v[n]) falha("Essa tabela já existe.", "unsuccessful metadata update", `-CREATE TABLE ${n} failed`, `-Table ${n} already exists`);
        const c = [], pks = [];
        parte(m[2]).forEach(d => { let x;
          if ((x = /^(?:CONSTRAINT \w+ )?PRIMARY KEY ?\((\w+)\)$/i.exec(d))) return pks.push(x[1].toUpperCase());
          x = /^(\w+) (SMALLINT|INTEGER|INT|BIGINT|DOUBLE PRECISION|FLOAT|DATE|BOOLEAN|(?:NUMERIC|DECIMAL|VARCHAR|CHAR) ?\([\d, ]+\))(.*)$/i.exec(d) || falha("Cada coluna precisa de nome e tipo: NOME VARCHAR(80).", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + d);
          const r = x[3], id = /AS IDENTITY/i.test(r), df = id ? null : /DEFAULT ('[^']*'|\S+)/i.exec(r), pk = /PRIMARY KEY/i.test(r);
          c.push({ n: x[1].toUpperCase(), t: x[2].toUpperCase().replace(/^INT$/, "INTEGER"), pk, id, un: /UNIQUE/i.test(r), nn: pk || id || /NOT NULL/i.test(r), df: df ? this.val(df[1]) : null }); });
        pks.forEach(p => { const x = c.find(y => y.n === p); if (x) x.pk = x.nn = true; });
        this.t[n] = { c, l: [] }; this.salvo[n] = { c, l: [] }; return [[`-- tabela ${n} criada com ${c.length} coluna(s)`, "dim"]];
      }
      if ((m = /^INSERT INTO (\w+) ?(?:\(([^)]*)\))? ?VALUES ?\((.*?)\)(?: RETURNING (\w+))?$/i.exec(s))) {
        const al = this.alvo(m[1]), n = al.tn || al.n, t = al.t, cs = (m[2] ? m[2].split(",").map(x => this.col(al.vt, x.trim())) : al.vt.c).map(x => t.c.find(c => c.n === chave(x))), vs = parte(m[3]).map(x => this.val(x));
        if (cs.length !== vs.length) falha(`São ${cs.length} coluna(s) e você mandou ${vs.length} valor(es).`, "Dynamic SQL Error", "-SQL error code = -804", "-Count of read-write columns does not equal count of values");
        const l = {}; t.c.forEach(c => { const k = cs.indexOf(c); l[c.n] = this.encaixa(n, c, k < 0 ? (c.id ? (t.g = (t.g || 0) + 1) : c.df) : vs[k]); });
        this.confere(al, l); this.unico(n, t, l); t.l.push(l); return [["-- 1 linha inserida", "dim"], ...(m[4] ? this.grade([this.col(t, m[4]).n], [[l[m[4].toUpperCase()]]]) : [])];
      }
      if (/^(SELECT|WITH)\b/i.test(s)) return this.select(s);
      if ((m = /^(CREATE OR ALTER|RECREATE|CREATE|ALTER) VIEW (\w+) ?(?:\(([^)]*)\) ?)?AS ((?:SELECT|WITH)\b.*?)( WITH CHECK OPTION)?$/i.exec(s))) {
        const n = m[2].toUpperCase(), f = fichasSQL(m[4]), modo = m[1].toUpperCase(); if (this.t[n] || (this.v[n] && modo === "CREATE")) falha(this.t[n] ? "Já existe uma tabela com esse nome." : "Essa view já existe. Use CREATE OR ALTER VIEW para trocar.", "unsuccessful metadata update", `-CREATE VIEW ${n} failed`, `-Table ${n} already exists`);
        if (m[3]) falha("Aqui, dê os nomes das colunas com AS dentro do SELECT.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-("); if (f.some(x => x.u === n)) falha("A view não pode ler dela mesma.", "Dynamic SQL Error", "-SQL error code = -204", "-Table unknown", "-" + n);
        const r = this.bloco(f, { seco: true }); this.tabela(r, n, "view " + n); if (m[5] && !r.base) falha("WITH CHECK OPTION só vale em view de uma tabela, sem JOIN nem GROUP BY.", "unsuccessful metadata update", `-CREATE VIEW ${n} failed`, "-Dynamic SQL Error", "-SQL error code = -607");
        this.v[n] = { f, check: !!m[5], sql: s }; return [[`-- view ${n} criada: guarda a consulta, não os dados`, "dim"]]; }
      if ((m = /^DROP VIEW (\w+)$/i.exec(s))) { const n = m[1].toUpperCase(); if (!this.v[n]) falha("Essa view não existe.", "unsuccessful metadata update", `-DROP VIEW ${n} failed`, `-View ${n} not found`); delete this.v[n]; return [["-- view apagada; os dados da tabela continuam", "dim"]]; }
      if (/^SHOW VIEWS?$/i.test(s)) { const n = Object.keys(this.v); return n.length ? n.map(x => ["       " + x, ""]) : [["There are no views in this database", ""]]; }
      if ((m = /^SAVEPOINT (\w+)$/i.exec(s))) { const n = m[1].toUpperCase(); this.sp = [...this.sp.filter(x => x[0] !== n), [n, this.copia(this.t)]]; return [[`-- ponto ${n} marcado`, "dim"]]; }
      if ((m = /^(ROLLBACK TO|RELEASE)(?: SAVEPOINT)? (\w+)$/i.exec(s))) { const n = m[2].toUpperCase(), k = this.sp.findIndex(x => x[0] === n); if (k < 0) falha("Esse ponto não existe nesta transação. COMMIT e ROLLBACK apagam os pontos.", `Unable to find savepoint with name ${n} in transaction context`); if (/^REL/i.test(m[1])) { this.sp = this.sp.slice(0, k); return [["-- ponto liberado", "dim"]]; } this.t = this.copia(this.sp[k][1]); this.sp = this.sp.slice(0, k + 1); return [[`-- voltou ao ponto ${n}; a transação continua aberta`, "dim"]]; }
      if ((m = /^UPDATE (\w+) SET (.+)$/i.exec(s))) {
        for (let i = 0, n = 0, q = false; i < m[2].length; i++) { const c = m[2][i]; if (c === "'") q = !q; if (q) continue; if (c === "(") n++; if (c === ")") n--; if (!n && /^ WHERE ./i.test(m[2].slice(i, i + 8))) { m = [m[0], m[1], m[2].slice(0, i), m[2].slice(i + 7)]; break; } }
        const av = this.alvo(m[1]), n = av.tn || av.n, t = av.t, sets = parte(m[2]).map(x => { const y = /^(\w+) ?= ?(.+)$/.exec(x) || falha("Use COLUNA = valor.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + x), c = this.col(av.vt, y[1]); const L = new Leitor(this, av.vt, fichasSQL(y[2])), e = L.expr(); L.acabou(); return [c, e]; });
        const onde = this.onde(av.vt, m[3]), al = t.l.filter(l => av.cond(l) && onde(l)), antes = t.l.map(l => ({ ...l }));
        try { al.forEach(l => { const vs = sets.map(([c, e]) => this.encaixa(n, c, e.f(l))); sets.forEach(([c], k) => (l[chave(c)] = vs[k])); this.confere(av, l); this.unico(n, t, l, l); }); } catch (e) { t.l = antes; throw e; }
        return [[`-- ${al.length} linha(s) alterada(s)`, "dim"], ...(m[3] ? [] : [["⚠ Sem WHERE, o UPDATE pegou todas as linhas!", "y"]])];
      }
      if ((m = /^DELETE FROM (\w+)(?: WHERE (.+))?$/i.exec(s))) {
        const av = this.alvo(m[1]), t = av.t, f = this.onde(av.vt, m[2]), a = t.l.length, sai = t.l.filter(l => av.cond(l) && f(l)); t.l = t.l.filter(l => !sai.includes(l));
        return [[`-- ${a - t.l.length} linha(s) apagada(s)`, "dim"], ...(m[2] ? [] : [["⚠ Sem WHERE, o DELETE apagou tudo!", "y"]])];
      }
      if ((m = /^DROP TABLE (\w+)$/i.exec(s))) { this.tab(m[1]); delete this.t[m[1].toUpperCase()]; delete this.salvo[m[1].toUpperCase()]; return [["-- tabela apagada", "dim"]]; }
      if (/^SHOW TABLES$/i.test(s)) { const n = Object.keys(this.t); return n.length ? n.map(x => ["       " + x, ""]) : [["There are no tables in this database", ""]]; }
      if (/^ROLLBACK$/i.test(s)) { this.sp = []; const g = this.t; this.t = this.copia(this.salvo); for (const n in this.t) this.t[n].g = g[n]?.g; return [["-- desfeito: voltou ao último COMMIT", "dim"]]; }
      if (/^COMMIT$/i.test(s)) { this.sp = []; this.salvo = this.copia(this.t); return [["-- confirmado", "dim"]]; }
      falha("Aqui funcionam: CREATE TABLE, INSERT, SELECT, UPDATE, DELETE, COMMIT, ROLLBACK, DROP TABLE e SHOW TABLES.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + s.split(" ")[0]);
    }
    grade(cab, lin, es = []) {
      const tx = (v, i) => v !== null && typeof v === "number" && es[i] ? v.toFixed(es[i]) : v === null ? "<null>" : v === true ? "<true>" : v === false ? "<false>" : String(v), num = cab.map((_, i) => lin.every(l => l[i] === null || typeof l[i] === "number"));
      const w = cab.map((c, i) => Math.min(36, Math.max(c.length, 6, ...lin.map(l => tx(l[i], i).length)))), pad = (s, i) => num[i] ? s.padStart(w[i]) : s.padEnd(w[i]);
      return [[cab.map(pad).join(" "), ""], [w.map(n => "=".repeat(n)).join(" "), ""], ...lin.map(l => [l.map((v, i) => pad(tx(v, i), i)).join(" "), ""])];
    }
    roda(s) { try { return this.exec(s); } catch (e) { if (!(e instanceof ErroSQL)) throw e; return [["Statement failed", "er"], ...e.linhas.map(l => [l, "er"]), ["👉 " + e.dica, "y"]]; } }
  }
  window.V = { ritmo: 1, cena: (id, f) => (cenas[id] = f), passos: (id, f) => (passos[id] = f), toca, voa, sql, esc, Banco };
})();
