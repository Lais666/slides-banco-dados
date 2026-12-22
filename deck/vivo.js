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
  const CHAVES = /^(CREATE|DATABASE|TABLE|INSERT|INTO|VALUES|SELECT|FROM|WHERE|UPDATE|SET|DELETE|DROP|ALTER|ADD|COMMIT|ROLLBACK|CONNECT|USER|PASSWORD|DEFAULT|CHARACTER|PRIMARY|FOREIGN|KEY|REFERENCES|NOT|NULL|AND|OR|LIKE|IS|IN|BETWEEN|ORDER|GROUP|BY|HAVING|ASC|DESC|CHECK|CONSTRAINT|UNIQUE|SHOW|TABLES|TRUE|FALSE|JOIN|INNER|LEFT|RIGHT|FULL|OUTER|CROSS|NATURAL|USING|ON|AS|COUNT|DISTINCT|FIRST|SKIP|CONTAINING|STARTING|WITH|RETURNING|OFFSET|FETCH|NEXT|ROWS|ONLY|CAST|IDENTITY|UNION|ALL|CASE|WHEN|THEN|ELSE|END|IIF|COALESCE|NULLIF|SUM|AVG|MIN|MAX|LIST|EXTRACT|YEAR|MONTH|DAY|DATEADD|DATEDIFF|CURRENT_DATE|CURRENT_TIMESTAMP|UPPER|LOWER|TRIM|SUBSTRING|POSITION|REPLACE|CHAR_LENGTH|ROUND|TRUNC|CEILING|FLOOR|ABS|MOD|LPAD|GRANT|REVOKE|TO|EXISTS|ANY|SOME|VIEW|OPTION|RECURSIVE|SAVEPOINT|RELEASE|PROCEDURE|FUNCTION|TRIGGER|EXCEPTION|RETURNS|RETURN|DECLARE|VARIABLE|BEGIN|IF|WHILE|FOR|DO|SUSPEND|EXIT|LEAVE|EXECUTE|BLOCK|BEFORE|AFTER|ACTIVE|INACTIVE|INSERTING|UPDATING|DELETING|POST_EVENT|TERM|DETERMINISTIC|RETURNING_VALUES|MINVALUE|MAXVALUE|NEW|OLD|CURRENT_USER|CURRENT_ROLE|ROLE|PUBLIC|PRIVILEGES)$/i;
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
  const FUNCOES = { MINVALUE: (...a) => a.includes(null) ? null : a.reduce((x, y) => y < x ? y : x), MAXVALUE: (...a) => a.includes(null) ? null : a.reduce((x, y) => y > x ? y : x), UPPER: x => x === null ? null : String(x).toUpperCase(), LOWER: x => x === null ? null : String(x).toLowerCase(), CHAR_LENGTH: x => x === null ? null : String(x).length, COALESCE: (...a) => a.find(x => x !== null) ?? null,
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
      const r = this.db.bloco(f, { cte: ctx.cte, fora: esc, seco: true }), fixo = !esc.usa.length && longe.every(([e, n]) => e.usa.length === n); let guardado;
      if (!this.dentro) this.livres.push(...esc.usa);
      if (uma && r.cab.length !== 1) falha(`A subconsulta trouxe ${r.cab.length} colunas. Aqui ela só pode ter uma.`, "Dynamic SQL Error", "-SQL error code = -104", "-Invalid command");
      return { n: r.cab[0], e: r.es[0], c: { n: r.cab[0], t: r.tp[0] }, d: r.tp[0] === "DATE", linhas: l => { if (fixo && guardado) return guardado; return (guardado = this.db.bloco(f, { cte: ctx.cte, fora: { t, l, acima: ctx.fora, usa: [] } }).lin); } };
    }
    args() { const as = []; if (this.come(")")) return as; do as.push(this.expr()); while (this.come(",")); this.quer(")"); return as; }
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
      if (x.v === ":") { this.i++; const y = this.f[this.i]; for (let e = this.ctx.fora; e; e = e.acima) { const c = e.vars && e.t.c.find(c => c.n === y?.u && !c.oculta); if (c) { this.i++; e.usa.push(c.n); return { n: c.n, e: casas(c), c, fora: true, d: c.t === "DATE", f: () => e.l[c.n] ?? null }; } } falha("Essa variável não foi declarada nesta rotina.", "Dynamic SQL Error", "-SQL error code = -206", "-Column unknown", "-" + (y?.u || ":")); }
      if (x.k !== "w") this.erro();
      if (x.u === "CURRENT_USER" || (x.u === "USER" && !this.t.c.some(c => c.n === "USER"))) return { ...k(this.db.quem), n: x.u };
      if (x.u === "CURRENT_ROLE") return { ...k(this.db.papel || "NONE"), n: x.u };
      if (x.u === "NULL") return k(null); if (x.u === "TRUE") return k(true); if (x.u === "FALSE") return k(false); if (x.u === "CURRENT_DATE") return { ...k(hojeISO()), n: x.u, d: true }; if (x.u === "CURRENT_TIMESTAMP") return { ...k(hojeISO() + " " + new Date().toTimeString().slice(0, 8)), n: x.u, d: true };
      if (x.u === "CASE") { this.i++; return this.caso(); }
      const prox = this.f[this.i + 1];
      if (x.u === "DATE" && prox?.k === "s") { this.i++; return { ...this.fator(), d: true }; }
      if (prox?.v === "(") {
        this.i += 2;
        if (x.u === "CAST") { const a = this.expr(); this.quer("AS"); let tp = ""; for (let n = 0; this.f[this.i] && (n || !this.ve(")")); this.i++) { const y = this.f[this.i].u; n += y === "(" ? 1 : y === ")" ? -1 : 0; tp += y; } this.quer(")"); const c = { n: "CAST", t: tp }; return { n: "CAST", e: casas(c), f: l => this.db.encaixa("", c, a.f(l)) }; }
        if (AGREGA.test(x.u)) return this.agrega(x.u); const es = this.especial(x.u); if (es) return es;
        const pr = this.db.fn[x.u]; if (pr) { this.db.exige("EXECUTE", x.u, "FUNCTION"); const as = this.args(), c = { n: x.u, t: pr.tipo }; this.db.confereArgs(pr, as); return { n: x.u, e: casas(c), d: c.t === "DATE", bool: c.t === "BOOLEAN", f: l => this.db.chama(pr, as.map(a => a.f(l))).ret }; }
        const fn = FUNCOES[x.u]; if (!fn) falha("Essa função não funciona aqui no simulador.", "Dynamic SQL Error", "-SQL error code = -804", "-Function unknown", "-" + x.u);
        const as = [this.expr()]; while (this.come(",")) as.push(this.expr()); this.quer(")"); return { n: x.u, e: /^(COALESCE|M(IN|AX)VALUE)$/.test(x.u) ? Math.max(...as.map(a => a.e)) : /^(ROUND|TRUNC|ABS|NULLIF)$/.test(x.u) ? as[0].e : 0, d: x.u === "COALESCE" && as[0].d, f: l => fn(...as.map(a => a.f(l))) };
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
    grupo() { if (!this.ve("(") || this.f[this.i + 1]?.u === "SELECT") return false; for (let j = this.i, n = 0; j < this.f.length; j++) { const u = this.f[j].u; if (u === "(" && this.f[j + 1]?.u === "SELECT") { for (let k = 0; j < this.f.length; j++) { if (this.f[j].v === "(") k++; else if (this.f[j].v === ")" && !--k) break; } continue; } if (u === "EXISTS") return true; if (u === "(") n++; else if (u === ")") { if (!--n) return false; } else if (this.f[j].k !== "s" && /^(<>|!=|>=|<=|=|<|>|LIKE|IS|IN|BETWEEN|CONTAINING|STARTING|AND|OR|NOT)$/.test(u)) return true; } return false; }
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
      const o = this.come("=", "<>", "!=", ">", "<", ">=", "<="); if (!o && (a.bool || a.c?.t === "BOOLEAN")) return l => a.f(l); if (!o) this.erro("Confira o WHERE: falta comparar com alguma coisa.");
      const bate = r => r === null ? null : o === "=" ? r === 0 : o === "<>" || o === "!=" ? r !== 0 : o === ">" ? r > 0 : o === "<" ? r < 0 : o === ">=" ? r >= 0 : r <= 0;
      if (this.ve("ANY", "SOME", "ALL") && this.f[this.i + 1]?.v === "(") { const todos = this.come("ANY", "SOME", "ALL") === "ALL"; this.quer("("); if (!this.ve("SELECT")) this.erro("ANY e ALL precisam de uma subconsulta."); const q = this.sub(true); let v; const c = this.compara(a, { ...q, f: () => v }), rs = l => q.linhas(l).map(x => { v = x[0]; return c(l); }); return l => { const r = rs(l).map(bate); return r.includes(!todos) ? !todos : r.includes(null) ? null : todos; }; }
      const c = this.compara(a, this.expr());
      return l => { const r = c(l); return r === null ? null : o === "=" ? r === 0 : o === "<>" || o === "!=" ? r !== 0 : o === ">" ? r > 0 : o === "<" ? r < 0 : o === ">=" ? r >= 0 : r <= 0; };
    }
  }
  class Banco {
    t = {}; salvo = {}; v = {}; sp = []; pr = {}; fn = {}; tr = {}; ex = {}; ev = []; esc = null; fundo = 0; eco = []; quem = "SYSDBA"; papel = ""; us = { SYSDBA: "masterkey" }; ro = {}; gr = []; livre = 0; rot = "";
    /* PSQL */
    get cx() { return this.esc ? { fora: this.esc } : {}; }
    foto() { return [this.ev.length, Object.values(this.t).map(t => [t, [...t.l], t.l.map(l => ({ ...l }))])]; }
    volta([e, ts]) { this.ev.length = Math.min(this.ev.length, e); ts.forEach(([t, ls, cs]) => { t.l = ls; ls.forEach((l, i) => Object.assign(l, cs[i])); }); }
    confereArgs(r, as) { if (as.length !== r.ent.length) falha(`${r.nome} recebe ${r.ent.length} parâmetro(s) e você mandou ${as.length}.`, "Dynamic SQL Error", "-SQL error code = -170", `-Parameter mismatch for ${r.fn ? "function" : "procedure"} ${r.nome}`); }
    escopo(r, l = {}) { return { vars: true, t: { c: r.cols }, l, acima: null, usa: [] }; }
    chama(r, vs = [], extra = {}, uma) { // roda uma rotina: { linhas, ret, l }
      if (this.fundo > 60) falha("A rotina ficou chamando a si mesma sem parar.", "Too many concurrent executions of the same request");
      const rotAntes = this.rot; this.rot = `${r.quando ? "TRIGGER" : r.fn ? "FUNCTION" : "PROCEDURE"} ${r.nome}`; const antes = this.esc, e = (this.esc = this.escopo(r, extra)), R = { linhas: [], ret: null, l: e.l, r, uma, voltas: 0 }; this.fundo++;
      try { r.cols.forEach(c => { if (!c.oculta && !(c.n in e.l)) e.l[c.n] = null; }); r.ent.forEach((c, i) => (e.l[c.n] = this.encaixa("", c, vs[i])));
        for (const d of r.decl) if (d.ini) e.l[d.c.n] = this.encaixa("", d.c, this.le(d.ini).f({})); const f = this.anda(r.corpo, R); if (r.fn && f !== "RET") falha("A function terminou sem passar por um RETURN.", "FUNCTION " + r.nome + " returned no value"); return R;
      } catch (x) { if (x instanceof ErroSQL && !x.onde) { x.onde = true; x.linhas.push(`-At ${r.fn ? "function" : r.quando ? "trigger" : "procedure"} '${r.nome}'`); } throw x; } finally { this.esc = antes; this.fundo--; this.rot = rotAntes; }
    }
    le(f, cond) { // expressão ou condição do PSQL
      const novo = () => new Leitor(this, { c: [], l: [] }, f, "WHERE", this.cx); let L = novo(); if (cond) { const c = L.ou(); L.acabou(); return { f: c }; }
      try { const e = L.expr(); L.acabou(); return e; } catch (er) { if (!(er instanceof ErroSQL)) throw er; try { L = novo(); const c = L.ou(); L.acabou(); return { f: c, e: 0, bool: true }; } catch (e2) { if (!(e2 instanceof ErroSQL)) throw e2; throw er; } }
    }
    poe(alvo, v, R) { const c = R.r.cols.find(c => (c.k || c.n) === alvo); this.esc.l[alvo] = this.encaixa("", { ...c, nn: false }, v ?? null); }
    anda(n, R) {
      if (++R.voltas > 20000) falha("O laço não termina nunca. Confira a condição do WHILE.", "Operation was cancelled"); this.aoPasso?.(n, this.esc.l, R.r);
      switch (n.t) {
        case "BLOCO": try { for (const c of n.cs) { const f = this.anda(c, R); if (f) return f; } } catch (e) { if (!(e instanceof ErroSQL)) throw e; const w = n.ws.find(w => w.any || (e.exc && w.exc === e.exc)); if (!w) throw e; const ant = R.erro; R.erro = e; const f = this.anda(w.c, R); R.erro = ant; return f; } return "";
        case "IF": return this.le(n.q, true).f({}) === true ? this.anda(n.a, R) : n.b ? this.anda(n.b, R) : "";
        case "WHILE": while (this.le(n.q, true).f({}) === true) { const f = this.anda(n.c, R); if (f === "SAI") break; if (f) return f; } return "";
        case "FOR": for (const l of this.bloco(n.q, this.cx).lin) { n.em.forEach((v, i) => this.poe(v, l[i], R)); this.aoPasso?.({ t: "INTO", n }, this.esc.l, R.r); const f = this.anda(n.c, R); if (f === "SAI") break; if (f) return f; } return "";
        case "SELECT": { const l = this.bloco(n.q, this.cx).lin; if (l.length > 1) falha("O SELECT … INTO trouxe várias linhas, mas a variável guarda uma só. Use FOR SELECT.", "multiple rows in singleton select"); if (l.length) n.em.forEach((v, i) => this.poe(v, l[0][i], R)); return ""; }
        case "=": this.poe(n.v, this.le(n.e).f({}), R); return "";
        case "SUSPEND": R.linhas.push(Object.fromEntries(R.r.sai.map(c => [c.n, this.esc.l[c.n]]))); return R.uma ? "FIM" : "";
        case "EXIT": return "FIM"; case "LEAVE": return "SAI";
        case "RETURN": R.ret = this.encaixa("", { n: R.r.nome, t: R.r.tipo }, this.le(n.e).f({})); return "RET";
        case "EXCEPTION": { if (!n.n) { if (R.erro) throw R.erro; return ""; } const k = Object.keys(this.ex), msg = n.e ? String(this.le(n.e).f({})) : this.ex[n.n], e = new ErroSQL([`exception ${k.indexOf(n.n) + 1}`, "-" + n.n, "-" + msg], "A regra que mora no banco barrou: nada foi gravado."); e.exc = n.n; throw e; }
        case "EVENTO": this.ev.push(String(this.le(n.e).f({}))); return "";
        case "CHAMA": { this.exige("EXECUTE", n.n, "PROCEDURE"); const r = this.pr[n.n], as = n.as.map(a => this.le(a)); this.confereArgs(r, as); const x = this.chama(r, as.map(a => a.f({})), {}, true); n.em.forEach((v, i) => this.poe(v, x.l[r.sai[i]?.n], R)); return ""; }
        case "DML": { const f = this.foto(); try { this.fundo++; this.exec(n.s); } catch (e) { if (e instanceof ErroSQL) this.volta(f); throw e; } finally { this.fundo--; } if (this.ultLinha) n.em.forEach((v, i) => this.poe(v, this.ultLinha[n.ret[i]], R)); return ""; }
      }
    }
    dispara(tn, q, op, l, novo) { // devolve a linha NEW, que o BEFORE pode ter mudado
      const ts = Object.values(this.tr).filter(r => r.ativo && r.tab === tn && r.quando === q && r.ops.includes(op)).sort((a, b) => a.pos - b.pos || a.ord - b.ord);
      for (const r of ts) { const e = { INSERTING: op === "INSERT", UPDATING: op === "UPDATE", DELETING: op === "DELETE" }; r.cols.forEach(c => { if (c.a === "OLD") e[c.k] = l ? l[c.n] : null; if (c.a === "NEW") e[c.k] = novo ? novo[c.n] : null; });
        this.eco.push({ t: "trigger", nome: r.nome, q, op }); const x = this.chama(r, [], e); if (novo && q === "BEFORE") r.cols.forEach(c => { if (c.a === "NEW") novo[c.n] = x.l[c.k]; }); }
      return novo;
    }
    /* quem pode o quê */
    solto(f) { this.livre++; try { return f(); } finally { this.livre--; } }
    le1(n) { const t = this.tab(n); this.exige("SELECT", n); return t; }
    meus() { const p = ["PUBLIC", "USER " + this.quem], r = Object.keys(this.ro).filter(r => (this.papel === r && this.temRole(r)) || this.gr.some(g => g.r === r && g.para === "USER " + this.quem && g.padrao)); if (this.rot) p.push(this.rot); return [...p, ...r.map(x => "ROLE " + x)]; }
    temRole(r) { return this.gr.some(g => g.r === r && (g.para === "USER " + this.quem || g.para === "PUBLIC")); }
    pode(pv, ob, col) { if (this.quem === "SYSDBA" || this.livre) return true; const m = this.meus(); return this.gr.some(g => g.pv === pv && g.ob === ob && m.includes(g.para) && (!g.cols || (col && g.cols.includes(col)))); }
    exige(pv, ob, tipo, cols) {
      ob = ob.toUpperCase(); tipo ||= this.v[ob] ? "VIEW" : "TABLE"; const ruim = (cols || [undefined]).find(c => !this.pode(pv, ob, c)); if (!(cols || [undefined]).some(c => !this.pode(pv, ob, c))) return;
      const parcial = ruim && this.gr.some(g => g.pv === pv && g.ob === ob && g.cols && this.meus().includes(g.para)), r = Object.keys(this.ro).find(r => r !== this.papel && this.temRole(r) && this.gr.some(g => g.para === "ROLE " + r && g.pv === pv && g.ob === ob));
      falha(r ? `${this.quem} tem a role ${r}, mas a conexão não informou a role.` : parcial ? `${this.quem} só pode mudar algumas colunas, e ${ruim} não está entre elas.` : this.rot && this.rot !== `${tipo} ${ob}` ? `Nem ${this.quem} nem a rotina ${this.rot.split(" ")[1]} têm ${pv} em ${ob}. Dê o privilégio à rotina.` : `Falta um GRANT ${pv} ON ${tipo === "PROCEDURE" || tipo === "FUNCTION" ? tipo + " " : ""}${ob} TO ${this.quem}.`, `no permission for ${pv} access to ${parcial ? `COLUMN ${ob}.${ruim}` : `${tipo} ${ob}`}`, `-Effective user is ${this.quem}`);
    }
    entra(u, papel = "") { this.quem = u.toUpperCase(); this.papel = papel.toUpperCase(); if (!this.temRole(this.papel) && this.quem !== "SYSDBA") this.papel = ""; return this; }
    dcl(s) { // usuários, roles, GRANT e REVOKE; undefined se não for um deles
      let m; const adm = o => { if (this.quem !== "SYSDBA") falha("Só o administrador (SYSDBA) pode fazer isso.", "unsuccessful metadata update", `-${o} failed`, `-no permission for ${o} access`); }, nm = x => x.trim().toUpperCase();
      const token = x => falha("Confira o comando perto daqui.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + x);
      if ((m = /^CONNECT (?:'[^']*'|"[^"]*"|\S+) USER '?(\w+)'? PASSWORD '([^']*)'(?: ROLE '?(\w+)'?)?$/i.exec(s))) { const u = nm(m[1]); if (this.us[u] !== m[2]) falha("Usuário ou senha errados. O Firebird não diz qual dos dois.", "Your user name and password are not defined. Ask your database administrator to set up a Firebird login."); this.entra(u, m[3] || ""); return [[`Database: BIBLIO, User: ${this.quem}${this.papel ? ", Role: " + this.papel : ""}`, "ok"]]; }
      if ((m = /^(CREATE|ALTER|CREATE OR ALTER) USER (\w+)(?: SET)? PASSWORD (.+)$/i.exec(s))) { const u = nm(m[2]), se = /^'([^']+)'/.exec(m[3]) || falha("A senha vai entre aspas simples.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + m[3]); if (!(this.quem === u && /^ALTER$/i.test(m[1]))) adm("CREATE USER"); if (this.us[u] && /^CREATE$/i.test(m[1])) falha("Esse usuário já existe. Para trocar a senha, use ALTER USER.", "add record error", "-violation of PRIMARY or UNIQUE KEY constraint", `-Problematic key value is ("USER" = '${u}')`); if (!this.us[u] && /^ALTER$/i.test(m[1])) falha("Esse usuário não existe.", "record not found for user: " + u); const novo = !this.us[u]; this.us[u] = se[1]; return [[novo ? `-- usuário ${u} criado` : `-- senha de ${u} trocada`, "dim"]]; }
      if (/^CREATE USER \w+$/i.test(s)) falha("Faltou a senha: CREATE USER nome PASSWORD 'senha'.", "Dynamic SQL Error", "-SQL error code = -104", "-Unexpected end of command");
      if ((m = /^DROP (USER|ROLE) (\w+)$/i.exec(s))) { const u = nm(m[2]), ca = /^U/i.test(m[1]) ? this.us : this.ro; adm("DROP " + nm(m[1])); if (!ca[u]) falha("Não existe nada com esse nome.", `record not found for ${m[1].toLowerCase()}: ${u}`); delete ca[u]; if (ca === this.ro) this.gr = this.gr.filter(g => g.r !== u && g.para !== "ROLE " + u); return [["-- apagado: " + u, "dim"]]; }
      if ((m = /^CREATE ROLE (\w+)$/i.exec(s))) { const r = nm(m[1]); adm("CREATE ROLE"); if (this.ro[r] || this.us[r]) falha("Já existe uma role ou um usuário com esse nome.", "unsuccessful metadata update", `-CREATE ROLE ${r} failed`, `-SQL role ${r} already exists`); this.ro[r] = true; return [[`-- role ${r} criada (o chaveiro ainda está vazio)`, "dim"]]; }
      if ((m = /^SET ROLE (\w+)$/i.exec(s))) { const r = nm(m[1]); if (r !== "NONE" && !this.temRole(r)) falha(`${this.quem} não recebeu essa role.`, `Role ${r} is invalid or unavailable`); this.papel = r === "NONE" ? "" : r; return [[`-- role em uso: ${r}`, "dim"]]; }
      if (/^SHOW USERS$/i.test(s)) return Object.keys(this.us).map(x => ["       " + x, ""]);
      if (/^SHOW ROLES$/i.test(s)) { const r = Object.keys(this.ro); return r.length ? r.map(x => ["       " + x, ""]) : [["There are no roles in this database", ""]]; }
      if (/^SHOW GRANTS?$/i.test(s)) return this.gr.length ? this.gr.map(g => [this.txGrant(g), ""]) : [["There is no privilege granted in this database", ""]];
      if (!(m = /^(GRANT|REVOKE)\b ?(.*)$/i.exec(s))) return;
      const dar = /^G/i.test(m[1]); let r = m[2], op = false; if (dar && / WITH (GRANT|ADMIN) OPTION$/i.test(r)) { op = true; r = r.replace(/ WITH (GRANT|ADMIN) OPTION$/i, ""); } if (!dar) r = r.replace(/^(GRANT|ADMIN) OPTION FOR /i, "");
      const lig = dar ? "TO" : "FROM", k = r.toUpperCase().lastIndexOf(` ${lig} `); if (k < 0) falha(dar ? "O GRANT dá PARA alguém: GRANT … TO nome." : "O REVOKE tira DE alguém: REVOKE … FROM nome.", "Dynamic SQL Error", "-SQL error code = -104", ...(/ (TO|FROM) /i.test(r) ? ["-Token unknown", "-" + (dar ? "FROM" : "TO")] : ["-Unexpected end of command"]));
      const quem = r.slice(k + lig.length + 2).split(",").map(x => { const y = /^(?:(USER|ROLE|PROCEDURE|FUNCTION|TRIGGER|VIEW) )?(\w+)$/i.exec(x.trim()) || token(x.trim() || lig), n = nm(y[2]); if (n === "PUBLIC") return n; const tp = y[1] ? nm(y[1]) : this.ro[n] ? "ROLE" : "USER"; if (tp === "ROLE" && !this.ro[n]) falha("Crie a role antes: CREATE ROLE " + n + ".", "unsuccessful metadata update", `-SQL role ${n} does not exist`); return tp + " " + n; });
      const oque = r.slice(0, k).trim(), av = quem.filter(q => q.startsWith("USER ") && !this.us[q.slice(5)]).map(q => [`⚠ O usuário ${q.slice(5)} ainda não foi criado (CREATE USER).`, "y"]), igual = (a, b) => a.para === b.para && a.r === b.r && a.pv === b.pv && a.ob === b.ob;
      const nq = quem.map(q => q.split(" ").at(-1)).join(", ");
      if (!/ ON /i.test(" " + oque + " ")) { // GRANT role TO pessoa
        const padrao = /^DEFAULT /i.test(oque), rs = oque.replace(/^DEFAULT /i, "").split(",").map(nm); rs.forEach(x => { if (/^(SELECT|INSERT|UPDATE|DELETE|ALL|EXECUTE)\b/.test(x)) falha("Faltou dizer em qual tabela: ON nome.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + lig); if (!/^\w+$/.test(x)) token(x); if (!this.ro[x]) falha("Essa role não existe. Crie com CREATE ROLE.", "unsuccessful metadata update", `-${dar ? "GRANT" : "REVOKE"} failed`, `-SQL role ${x} does not exist`); }); adm("GRANT");
        for (const q of quem) for (const x of rs) { const g = { r: x, para: q, padrao, op }; this.gr = this.gr.filter(y => !igual(y, g)); if (dar) this.gr.push(g); } return [[`-- ${rs.join(", ")} ${dar ? "→" : "tirada de"} ${nq}`, "dim"], ...av]; }
      const y = /^(.+?) ON (?:(TABLE|VIEW|PROCEDURE|FUNCTION) )?(\w+)$/i.exec(oque) || token(oque.split(/ ON /i)[1] || "ON"), ob = nm(y[3]), tp = y[2] ? nm(y[2]) : "TABLE", rot = tp === "PROCEDURE" || tp === "FUNCTION";
      if (rot ? !this[tp === "PROCEDURE" ? "pr" : "fn"][ob] : !this.t[ob] && !this.v[ob]) falha(!rot && (this.pr[ob] || this.fn[ob]) ? `${ob} é uma rotina: GRANT EXECUTE ON ${this.pr[ob] ? "PROCEDURE" : "FUNCTION"} ${ob} …` : "Não existe nada com esse nome no banco.", "unsuccessful metadata update", `-${dar ? "GRANT" : "REVOKE"} failed`, `-${rot ? tp[0] + tp.slice(1).toLowerCase() : "table/view"} ${ob} does not exist`);
      const pvs = parte(y[1]).flatMap(x => { const z = /^(SELECT|INSERT|UPDATE|DELETE|REFERENCES|EXECUTE|ALL(?: PRIVILEGES)?) ?(?:\(([^)]*)\))?$/i.exec(x) || token(x), pv = nm(z[1]); if ((pv === "EXECUTE") !== rot) falha(rot ? "Em procedure e function o privilégio é EXECUTE." : "EXECUTE é para PROCEDURE e FUNCTION. Escreva ON PROCEDURE nome.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + (rot ? tp : ob)); let cols = null; if (z[2]) { if (pv !== "UPDATE" && pv !== "REFERENCES") falha("Lista de colunas só vale para UPDATE e REFERENCES. Para esconder colunas do SELECT, use uma view.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-("); cols = z[2].split(",").map(nm); const T = this.t[ob]; if (T) cols.forEach(c => this.col(T, c)); } return (/^ALL/.test(pv) ? ["SELECT", "INSERT", "UPDATE", "DELETE", "REFERENCES"] : [pv]).map(p => ({ pv: p, cols })); });
      if (this.quem !== "SYSDBA") for (const { pv } of pvs) if (!this.gr.some(g => g.op && g.pv === pv && g.ob === ob && this.meus().includes(g.para))) falha(`${this.quem} não recebeu esse privilégio WITH GRANT OPTION, então não pode repassar.`, "unsuccessful metadata update", `-${dar ? "GRANT" : "REVOKE"} failed`, `-no ${pv} privilege with grant option on table/view ${ob}`);
      let n = 0; for (const q of quem) for (const { pv, cols } of pvs) { const g = { pv, ob, tipo: rot ? tp : "", cols, para: q, op, de: this.quem }, v = this.gr.find(x => igual(x, g)); if (v) n++;
        if (dar) { if (v) { v.cols = v.cols && cols ? [...new Set([...v.cols, ...cols])] : null; v.op ||= op; } else this.gr.push(g); } else if (v && cols && v.cols) { v.cols = v.cols.filter(c => !cols.includes(c)); if (!v.cols.length) this.gr.splice(this.gr.indexOf(v), 1); } else if (v) this.gr.splice(this.gr.indexOf(v), 1); }
      if (!dar && !n) return [["⚠ Ninguém tinha esse privilégio assim. Será que ele veio por uma role?", "y"], ...av];
      return [[`-- ${dar ? "privilégio dado a" : "privilégio tirado de"} ${nq}`, "dim"], ...av];
    }
    txGrant(g) { const p = g.para.replace(/^USER /, ""); return g.r ? `GRANT ${g.padrao ? "DEFAULT " : ""}${g.r} TO ${p}` : `GRANT ${g.pv}${g.cols ? ` (${g.cols.join(", ")})` : ""} ON ${g.tipo ? g.tipo + " " : ""}${g.ob} TO ${p}${g.op ? " WITH GRANT OPTION" : ""}`; }
    temTr(tn) { return Object.values(this.tr).some(r => r.tab === tn && r.ativo); }
    rotina(s) { // CREATE PROCEDURE, FUNCTION, TRIGGER e EXECUTE BLOCK
      const L = new Leitor(this, { c: [], l: [] }, fichasSQL(s), "WHERE"), f = L.f, nome = () => { const x = f[L.i]; if (x?.k !== "w") L.erro("Aqui vai um nome."); L.i++; return x.u; };
      const TIPO = /^(SMALLINT|INTEGER|INT|BIGINT|DOUBLE PRECISION|FLOAT|DATE|TIMESTAMP|BOOLEAN|(NUMERIC|DECIMAL)\(\d+(,\d+)?\)|(VARCHAR|CHAR)\(\d+\))$/;
      const tipo = () => { const y = []; for (let n = 0; f[L.i] && (n || !/^([,;)=]|AS|DEFAULT|DETERMINISTIC|NOT)$/.test(f[L.i].u)); L.i++) { n += f[L.i].v === "(" ? 1 : f[L.i].v === ")" ? -1 : 0; y.push(f[L.i].u); } const x = y.join(" ").replace(/ ?([(),]) ?/g, "$1"); if (!TIPO.test(x)) { if (f[L.i] || y.length) falha("Faltou um tipo válido: INTEGER, VARCHAR(40), NUMERIC(9,2)…", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + (y[0] || f[L.i].v)); L.erro(); } return x.replace(/^INT$/, "INTEGER"); };
      const lista = () => { const cs = []; if (L.come("(")) { if (L.come(")")) return cs; do { const n = nome(); cs.push({ n, t: tipo() }); } while (L.come(",")); L.quer(")"); } return cs; };
      const modo = L.come("CREATE", "ALTER", "RECREATE", "EXECUTE"), oa = L.come("OR") && L.come("ALTER"), que = L.come("PROCEDURE", "FUNCTION", "TRIGGER", "BLOCK"), r = { nome: que === "BLOCK" ? "BLOCK" : nome(), ent: [], sai: [], decl: [], cols: [], sql: s };
      const casa = { PROCEDURE: this.pr, FUNCTION: this.fn, TRIGGER: this.tr }[que], velha = casa?.[r.nome]; if (velha && modo === "CREATE" && !oa) falha("Já existe uma com esse nome. Use CREATE OR ALTER para trocar.", "unsuccessful metadata update", `-CREATE ${que} ${r.nome} failed`, `-${que[0] + que.slice(1).toLowerCase()} ${r.nome} already exists`);
      if (que === "TRIGGER") {
        L.come("FOR") || L.erro("Diga de qual tabela: CREATE TRIGGER nome FOR TABELA."); r.tab = nome(); const tb = this.tab(r.tab); r.ativo = L.come("ACTIVE", "INACTIVE") !== "INACTIVE"; r.quando = L.come("BEFORE", "AFTER") || L.erro("Diga quando: BEFORE ou AFTER."); r.ops = []; do r.ops.push(L.come("INSERT", "UPDATE", "DELETE") || L.erro("Diga o evento: INSERT, UPDATE ou DELETE.")); while (L.come("OR"));
        r.pos = 0; if (L.come("POSITION")) r.pos = +f[L.i++]?.v || 0; r.ord = velha?.ord ?? Object.keys(this.tr).length;
        const o = a => tb.c.map(c => ({ n: c.n, t: c.t, a, tn: a, k: a + "." + c.n, oculta: true })); if (r.ops.some(x => x !== "INSERT")) r.cols.push(...o("OLD")); if (r.ops.some(x => x !== "DELETE")) r.cols.push(...o("NEW")); ["INSERTING", "UPDATING", "DELETING"].forEach(n => r.cols.push({ n, t: "BOOLEAN" }));
      } else { r.ent = que === "BLOCK" ? [] : lista(); if (que === "FUNCTION") { r.fn = true; L.quer("RETURNS"); r.tipo = tipo(); L.come("DETERMINISTIC"); } else if (L.come("RETURNS")) r.sai = lista(); r.cols.push(...r.ent, ...r.sai); }
      L.come("AS") || L.erro("Antes do corpo vem a palavra AS.");
      const junta = (fins, dica) => { const y = []; for (let n = 0; ; L.i++) { const x = f[L.i]; if (!x) L.erro(dica); if (!n && fins.includes(x.u)) { L.i++; return y; } if (x.u === "CASE") n++; else if (x.u === "END" && n) n--; else if (/^(BEGIN|END|DO|WHILE|SUSPEND)$/.test(x.u) || x.v === ";" || (x.u === "THEN" && !n)) L.erro(dica); y.push(x); } };
      const PV = "Faltou o ponto e vírgula no fim do comando anterior.";
      while (L.come("DECLARE")) { L.come("VARIABLE"); const c = { n: nome(), t: tipo() }; let ini = null; if (L.come("NOT")) L.quer("NULL"); if (L.come("=", "DEFAULT")) { ini = junta([";"], PV); } else L.come(";") || L.erro(PV); r.cols.push(c); r.decl.push({ c, ini }); }
      const guarda = this.esc; this.esc = this.escopo(r); if (casa) casa[r.nome] = r;
      const vars = (y, n) => { const L2 = parte(y.map(x => x.v).join(" ")).map(x => x.replace(/[: ]/g, "").toUpperCase()); L2.forEach(v => { const c = r.cols.find(c => (c.k || c.n) === v); if (!c) falha("Essa variável não foi declarada nesta rotina.", "Dynamic SQL Error", "-SQL error code = -206", "-Column unknown", "-" + v); }); if (n !== undefined && L2.length !== n) falha(`São ${n} coluna(s) e ${L2.length} variável(is) no INTO.`, "Dynamic SQL Error", "-SQL error code = -313", "-count of column list and variable list do not match"); return L2; };
      const corta0 = (y, u) => { let n = 0; const k = y.findIndex(x => (x.v === "(" ? n++ : x.v === ")" && n--, x.u === u && !n)); return k < 0 ? [y, null] : [y.slice(0, k), y.slice(k + 1)]; };
      const cond = fim => { if (!L.ve("(")) L.erro("A condição vai entre parênteses."); const q = junta([fim], `Faltou o ${fim} depois da condição.`); this.le(q, true); return q; }, expr = () => { const e = junta([";"], PV); if (!e.length) L.erro(); this.le(e); return e; };
      const cmd = () => {
        const x = f[L.i]; if (!x) L.erro("Faltou o END.");
        if (L.come("BEGIN")) { const n = { t: "BLOCO", cs: [], ws: [] }; while (!L.ve("END", "WHEN")) n.cs.push(cmd()); while (L.come("WHEN")) { const w = L.come("ANY") ? { any: true } : (L.quer("EXCEPTION"), { exc: nome() }); L.quer("DO"); w.c = cmd(); n.ws.push(w); } L.quer("END"); return n; }
        if (L.come("IF")) { const n = { t: "IF", q: cond("THEN"), a: cmd() }; if (L.come("ELSE")) n.b = cmd(); return n; }
        if (L.come("WHILE")) { const q = cond("DO"); return { t: "WHILE", q, c: cmd() }; }
        if (L.come("FOR")) { const [q, em] = corta0(junta(["DO"], "Faltou o DO do FOR SELECT."), "INTO"); if (!em) falha("O FOR SELECT precisa do INTO: para quais variáveis vai a linha?", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-DO"); const n = this.bloco(q, { ...this.cx, seco: true }).cab.length, v = vars(em, n); return { t: "FOR", q, em: v, c: cmd() }; }
        if (L.ve("SELECT", "WITH")) { const [q, em] = corta0(junta([";"], PV), "INTO"); if (!em) falha("Dentro da rotina, o SELECT precisa do INTO para guardar o resultado.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-;"); return { t: "SELECT", q, em: vars(em, this.bloco(q, { ...this.cx, seco: true }).cab.length) }; }
        for (const u of ["SUSPEND", "EXIT", "LEAVE"]) if (L.ve(u)) { L.i++; L.come(";") || L.erro(PV); if (u === "SUSPEND" && !r.sai.length) falha("O SUSPEND entrega o que está no RETURNS, e esta rotina não tem.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-SUSPEND"); return { t: u }; }
        if (L.come("RETURN")) { if (!r.fn) falha("RETURN com valor só existe em FUNCTION.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-RETURN"); return { t: "RETURN", e: expr() }; }
        if (L.come("POST_EVENT")) return { t: "EVENTO", e: expr() };
        if (L.come("EXCEPTION")) { if (L.come(";")) return { t: "EXCEPTION" }; const n = nome(); if (!(n in this.ex)) falha("Crie antes: CREATE EXCEPTION " + n + " 'mensagem'.", "Dynamic SQL Error", "-SQL error code = -204", "-Exception unknown", "-" + n); return L.come(";") ? { t: "EXCEPTION", n } : { t: "EXCEPTION", n, e: expr() }; }
        if (L.come("EXECUTE")) { L.quer("PROCEDURE"); const n = nome(); if (!this.pr[n]) falha("Essa procedure não existe.", "Dynamic SQL Error", "-SQL error code = -204", "-Procedure unknown", "-" + n); const [a, em] = corta0(junta([";"], PV), "RETURNING_VALUES"), a2 = a[0]?.v === "(" ? a.slice(1, -1) : a, as = [[]]; let k = 0; a2.forEach(x => { if (x.v === "(") k++; if (x.v === ")") k--; x.v === "," && !k ? as.push([]) : as.at(-1).push(x); }); return { t: "CHAMA", n, as: a2.length ? as : [], em: em ? vars(em) : [] }; }
        if (L.ve("INSERT", "UPDATE", "DELETE")) { let y = junta([";"], PV), ret = [], em = []; const [a, b] = corta0(y, "RETURNING"); if (b) { const [c, d] = corta0(b, "INTO"); y = a; ret = parte(c.map(x => x.v).join(" ")).map(x => x.toUpperCase()); if (d) em = vars(d, ret.length); } const tb = y.find((x, i) => i && !/^(INTO|FROM)$/.test(x.u)); this.alvo(tb?.v || ""); return { t: "DML", s: y.map(x => x.v).join(" ").replace(/ \. /g, ".").replace(/: /g, ":"), ret, em, tb: tb.u }; }
        L.come(":"); if (x.k !== "w" && x.v !== ":") L.erro(); let v = nome(); if (L.come(".")) v += "." + nome(); if (!L.ve("=")) { L.i -= v.includes(".") ? 3 : 1; L.erro("Não reconheci esse comando do PSQL."); } L.i++;
        if (/^OLD\./.test(v) || (/^NEW\./.test(v) && r.quando === "AFTER")) falha(v[0] === "O" ? "O OLD é só para ler. Para mudar o que será gravado, use o NEW." : "No AFTER a linha já foi gravada. Mude o NEW num trigger BEFORE.", "Dynamic SQL Error", "-SQL error code = -151", "-attempted update of read-only column " + v);
        vars([{ v }]); return { t: "=", v, e: expr() };
      };
      try { if (!L.ve("BEGIN")) L.erro("O corpo começa com BEGIN."); r.decl.forEach(d => d.ini && this.le(d.ini)); r.corpo = cmd(); L.acabou(); } catch (e) { if (casa) { if (velha) casa[r.nome] = velha; else delete casa[r.nome]; } throw e; } finally { this.esc = guarda; }
      if (que === "BLOCK") return this.mostra(r, this.chama(r, [], {}, false), true);
      return [[`-- ${{ PROCEDURE: "procedure", FUNCTION: "function", TRIGGER: "trigger" }[que]} ${r.nome} ${velha ? "atualizada" : que === "TRIGGER" ? "criado" : "criada"}${que === "TRIGGER" ? `: vigia ${r.tab}, ${r.quando} ${r.ops.join(" OR ")}` : ""}`, "dim"]];
    }
    mostra(r, R, todas) { if (!r.sai.length) return [["-- executado", "dim"]]; const ls = todas ? R.linhas : [R.l]; this.ult = { cab: r.sai.map(c => c.n), lin: ls.map(l => r.sai.map(c => l[c.n])), ids: ls.map((_, i) => i) }; return ls.length ? this.grade(this.ult.cab, this.ult.lin, r.sai.map(casas)) : [["-- nenhuma linha", "dim"]]; }
    psql(s) { // comandos sobre rotinas; devolve undefined se não for um deles
      let m;
      if (/^(CREATE|ALTER|RECREATE|CREATE OR ALTER) (PROCEDURE|FUNCTION|TRIGGER) /i.test(s) && !/^ALTER TRIGGER \w+ (IN)?ACTIVE$/i.test(s) || /^EXECUTE BLOCK\b/i.test(s)) return this.rotina(s);
      if ((m = /^ALTER TRIGGER (\w+) (IN)?ACTIVE$/i.exec(s))) { const r = this.tr[m[1].toUpperCase()] || falha("Esse trigger não existe.", "unsuccessful metadata update", `-Trigger ${m[1].toUpperCase()} not found`); r.ativo = !m[2]; return [[`-- trigger ${r.nome} ${m[2] ? "desligado" : "ligado"}`, "dim"]]; }
      if ((m = /^(CREATE|CREATE OR ALTER|RECREATE|ALTER) EXCEPTION (\w+) '((?:[^']|'')*)'$/i.exec(s))) { const n = m[2].toUpperCase(); if (n in this.ex && /^CREATE$/i.test(m[1])) falha("Essa exceção já existe.", "unsuccessful metadata update", `-CREATE EXCEPTION ${n} failed`, `-Exception ${n} already exists`); this.ex[n] = m[3].replace(/''/g, "'"); return [[`-- exceção ${n} criada`, "dim"]]; }
      if ((m = /^DROP (PROCEDURE|FUNCTION|TRIGGER|EXCEPTION) (\w+)$/i.exec(s))) { const o = { P: this.pr, F: this.fn, T: this.tr, E: this.ex }[m[1][0].toUpperCase()], n = m[2].toUpperCase(); if (!(n in o)) falha("Não existe nada com esse nome.", "unsuccessful metadata update", `-DROP ${m[1].toUpperCase()} ${n} failed`, `-${n} not found`); delete o[n]; return [["-- apagado: " + n, "dim"]]; }
      if ((m = /^SHOW (PROCEDURE|FUNCTION|TRIGGER|EXCEPTION)S?$/i.exec(s))) { const n = Object.keys({ P: this.pr, F: this.fn, T: this.tr, E: this.ex }[m[1][0].toUpperCase()]); return n.length ? n.map(x => ["       " + x, ""]) : [["-- nenhum", "dim"]]; }
      if ((m = /^EXECUTE PROCEDURE (\w+) ?(.*)$/i.exec(s))) { const n = m[1].toUpperCase(), r = this.pr[n] || falha("Essa procedure não existe. Já fez o CREATE PROCEDURE?", "Dynamic SQL Error", "-SQL error code = -204", "-Procedure unknown", "-" + n); this.exige("EXECUTE", n, "PROCEDURE"); let a = m[2].trim(); if (a[0] !== "(") a = "(" + a + ")"; const L = new Leitor(this, { c: [], l: [] }, fichasSQL(a), "WHERE"); L.i = 1; const as = L.args(); L.acabou(); this.confereArgs(r, as); return this.mostra(r, this.chama(r, as.map(x => x.f({})), {}, true)); }
    }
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
      if (c.t === "DATE") { if (this.datas) { const b = /^(\d{1,2})([/.])(\d{1,2})\2(\d{4})$/.exec(v); if (b) { const [d, q] = b[2] === "/" ? [b[3], b[1]] : [b[1], b[3]], i = `${b[4]}-${q.padStart(2, "0")}-${d.padStart(2, "0")}`; return dataOk(i) ? i : conv(); } } return dataOk(String(v)) ? v : conv(); }
      if (c.t === "BOOLEAN") { if (typeof v === "boolean") return v; if (/^(true|false)$/i.test(v)) return /^true$/i.test(v); conv(); }
      return v;
    }
    unico(tn, t, lin, menos) {
      t.c.filter(c => c.pk || c.un).forEach(c => { if (lin[c.n] !== null && t.l.some(l => l !== menos && l[c.n] === lin[c.n]))
        falha(`Já existe uma linha com ${c.n} = ${lin[c.n]}. A chave não repete.`, `violation of PRIMARY or UNIQUE KEY constraint "INTEG_2" on table "${tn}"`, `-Problematic key value is ("${c.n}" = ${typeof lin[c.n] === "string" ? `'${lin[c.n]}'` : lin[c.n]})`); });
    }
    alvo(n) { // tabela ou view atualizável
      n = n.toUpperCase(); const v = this.v[n]; if (!v) { const t = this.tab(n); return { n, t, vt: t, cond: () => true }; }
      const b = this.solto(() => this.bloco(v.f, { seco: true }).base); if (!b) falha("Essa view tem JOIN, GROUP BY, DISTINCT ou cálculo. Altere direto na tabela.", "Dynamic SQL Error", "-SQL error code = -150", `-Cannot update read-only view ${n}`);
      const t = this.t[b.tn]; return { n, t, tn: b.tn, vt: { c: b.m.map(([x, y]) => ({ ...t.c.find(c => c.n === y), n: x, k: y })) }, cond: l => b.cond(l) === true, check: v.check };
    }
    confere(a, l) { if (a.check && !a.cond(l)) falha("WITH CHECK OPTION: a view não mostraria essa linha, então ela não entra.", `Operation violates CHECK constraint CHECK_1 on view or table ${a.n}`); }
    tabela(r, a, onde) { // resultado vira tabela (derivada, CTE ou view)
      r.cab.forEach((c, i) => { if (!r.nm[i]) falha(`A coluna ${i + 1} é um cálculo: dê um nome com AS.`, "Dynamic SQL Error", "-SQL error code = -104", "-Invalid command", `-no column name specified for column number ${i + 1} in ${onde}`); if (r.cab.indexOf(c) !== i) falha(`Há duas colunas chamadas ${c}. Troque o nome de uma com AS.`, "Dynamic SQL Error", "-SQL error code = -104", "-Invalid command", `-column ${c} was specified multiple times for ${onde}`); });
      return { a, nomes: [a], c: r.cab.map((c, i) => ({ n: c, t: r.tp[i], a, tn: a })), l: r.lin.map(x => Object.fromEntries(r.cab.map((c, i) => [c, x[i]]))) };
    }
    onde(t, w) { if (!w) return () => true; const L = new Leitor(this, t, fichasSQL(w), "WHERE", this.cx), c = L.ou(); L.acabou(); return l => c(l) === true; }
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
        D.i++; const r = this.bloco(D.interna(), { cte: ctx.cte, seco: ctx.seco, fora: this.esc }), x = D.f[D.i]; let a = "(derivada)"; if (D.come("AS") || (x?.k === "w" && !NAO_APELIDO.test(x.u))) a = D.f[D.i++]?.u || D.erro(); return this.tabela(r, a, `derived table ${a}`); }
      const pr = nome && this.pr[nome.u]; if (pr) { this.exige("EXECUTE", nome.u, "PROCEDURE");
        D.i++; let as = []; if (D.come("(")) { const g = D.t; D.t = { c: [], l: [] }; as = D.args(); D.t = g; } this.confereArgs(pr, as); if (!pr.sai.length) falha("Essa procedure não tem RETURNS, então não dá para usar no FROM. Chame com EXECUTE PROCEDURE.", "Dynamic SQL Error", "-SQL error code = -84", `-procedure ${nome.u} does not return any values`);
        const x = D.f[D.i]; let a = nome.u; if (D.come("AS")) a = D.f[D.i++]?.u || D.erro(); else if (x?.k === "w" && !NAO_APELIDO.test(x.u)) { a = x.u; D.i++; }
        return { a, nomes: [a], c: pr.sai.map(c => ({ ...c, a, tn: nome.u })), l: ctx.seco ? [] : this.chama(pr, as.map(e => e.f({}))).linhas }; }
      if (!nome || nome.k !== "w") falha("Depois do FROM vem o nome da tabela.", "Dynamic SQL Error", "-SQL error code = -104", nome ? "-Token unknown" : "-Unexpected end of command");
      D.i++; const vw = !ctx.cte?.[nome.u] && this.v[nome.u], t = nome.u === "RDB$DATABASE" ? { c: [], l: [{}] } : ctx.cte?.[nome.u] || (vw ? (this.exige("SELECT", nome.u, "VIEW"), this.solto(() => this.tabela(this.bloco(vw.f, { seco: ctx.seco }), nome.u, "view " + nome.u))) : this.le1(nome.u)); let a = nome.u;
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
    insere(al, n, t, cs, vs, ret) {
      const tem = this.temTr(n), l = {}, pd = c => c.id ? (t.g = (t.g || 0) + 1) : c.df?.x ? new Leitor(this, { c: [] }, fichasSQL(c.df.x)).expr().f({}) : c.df;
      t.c.forEach(c => { const k = cs.indexOf(c); l[c.n] = this.encaixa(n, tem ? { ...c, nn: false } : c, k < 0 ? pd(c) : vs[k]); });
      if (tem) { this.dispara(n, "BEFORE", "INSERT", null, l); t.c.forEach(c => (l[c.n] = this.encaixa(n, c, l[c.n]))); }
      this.confere(al, l); this.unico(n, t, l); t.l.push(l); this.eco.push({ t: "grava", op: "INSERT", tab: n });
      if (tem) this.dispara(n, "AFTER", "INSERT", null, l); this.ultLinha = l;
      return [["-- 1 linha inserida", "dim"], ...(ret ? this.grade([this.col(t, ret).n], [[l[ret.toUpperCase()]]]) : [])];
    }
    exec(s) {
      s = s.replace(/--.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, " ").trim().replace(/[;^]\s*$/, "").replace(/\s+/g, " "); let m; this.ult = null;
      if (!s) return []; if (!this.fundo) this.eco = []; const dc = this.dcl(s); if (dc) return dc;
      if (this.quem !== "SYSDBA" && !this.livre && (m = /^(CREATE|ALTER|DROP|RECREATE)(?: OR ALTER)? (\w+)/i.exec(s))) falha(`${this.quem} não pode criar nem mudar a estrutura do banco.`, "unsuccessful metadata update", `-${m[1].toUpperCase()} ${m[2].toUpperCase()} failed`, `-No permission for ${m[1].toUpperCase()} ${m[2].toUpperCase()} operation`);
      const ps = this.psql(s); if (ps) return ps;
      if ((m = /^CREATE TABLE (\w+) ?\((.*)\)$/i.exec(s))) {
        const n = m[1].toUpperCase(); if (this.t[n] || this.v[n]) falha("Essa tabela já existe.", "unsuccessful metadata update", `-CREATE TABLE ${n} failed`, `-Table ${n} already exists`);
        const c = [], pks = [];
        parte(m[2]).forEach(d => { let x;
          if ((x = /^(?:CONSTRAINT \w+ )?PRIMARY KEY ?\((\w+)\)$/i.exec(d))) return pks.push(x[1].toUpperCase());
          x = /^(\w+) (SMALLINT|INTEGER|INT|BIGINT|DOUBLE PRECISION|FLOAT|DATE|TIMESTAMP|BOOLEAN|(?:NUMERIC|DECIMAL|VARCHAR|CHAR) ?\([\d, ]+\))(.*)$/i.exec(d) || falha("Cada coluna precisa de nome e tipo: NOME VARCHAR(80).", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + d);
          const r = x[3], id = /AS IDENTITY/i.test(r), df = id ? null : /DEFAULT ('[^']*'|\S+)/i.exec(r), pk = /PRIMARY KEY/i.test(r);
          c.push({ n: x[1].toUpperCase(), t: x[2].toUpperCase().replace(/^INT$/, "INTEGER"), pk, id, un: /UNIQUE/i.test(r), nn: pk || id || /NOT NULL/i.test(r), df: df ? (/^CURRENT_(DATE|TIMESTAMP|USER)$/i.test(df[1]) ? { x: df[1] } : this.val(df[1])) : null }); });
        pks.forEach(p => { const x = c.find(y => y.n === p); if (x) x.pk = x.nn = true; });
        this.t[n] = { c, l: [] }; this.salvo[n] = { c, l: [] }; return [[`-- tabela ${n} criada com ${c.length} coluna(s)`, "dim"]];
      }
      if ((m = /^INSERT INTO (\w+) ?(?:\(([^)]*)\))? ?VALUES ?\((.*?)\)(?: RETURNING (\w+))?$/i.exec(s))) {
        this.alvo(m[1]); this.exige("INSERT", m[1]); const al = this.alvo(m[1]), n = al.tn || al.n, t = al.t, cs = (m[2] ? m[2].split(",").map(x => this.col(al.vt, x.trim())) : al.vt.c).map(x => t.c.find(c => c.n === chave(x))), val = x => { if (!this.esc && !/^(CURRENT_(DATE|TIMESTAMP|USER|ROLE)|USER)$/i.test(x) && !/[(+*|]/.test(x.replace(/'[^']*'/g, ""))) return this.val(x); const L = new Leitor(this, { c: [], l: [] }, fichasSQL(x), "WHERE", this.cx), e = L.expr(); L.acabou(); return e.f({}); }, vs = parte(m[3]).map(val);
        if (cs.length !== vs.length) falha(`São ${cs.length} coluna(s) e você mandou ${vs.length} valor(es).`, "Dynamic SQL Error", "-SQL error code = -804", "-Count of read-write columns does not equal count of values");
        return this.insere(al, n, t, cs, vs, m[4]);
      }
      if ((m = /^INSERT INTO (\w+) ?(?:\(([^)]*)\))? ?((?:SELECT|WITH)\b.+)$/i.exec(s))) {
        this.alvo(m[1]); this.exige("INSERT", m[1]); const al = this.alvo(m[1]), n = al.tn || al.n, t = al.t, cs = (m[2] ? m[2].split(",").map(x => this.col(al.vt, x.trim())) : al.vt.c).map(x => t.c.find(c => c.n === chave(x))), r = this.bloco(fichasSQL(m[3]), this.cx);
        if (cs.length !== r.cab.length) falha(`São ${cs.length} coluna(s) e o SELECT trouxe ${r.cab.length}.`, "Dynamic SQL Error", "-SQL error code = -804", "-Count of read-write columns does not equal count of values");
        r.lin.forEach(v => this.insere(al, n, t, cs, v)); return [[`-- ${r.lin.length} linha(s) inserida(s)`, "dim"]];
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
        const av = this.alvo(m[1]), n = av.tn || av.n, t = av.t, sets = parte(m[2]).map(x => { const y = /^(\w+) ?= ?(.+)$/.exec(x) || falha("Use COLUNA = valor.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + x), c = this.col(av.vt, y[1]); const L = new Leitor(this, av.vt, fichasSQL(y[2]), "WHERE", this.cx), e = L.expr(); L.acabou(); return [c, e]; }); this.exige("UPDATE", m[1], "", sets.map(([c]) => c.n));
        const onde = this.onde(av.vt, m[3]), al = t.l.filter(l => av.cond(l) && onde(l)), antes = this.foto(), tem = this.temTr(n); this.ultLinha = null;
        try { al.forEach(l => { const velha = { ...l }, nova = { ...l }, vs = sets.map(([c, e]) => this.encaixa(n, tem ? { ...c, nn: false } : c, e.f(l))); sets.forEach(([c], k) => (nova[chave(c)] = vs[k])); if (tem) { this.dispara(n, "BEFORE", "UPDATE", velha, nova); t.c.forEach(c => (nova[c.n] = this.encaixa(n, c, nova[c.n]))); }
          Object.assign(l, nova); this.confere(av, l); this.unico(n, t, l, l); this.eco.push({ t: "grava", op: "UPDATE", tab: n }); if (tem) this.dispara(n, "AFTER", "UPDATE", velha, { ...l }); this.ultLinha = l; }); } catch (e) { if (e instanceof ErroSQL) this.volta(antes); throw e; }
        return [[`-- ${al.length} linha(s) alterada(s)`, "dim"], ...(m[3] ? [] : [["⚠ Sem WHERE, o UPDATE pegou todas as linhas!", "y"]])];
      }
      if ((m = /^DELETE FROM (\w+)(?: WHERE (.+))?$/i.exec(s))) {
        const av = this.alvo(m[1]); this.exige("DELETE", m[1]); const t = av.t, f = this.onde(av.vt, m[2]), n = av.tn || av.n, sai = t.l.filter(l => av.cond(l) && f(l)), tem = this.temTr(n);
        for (const l of sai) { if (tem) this.dispara(n, "BEFORE", "DELETE", l, null); t.l = t.l.filter(x => x !== l); this.eco.push({ t: "grava", op: "DELETE", tab: n }); if (tem) this.dispara(n, "AFTER", "DELETE", l, null); }
        return [[`-- ${sai.length} linha(s) apagada(s)`, "dim"], ...(m[2] ? [] : [["⚠ Sem WHERE, o DELETE apagou tudo!", "y"]])];
      }
      if ((m = /^DROP TABLE (\w+)$/i.exec(s))) { this.tab(m[1]); delete this.t[m[1].toUpperCase()]; delete this.salvo[m[1].toUpperCase()]; return [["-- tabela apagada", "dim"]]; }
      if (/^SHOW TABLES$/i.test(s)) { const n = Object.keys(this.t); return n.length ? n.map(x => ["       " + x, ""]) : [["There are no tables in this database", ""]]; }
      if (/^ROLLBACK$/i.test(s)) { this.ev = []; this.sp = []; const g = this.t; this.t = this.copia(this.salvo); for (const n in this.t) this.t[n].g = g[n]?.g; return [["-- desfeito: voltou ao último COMMIT", "dim"]]; }
      if (/^COMMIT$/i.test(s)) { this.sp = []; this.salvo = this.copia(this.t); const q = {}; this.ev.forEach(n => (q[n] = (q[n] || 0) + 1)); this.ev = []; this.avisos = q; return [["-- confirmado", "dim"], ...Object.entries(q).map(([n, k]) => [`🔔 evento ${n} entregue (${k}×)`, "ok"])]; }
      falha("Aqui funcionam: CREATE TABLE, INSERT, SELECT, UPDATE, DELETE, COMMIT, ROLLBACK, DROP TABLE e SHOW TABLES.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + s.split(" ")[0]);
    }
    grade(cab, lin, es = []) {
      const tx = (v, i) => v !== null && typeof v === "number" && es[i] ? v.toFixed(es[i]) : v === null ? "<null>" : v === true ? "<true>" : v === false ? "<false>" : String(v), num = cab.map((_, i) => lin.every(l => l[i] === null || typeof l[i] === "number"));
      const w = cab.map((c, i) => Math.min(36, Math.max(c.length, 6, ...lin.map(l => tx(l[i], i).length)))), pad = (s, i) => num[i] ? s.padStart(w[i]) : s.padEnd(w[i]);
      return [[cab.map(pad).join(" "), ""], [w.map(n => "=".repeat(n)).join(" "), ""], ...lin.map(l => [l.map((v, i) => pad(tx(v, i), i)).join(" "), ""])];
    }
    roda(s) { const psql = [this.tr, this.pr, this.fn].some(o => Object.keys(o).length) || /^\s*EXECUTE\b/i.test(s), f = psql && this.foto(); try { return this.exec(s); } catch (e) { if (!(e instanceof ErroSQL)) throw e; if (psql) this.volta(f); return [["Statement failed", "er"], ...e.linhas.map(l => [l, "er"]), ["👉 " + e.dica, "y"]]; } }
  }
  // separa como o isql: corta em cada terminador e obedece ao SET TERM; o resto sem terminador vem com fim = false
  const comandos = tx => { const o = []; let a = "", fim = ";"; for (const [x] of String(tx).matchAll(/'(?:[^']|'')*'|--.*|\/\*[\s\S]*?\*\/|[\s\S]/g)) { if (x !== fim) { a += x; continue; } const m = /^\s*SET\s+TERM\s+(\S+)\s*$/i.exec(a); if (m) fim = m[1]; else if (a.trim()) o.push({ sql: a.trim(), fim: true }); a = ""; } if (a.replace(/--.*/g, "").trim()) o.push({ sql: a.trim(), fim: false }); return o; };
  window.V = { comandos, ritmo: 1, cena: (id, f) => (cenas[id] = f), passos: (id, f) => (passos[id] = f), toca, voa, sql, esc, Banco };
})();
