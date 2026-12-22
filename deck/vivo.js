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
  const CHAVES = /^(CREATE|DATABASE|TABLE|INSERT|INTO|VALUES|SELECT|FROM|WHERE|UPDATE|SET|DELETE|DROP|ALTER|ADD|COMMIT|ROLLBACK|CONNECT|USER|PASSWORD|DEFAULT|CHARACTER|PRIMARY|FOREIGN|KEY|REFERENCES|NOT|NULL|AND|OR|LIKE|IS|IN|BETWEEN|ORDER|GROUP|BY|HAVING|ASC|DESC|CHECK|CONSTRAINT|UNIQUE|SHOW|TABLES|TRUE|FALSE|JOIN|ON|AS|COUNT|GRANT|REVOKE|TO)$/i;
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
  class Banco {
    t = {};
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
    onde(t, w) {
      if (!w) return () => true;
      const cs = w.split(/\s+AND\s+/i).map(x => {
        let m;
        if ((m = /^(\w+)\s+IS\s+(NOT\s+)?NULL$/i.exec(x))) { const c = this.col(t, m[1]).n; return l => (l[c] === null) === !m[2]; }
        if ((m = /^(\w+)\s+LIKE\s+('.*')$/i.exec(x))) { const c = this.col(t, m[1]).n, r = new RegExp("^" + this.val(m[2]).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".") + "$"); return l => l[c] !== null && r.test(String(l[c])); }
        if ((m = /^(\w+)\s*(<>|!=|>=|<=|=|>|<)\s*(.+)$/.exec(x))) { const c = this.col(t, m[1]), v = this.val(m[3]), k = v === null ? null : this.encaixa("", { ...c, nn: false }, v), o = m[2];
          return l => { const a = l[c.n]; if (a === null || k === null) return false; return o === "=" ? a === k : o === "<>" || o === "!=" ? a !== k : o === ">" ? a > k : o === "<" ? a < k : o === ">=" ? a >= k : a <= k; }; }
        falha("Confira o WHERE.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + x);
      });
      return l => cs.every(f => f(l));
    }
    exec(s) {
      s = s.trim().replace(/;\s*$/, "").replace(/\s+/g, " "); let m;
      if (!s) return [];
      if ((m = /^CREATE TABLE (\w+) ?\((.*)\)$/i.exec(s))) {
        const n = m[1].toUpperCase(); if (this.t[n]) falha("Essa tabela já existe.", "unsuccessful metadata update", `-CREATE TABLE ${n} failed`, `-Table ${n} already exists`);
        const c = [], pks = [];
        parte(m[2]).forEach(d => { let x;
          if ((x = /^(?:CONSTRAINT \w+ )?PRIMARY KEY ?\((\w+)\)$/i.exec(d))) return pks.push(x[1].toUpperCase());
          x = /^(\w+) (SMALLINT|INTEGER|INT|BIGINT|DOUBLE PRECISION|FLOAT|DATE|BOOLEAN|(?:NUMERIC|DECIMAL|VARCHAR|CHAR) ?\([\d, ]+\))(.*)$/i.exec(d) || falha("Cada coluna precisa de nome e tipo: NOME VARCHAR(80).", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + d);
          const r = x[3], df = /DEFAULT ('[^']*'|\S+)/i.exec(r), pk = /PRIMARY KEY/i.test(r);
          c.push({ n: x[1].toUpperCase(), t: x[2].toUpperCase().replace(/^INT$/, "INTEGER"), pk, un: /UNIQUE/i.test(r), nn: pk || /NOT NULL/i.test(r), df: df ? this.val(df[1]) : null }); });
        pks.forEach(p => { const x = c.find(y => y.n === p); if (x) x.pk = x.nn = true; });
        this.t[n] = { c, l: [] }; return [[`-- tabela ${n} criada com ${c.length} coluna(s)`, "dim"]];
      }
      if ((m = /^INSERT INTO (\w+) ?(?:\(([^)]*)\))? ?VALUES ?\((.*)\)$/i.exec(s))) {
        const n = m[1].toUpperCase(), t = this.tab(n), cs = m[2] ? m[2].split(",").map(x => this.col(t, x.trim())) : t.c, vs = parte(m[3]).map(x => this.val(x));
        if (cs.length !== vs.length) falha(`São ${cs.length} coluna(s) e você mandou ${vs.length} valor(es).`, "Dynamic SQL Error", "-SQL error code = -804", "-Count of read-write columns does not equal count of values");
        const l = {}; t.c.forEach(c => { const k = cs.indexOf(c); l[c.n] = this.encaixa(n, c, k < 0 ? c.df : vs[k]); });
        this.unico(n, t, l); t.l.push(l); return [["-- 1 linha inserida", "dim"]];
      }
      if ((m = /^SELECT (.+?) FROM (\w+)(?: WHERE (.+?))?(?: ORDER BY (\w+)( DESC| ASC)?)?$/i.exec(s))) {
        const t = this.tab(m[2]); let l = t.l.filter(this.onde(t, m[3]));
        if (/^COUNT ?\(\*\)$/i.test(m[1])) return this.grade(["COUNT"], [[l.length]]);
        const cs = m[1].trim() === "*" ? t.c : m[1].split(",").map(x => this.col(t, x.trim()));
        if (m[4]) { const c = this.col(t, m[4]).n, d = /DESC/i.test(m[5] || "") ? -1 : 1; l = [...l].sort((a, b) => (a[c] === null ? -1 : b[c] === null ? 1 : a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * d); }
        return l.length ? this.grade(cs.map(c => c.n), l.map(x => cs.map(c => x[c.n]))) : [["-- nenhuma linha encontrada", "dim"]];
      }
      if ((m = /^UPDATE (\w+) SET (.+?)(?: WHERE (.+))?$/i.exec(s))) {
        const n = m[1].toUpperCase(), t = this.tab(n), sets = parte(m[2]).map(x => { const y = /^(\w+) ?= ?(.+)$/.exec(x) || falha("Use COLUNA = valor.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + x), c = this.col(t, y[1]); return [c, this.encaixa(n, c, this.val(y[2]))]; });
        const al = t.l.filter(this.onde(t, m[3])), antes = t.l.map(l => ({ ...l }));
        try { al.forEach(l => { sets.forEach(([c, v]) => (l[c.n] = v)); this.unico(n, t, l, l); }); } catch (e) { t.l = antes; throw e; }
        return [[`-- ${al.length} linha(s) alterada(s)`, "dim"], ...(m[3] ? [] : [["⚠ Sem WHERE, o UPDATE pegou todas as linhas!", "y"]])];
      }
      if ((m = /^DELETE FROM (\w+)(?: WHERE (.+))?$/i.exec(s))) {
        const t = this.tab(m[1]), f = this.onde(t, m[2]), a = t.l.length; t.l = t.l.filter(l => !f(l));
        return [[`-- ${a - t.l.length} linha(s) apagada(s)`, "dim"], ...(m[2] ? [] : [["⚠ Sem WHERE, o DELETE apagou tudo!", "y"]])];
      }
      if ((m = /^DROP TABLE (\w+)$/i.exec(s))) { this.tab(m[1]); delete this.t[m[1].toUpperCase()]; return [["-- tabela apagada", "dim"]]; }
      if (/^SHOW TABLES$/i.test(s)) { const n = Object.keys(this.t); return n.length ? n.map(x => ["       " + x, ""]) : [["There are no tables in this database", ""]]; }
      if (/^COMMIT$/i.test(s)) return [["-- confirmado", "dim"]];
      falha("Aqui funcionam: CREATE TABLE, INSERT, SELECT, UPDATE, DELETE, DROP TABLE e SHOW TABLES.", "Dynamic SQL Error", "-SQL error code = -104", "-Token unknown", "-" + s.split(" ")[0]);
    }
    grade(cab, lin) {
      const tx = v => v === null ? "<null>" : v === true ? "<true>" : v === false ? "<false>" : String(v), num = cab.map((_, i) => lin.every(l => l[i] === null || typeof l[i] === "number"));
      const w = cab.map((c, i) => Math.min(30, Math.max(c.length, 6, ...lin.map(l => tx(l[i]).length)))), pad = (s, i) => num[i] ? s.padStart(w[i]) : s.padEnd(w[i]);
      return [[cab.map(pad).join(" "), ""], [w.map(n => "=".repeat(n)).join(" "), ""], ...lin.map(l => [l.map((v, i) => pad(tx(v), i)).join(" "), ""])];
    }
    roda(s) { try { return this.exec(s); } catch (e) { if (!(e instanceof ErroSQL)) throw e; return [["Statement failed", "er"], ...e.linhas.map(l => [l, "er"]), ["👉 " + e.dica, "y"]]; } }
  }
  window.V = { ritmo: 1, cena: (id, f) => (cenas[id] = f), passos: (id, f) => (passos[id] = f), toca, voa, sql, esc, Banco };
})();
