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
  const CHAVES = /^(CREATE|DATABASE|TABLE|INSERT|INTO|VALUES|SELECT|FROM|WHERE|UPDATE|SET|DELETE|DROP|ALTER|ADD|COMMIT|ROLLBACK|CONNECT|USER|PASSWORD|DEFAULT|CHARACTER|PRIMARY|FOREIGN|KEY|REFERENCES|NOT|NULL|AND|OR|LIKE|IS|IN|BETWEEN|ORDER|GROUP|BY|HAVING|ASC|DESC|CHECK|CONSTRAINT|UNIQUE|SHOW|TABLES|TRUE|FALSE|JOIN|ON|AS|COUNT|DISTINCT|FIRST|SKIP|CONTAINING|STARTING|WITH|RETURNING|OFFSET|FETCH|NEXT|ROWS|ONLY|CAST|IDENTITY|GRANT|REVOKE|TO)$/i;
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
  const FUNCOES = { UPPER: x => x === null ? null : String(x).toUpperCase(), LOWER: x => x === null ? null : String(x).toLowerCase(), CHAR_LENGTH: x => x === null ? null : String(x).length, COALESCE: (...a) => a.find(x => x !== null) ?? null };
  class Leitor {
    constructor(db, t, f) { this.db = db; this.t = t; this.f = f; this.i = 0; }
    ve(...us) { const x = this.f[this.i]; return !!x && (x.k === "w" || x.k === "o") && us.includes(x.u); }
    come(...us) { return this.ve(...us) ? this.f[this.i++].u : ""; }
    erro(dica) { const x = this.f[this.i]; falha(dica || "Confira o comando perto daqui.", "Dynamic SQL Error", "-SQL error code = -104", ...(x ? ["-Token unknown", "-" + x.v] : ["-Unexpected end of command"])); }
    quer(u) { this.come(u) || this.erro(); }
    acabou() { if (this.i < this.f.length) this.erro(); }
    conta(op, a, b) {
      const e = op === "*" || op === "/" ? a.e + b.e : Math.max(a.e, b.e), n = { "+": "ADD", "-": "SUBTRACT", "*": "MULTIPLY", "/": "DIVIDE", "||": "CONCATENATION" }[op];
      if (op === "||") return { n, e: 0, f: l => { const x = a.f(l), y = b.f(l); return x === null || y === null ? null : emTexto(x, a.e) + emTexto(y, b.e); } };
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
      if (this.come("-")) { const a = this.fator(); return { ...a, f: l => { const v = a.f(l); return v === null ? null : -v; } }; }
      if (this.come("(")) { const a = this.expr(); this.quer(")"); return a; }
      if (x.k === "s") return k(x.v.slice(1, -1).replace(/''/g, "'"));
      if (x.k === "n") return k(+x.v, (x.v.split(".")[1] || "").length);
      if (x.k === "q") { const c = this.t.c.find(c => c.n === x.v.slice(1, -1)); if (!c) falha("Aspas duplas são para nomes de colunas. Texto vai entre 'aspas simples'.", "Dynamic SQL Error", "-SQL error code = -206", "-Column unknown", "-" + x.v); this.i++; return { n: c.n, e: casas(c), c, f: l => l[c.n] }; }
      if (x.k !== "w") this.erro();
      if (x.u === "NULL") return k(null); if (x.u === "TRUE") return k(true); if (x.u === "FALSE") return k(false); if (x.u === "CURRENT_DATE") return k(hojeISO());
      const prox = this.f[this.i + 1];
      if (x.u === "DATE" && prox?.k === "s") { this.i++; return this.fator(); }
      if (prox?.v === "(") {
        this.i += 2;
        if (x.u === "CAST") { const a = this.expr(); this.quer("AS"); let tp = ""; for (let n = 0; this.f[this.i] && (n || !this.ve(")")); this.i++) { const y = this.f[this.i].u; n += y === "(" ? 1 : y === ")" ? -1 : 0; tp += y; } this.quer(")"); const c = { n: "CAST", t: tp }; return { n: "CAST", e: casas(c), f: l => this.db.encaixa("", c, a.f(l)) }; }
        const fn = FUNCOES[x.u]; if (!fn) falha("Essa função não funciona aqui no simulador.", "Dynamic SQL Error", "-SQL error code = -804", "-Function unknown", "-" + x.u);
        const as = [this.expr()]; while (this.come(",")) as.push(this.expr()); this.quer(")"); return { n: x.u, e: x.u === "COALESCE" ? Math.max(...as.map(a => a.e)) : 0, f: l => fn(...as.map(a => a.f(l))) };
      }
      const c = this.t.c.find(c => c.n === x.u) || falha("Essa coluna não existe na tabela. Se for um texto, faltaram as 'aspas simples'.", "Dynamic SQL Error", "-SQL error code = -206", "-Column unknown", "-" + x.u);
      this.i++; return { n: c.n, e: casas(c), c, f: l => l[c.n] };
    }
    compara(a, b) { return l => { let x = a.f(l), y = b.f(l); if (x === null || y === null) return null;
      for (const [c, v] of [[a.c, y], [b.c, x]]) if (c?.t === "DATE" && !dataOk(String(v))) falha("Data se escreve 'AAAA-MM-DD'.", `conversion error from string "${v}"`);
      if (typeof x !== typeof y && (typeof x === "number" || typeof y === "number")) { for (const v of [x, y]) if (typeof v === "boolean" || v === "" || isNaN(Number(v))) falha("Você comparou número com texto.", `conversion error from string "${v}"`); x = +x; y = +y; }
      else if (typeof x !== typeof y) { x = String(x).toUpperCase(); y = String(y).toUpperCase(); }
      return x < y ? -1 : x > y ? 1 : 0; }; }
    ou() { let a = this.e(); while (this.come("OR")) { const x = a, y = this.e(); a = l => { const p = x(l), q = y(l); return p || q ? true : p === null || q === null ? null : false; }; } return a; }
    e() { let a = this.nao(); while (this.come("AND")) { const x = a, y = this.nao(); a = l => { const p = x(l), q = y(l); return p === false || q === false ? false : p === null || q === null ? null : true; }; } return a; }
    nao() { if (!this.come("NOT")) return this.teste(); const a = this.nao(); return l => { const v = a(l); return v === null ? null : !v; }; }
    grupo() { if (!this.ve("(")) return false; for (let j = this.i, n = 0; j < this.f.length; j++) { const u = this.f[j].u; if (u === "(") n++; else if (u === ")") { if (!--n) return false; } else if (this.f[j].k !== "s" && /^(<>|!=|>=|<=|=|<|>|LIKE|IS|IN|BETWEEN|CONTAINING|STARTING)$/.test(u)) return true; } return false; }
    teste() {
      if (this.grupo()) { this.i++; const a = this.ou(); this.quer(")"); return a; }
      const a = this.expr();
      if (this.come("IS")) { const n = this.come("NOT"); this.quer("NULL"); return l => (a.f(l) === null) === !n; }
      const neg = this.come("NOT"), sai = f => neg ? l => { const v = f(l); return v === null ? null : !v; } : f;
      if (this.come("BETWEEN")) { const x = this.compara(a, this.expr()); this.quer("AND"); const y = this.compara(a, this.expr()); return sai(l => { const p = x(l), q = y(l); return p === null || q === null ? null : p >= 0 && q <= 0; }); }
      if (this.come("IN")) { this.quer("("); const cs = [this.compara(a, this.expr())]; while (this.come(",")) cs.push(this.compara(a, this.expr())); this.quer(")"); return sai(l => { const r = cs.map(c => c(l)); return r.includes(0) ? true : r.includes(null) ? null : false; }); }
      const op = this.come("LIKE", "CONTAINING", "STARTING");
      if (op) { if (op === "STARTING") this.come("WITH"); const b = this.expr(); return sai(l => { let x = a.f(l), y = b.f(l); if (x === null || y === null) return null; x = emTexto(x, a.e); y = String(y);
        return op === "CONTAINING" ? x.toLowerCase().includes(y.toLowerCase()) : op === "STARTING" ? x.startsWith(y) : new RegExp("^" + y.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".") + "$", "s").test(x); }); }
      if (neg) this.erro();
      const o = this.come("=", "<>", "!=", ">", "<", ">=", "<="); if (!o) this.erro("Confira o WHERE: falta comparar com alguma coisa.");
      const c = this.compara(a, this.expr());
      return l => { const r = c(l); return r === null ? null : o === "=" ? r === 0 : o === "<>" || o === "!=" ? r !== 0 : o === ">" ? r > 0 : o === "<" ? r < 0 : o === ">=" ? r >= 0 : r <= 0; };
    }
  }
  class Banco {
    t = {}; salvo = {};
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
      if (/INT/.test(c.t)) { const x = Number(v); if (typeof v === "boolean" || v === "" || isNaN(x)) conv(); if (c.t !== "BIGINT" && Math.abs(x) > 2147483647) falha("Passou do limite do INTEGER.", "arithmetic exception, numeric overflow, or string truncation"); return Math.round(x); }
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
    onde(t, w) { if (!w) return () => true; const L = new Leitor(this, t, fichasSQL(w)), c = L.ou(); L.acabou(); return l => c(l) === true; }
    select(s) {
      const f = fichasSQL(s); let n = 0; const k = f.findIndex(x => (x.v === "(" ? n++ : x.v === ")" && n--, x.u === "FROM" && !n));
      if (k < 0) falha("Faltou o FROM: de qual tabela?", "Dynamic SQL Error", "-SQL error code = -104", "-Unexpected end of command");
      const nome = f[k + 1]; if (!nome || nome.k !== "w") falha("Depois do FROM vem o nome da tabela.", "Dynamic SQL Error", "-SQL error code = -104", nome ? "-Token unknown" : "-Unexpected end of command");
      const t = nome.u === "RDB$DATABASE" ? { c: [], l: [{}] } : this.tab(nome.u), A = new Leitor(this, t, f.slice(1, k)), D = new Leitor(this, t, f.slice(k + 2));
      const num = L => { const x = L.f[L.i]; if (x?.k !== "n") L.erro("Aqui vai um número."); L.i++; return +x.v; };
      let first = Infinity, skip = 0, conta = false; if (A.come("FIRST")) first = num(A); if (A.come("SKIP")) skip = num(A); const dist = A.come("DISTINCT"), it = [];
      do {
        if (A.ve("*")) { A.i++; t.c.forEach(c => it.push({ n: c.n, e: casas(c), f: l => l[c.n] })); }
        else if (A.ve("COUNT") && A.f[A.i + 1]?.v === "(" && A.f[A.i + 2]?.v === "*") { A.i += 3; A.quer(")"); conta = true; it.push({ n: "COUNT", e: 0, f: null }); if (A.come("AS")) it.at(-1).n = A.f[A.i++]?.u || A.erro(); }
        else { const x = A.expr(); if (A.come("AS") || A.f[A.i]?.k === "w") x.n = A.f[A.i++]?.u || A.erro(); it.push(x); }
      } while (A.come(","));
      A.acabou();
      let l = t.l; if (D.come("WHERE")) { const c = D.ou(); l = l.filter(x => c(x) === true); }
      const ord = [];
      if (D.come("ORDER")) { D.quer("BY"); do { const x = D.f[D.i], so = !D.f[D.i + 1] || D.f[D.i + 1].k === "w" || D.f[D.i + 1].v === ","; let e;
        if (so && x?.k === "n") { e = it[+x.v - 1] || D.erro("Não há coluna com esse número."); D.i++; } else if (so && x && (e = it.find(y => y.n === x.u))) D.i++; else e = D.expr();
        ord.push([e, D.come("DESC", "ASC") === "DESC" ? -1 : 1]); } while (D.come(",")); }
      if (D.come("OFFSET")) { skip = num(D); D.come("ROWS", "ROW"); } if (D.come("FETCH")) { D.come("NEXT", "FIRST"); first = num(D); D.come("ROWS", "ROW"); D.quer("ONLY"); }
      D.acabou();
      if (conta) { if (it.length > 1) falha("Para misturar COUNT com colunas é preciso GROUP BY.", "Dynamic SQL Error", "-SQL error code = -104", "-Invalid expression in the select list (not contained in either an aggregate function or the GROUP BY clause)"); this.ult = { cab: [it[0].n], lin: [[l.length]], ids: [l.length] }; return this.grade([it[0].n], [[l.length]]); }
      if (ord.length) l = [...l].sort((a, b) => { for (const [e, d] of ord) { const x = e.f(a), y = e.f(b), r = x === y ? 0 : x === null ? -1 : y === null ? 1 : x > y ? 1 : -1; if (r) return r * d; } return 0; });
      let lin = l.map(x => [it.map(c => c.f(x)), t.c.length ? x[t.c[0].n] : 0]);
      if (dist) { const v = new Set(); lin = lin.filter(([r]) => { const j = JSON.stringify(r); return !v.has(j) && v.add(j); }); }
      lin = lin.slice(skip, skip + first); this.ult = { cab: it.map(c => c.n), lin: lin.map(x => x[0]), ids: lin.map(x => x[1]) };
      return lin.length ? this.grade(this.ult.cab, this.ult.lin, it.map(c => c.e)) : [["-- nenhuma linha encontrada", "dim"]];
    }
    exec(s) {
      s = s.replace(/--.*$/gm, "").trim().replace(/;\s*$/, "").replace(/\s+/g, " "); let m; this.ult = null;
      if (!s) return [];
      if ((m = /^CREATE TABLE (\w+) ?\((.*)\)$/i.exec(s))) {
        const n = m[1].toUpperCase(); if (this.t[n]) falha("Essa tabela já existe.", "unsuccessful metadata update", `-CREATE TABLE ${n} failed`, `-Table ${n} already exists`);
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
        const n = m[1].toUpperCase(), t = this.tab(n), cs = m[2] ? m[2].split(",").map(x => this.col(t, x.trim())) : t.c, vs = parte(m[3]).map(x => this.val(x));
        if (cs.length !== vs.length) falha(`São ${cs.length} coluna(s) e você mandou ${vs.length} valor(es).`, "Dynamic SQL Error", "-SQL error code = -804", "-Count of read-write columns does not equal count of values");
        const l = {}; t.c.forEach(c => { const k = cs.indexOf(c); l[c.n] = this.encaixa(n, c, k < 0 ? (c.id ? (t.g = (t.g || 0) + 1) : c.df) : vs[k]); });
        this.unico(n, t, l); t.l.push(l); return [["-- 1 linha inserida", "dim"], ...(m[4] ? this.grade([this.col(t, m[4]).n], [[l[m[4].toUpperCase()]]]) : [])];
      }
      if (/^SELECT\b/i.test(s)) return this.select(s);
      if ((m = /^UPDATE (\w+) SET (.+?)(?: WHERE (.+))?$/i.exec(s))) {
        const n = m[1].toUpperCase(), t = this.tab(n), sets = parte(m[2]).map(x => { const y = /^(\w+) ?= ?(.+)$/.exec(x) || falha("Use COLUNA = valor.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + x), c = this.col(t, y[1]); const L = new Leitor(this, t, fichasSQL(y[2])), e = L.expr(); L.acabou(); return [c, e]; });
        const al = t.l.filter(this.onde(t, m[3])), antes = t.l.map(l => ({ ...l }));
        try { al.forEach(l => { const vs = sets.map(([c, e]) => this.encaixa(n, c, e.f(l))); sets.forEach(([c], k) => (l[c.n] = vs[k])); this.unico(n, t, l, l); }); } catch (e) { t.l = antes; throw e; }
        return [[`-- ${al.length} linha(s) alterada(s)`, "dim"], ...(m[3] ? [] : [["⚠ Sem WHERE, o UPDATE pegou todas as linhas!", "y"]])];
      }
      if ((m = /^DELETE FROM (\w+)(?: WHERE (.+))?$/i.exec(s))) {
        const t = this.tab(m[1]), f = this.onde(t, m[2]), a = t.l.length; t.l = t.l.filter(l => !f(l));
        return [[`-- ${a - t.l.length} linha(s) apagada(s)`, "dim"], ...(m[2] ? [] : [["⚠ Sem WHERE, o DELETE apagou tudo!", "y"]])];
      }
      if ((m = /^DROP TABLE (\w+)$/i.exec(s))) { this.tab(m[1]); delete this.t[m[1].toUpperCase()]; delete this.salvo[m[1].toUpperCase()]; return [["-- tabela apagada", "dim"]]; }
      if (/^SHOW TABLES$/i.test(s)) { const n = Object.keys(this.t); return n.length ? n.map(x => ["       " + x, ""]) : [["There are no tables in this database", ""]]; }
      if (/^ROLLBACK$/i.test(s)) { const g = this.t; this.t = this.copia(this.salvo); for (const n in this.t) this.t[n].g = g[n]?.g; return [["-- desfeito: voltou ao último COMMIT", "dim"]]; }
      if (/^COMMIT$/i.test(s)) { this.salvo = this.copia(this.t); return [["-- confirmado", "dim"]]; }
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
