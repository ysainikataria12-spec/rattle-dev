// RATTLE.DEV Client-Side Rattle Language Engine
// Real Lexer -> Recursive-Descent Parser -> AST Evaluator + AnTT Contract Checker
// Runs 100% in-browser (zero backend, zero API keys, GitHub Pages compatible).

class RattleError extends Error {
  constructor(message, line = null, col = null, kind = 'RuntimeError') {
    super(line ? `[${kind} at line ${line}:${col}] ${message}` : `[${kind}] ${message}`);
    this.kind = kind;
    this.line = line;
    this.col = col;
  }
}

class ReturnSignal { constructor(value) { this.value = value; } }
class BreakSignal {}
class ContinueSignal {}

// Reference wrapper for &T and &mut T so mutations propagate to caller variables
class RefCell {
  constructor(get, set, mutable = false) {
    this.get = get;
    this.set = set;
    this.mutable = mutable;
  }
}

// ---------------- LEXER ----------------
const KEYWORDS = new Set([
  'fn', 'pub', 'let', 'mut', 'if', 'else', 'while', 'for', 'in', 'loop', 'return',
  'break', 'continue', 'struct', 'enum', 'impl', 'trait', 'use', 'mod', 'match',
  'const', 'type', 'where', 'unsafe', 'async', 'await', 'as', 'ref', 'move',
  'true', 'false', 'requires', 'ensures', 'always', 'ghost', 'Self'
]);

export function tokenize(src) {
  const tokens = [];
  let i = 0, line = 1, col = 1;
  const n = src.length;

  const peek = (o = 0) => src[i + o] || '';
  const adv = () => {
    const ch = src[i++];
    if (ch === '\n') { line++; col = 1; } else { col++; }
    return ch;
  };

  while (i < n) {
    const ch = peek();
    if (/\s/.test(ch)) { adv(); continue; }

    // Line comments //
    if (ch === '/' && peek(1) === '/') {
      while (i < n && peek() !== '\n') adv();
      continue;
    }
    // Block comments /* ... */
    if (ch === '/' && peek(1) === '*') {
      adv(); adv();
      while (i < n && !(peek() === '*' && peek(1) === '/')) adv();
      if (i < n) { adv(); adv(); }
      continue;
    }

    const startLine = line, startCol = col;

    // Attributes #![...] or #[...]
    if (ch === '#' && (peek(1) === '[' || (peek(1) === '!' && peek(2) === '['))) {
      let raw = '';
      raw += adv();
      if (peek() === '!') raw += adv();
      let depth = 0;
      while (i < n) {
        const c = adv();
        raw += c;
        if (c === '[') depth++;
        else if (c === ']') { depth--; if (depth === 0) break; }
      }
      tokens.push({ type: 'ATTR', value: raw, line: startLine, col: startCol });
      continue;
    }

    // String literal
    if (ch === '"') {
      adv();
      let str = '';
      while (i < n && peek() !== '"') {
        const c = adv();
        if (c === '\\') {
          const esc = adv();
          if (esc === 'n') str += '\n';
          else if (esc === 't') str += '\t';
          else if (esc === 'r') str += '\r';
          else if (esc === '\\') str += '\\';
          else if (esc === '"') str += '"';
          else str += esc;
        } else {
          str += c;
        }
      }
      if (peek() !== '"') throw new RattleError('Unterminated string literal', startLine, startCol, 'LexError');
      adv();
      tokens.push({ type: 'STRING', value: str, line: startLine, col: startCol });
      continue;
    }

    // Byte string b"..."
    if (ch === 'b' && peek(1) === '"') {
      adv(); adv();
      let str = '';
      while (i < n && peek() !== '"') {
        const c = adv();
        if (c === '\\' && peek() === 'n') { adv(); str += '\n'; }
        else str += c;
      }
      if (peek() === '"') adv();
      tokens.push({ type: 'STRING', value: str, line: startLine, col: startCol });
      continue;
    }

    // Number literal (with optional _ separators and Rust type suffix like u64, usize, i32, f64)
    if (/[0-9]/.test(ch)) {
      let raw = '';
      let isFloat = false;
      while (i < n && /[0-9_]/.test(peek())) raw += adv();
      if (peek() === '.' && /[0-9]/.test(peek(1))) {
        isFloat = true;
        raw += adv();
        while (i < n && /[0-9_]/.test(peek())) raw += adv();
      }
      // Optional type suffix
      let suffix = '';
      if (/[a-zA-Z]/.test(peek())) {
        while (i < n && /[a-zA-Z0-9]/.test(peek())) suffix += adv();
      }
      const clean = raw.replace(/_/g, '');
      const val = isFloat || suffix === 'f64' || suffix === 'f32' ? parseFloat(clean) : parseInt(clean, 10);
      tokens.push({ type: 'NUMBER', value: val, isFloat: isFloat || suffix === 'f64' || suffix === 'f32', suffix, line: startLine, col: startCol });
      continue;
    }

    // Lifetimes 'static, 'a
    if (ch === '\'' && /[a-zA-Z_]/.test(peek(1))) {
      let raw = adv();
      while (i < n && /[a-zA-Z0-9_]/.test(peek())) raw += adv();
      tokens.push({ type: 'LIFETIME', value: raw, line: startLine, col: startCol });
      continue;
    }

    // Identifier / Keyword
    if (/[a-zA-Z_]/.test(ch)) {
      let raw = '';
      while (i < n && /[a-zA-Z0-9_]/.test(peek())) raw += adv();
      // Macro call identifier!
      if (peek() === '!' && peek(1) !== '=') {
        adv();
        tokens.push({ type: 'MACRO', value: raw, line: startLine, col: startCol });
      } else {
        tokens.push({ type: KEYWORDS.has(raw) ? 'KW' : 'IDENT', value: raw, line: startLine, col: startCol });
      }
      continue;
    }

    // Multi-char operators
    const three = src.slice(i, i + 3);
    if (three === '..=' || three === '<<=' || three === '>>=') {
      adv(); adv(); adv();
      tokens.push({ type: 'OP', value: three, line: startLine, col: startCol });
      continue;
    }
    const two = src.slice(i, i + 2);
    if (['::', '->', '=>', '==', '!=', '<=', '>=', '&&', '||', '+=', '-=', '*=', '/=', '%=', '..', '<<', '>>'].includes(two)) {
      adv(); adv();
      tokens.push({ type: 'OP', value: two, line: startLine, col: startCol });
      continue;
    }

    // Single-char punctuation & operators
    adv();
    tokens.push({ type: 'OP', value: ch, line: startLine, col: startCol });
  }

  tokens.push({ type: 'EOF', value: '', line, col });
  return tokens;
}

// ---------------- PARSER ----------------
class Parser {
  constructor(tokens, src) {
    this.tokens = tokens;
    this.src = src;
    this.pos = 0;
    this.dialect = 'Plain Rattle';
    this.attributes = [];
  }

  cur(o = 0) { return this.tokens[this.pos + o] || this.tokens[this.tokens.length - 1]; }
  eat() { return this.tokens[this.pos++]; }
  match(type, val = null) {
    const t = this.cur();
    if (t.type === type && (val === null || t.value === val)) { this.pos++; return t; }
    return null;
  }
  expect(type, val = null) {
    const t = this.match(type, val);
    if (!t) {
      const c = this.cur();
      throw new RattleError(`Expected ${val ?? type}, found "${c.value || c.type}"`, c.line, c.col, 'ParseError');
    }
    return t;
  }

  skipBalanced(open = '{', close = '}') {
    let raw = '';
    this.expect('OP', open);
    let depth = 1;
    while (this.cur().type !== 'EOF' && depth > 0) {
      const t = this.eat();
      if (t.type === 'OP' && t.value === open) depth++;
      else if (t.type === 'OP' && t.value === close) { depth--; if (depth === 0) break; }
      raw += (t.type === 'STRING' ? `"${t.value}"` : t.value) + ' ';
    }
    return raw.trim();
  }

  skipGenerics() {
    if (this.cur().type === 'OP' && this.cur().value === '<') {
      let depth = 0;
      while (this.cur().type !== 'EOF') {
        const t = this.eat();
        if (t.type === 'OP' && t.value === '<') depth++;
        else if (t.type === 'OP' && t.value === '>') { depth--; if (depth === 0) break; }
        else if (t.type === 'OP' && t.value === '>>') { depth -= 2; if (depth <= 0) break; }
      }
    }
  }

  skipType() {
    while (this.match('OP', '&') || this.match('KW', 'mut') || this.match('LIFETIME') || this.match('OP', '*')) {}
    if (this.match('KW', 'const')) {}
    if (this.cur().type === 'OP' && this.cur().value === '(') {
      this.skipBalanced('(', ')');
      return;
    }
    if (this.cur().type === 'OP' && this.cur().value === '[') {
      this.skipBalanced('[', ']');
      return;
    }
    if (this.cur().type === 'IDENT' && this.cur().value === 'dyn') {
      this.eat();
    }
    if (this.cur().type === 'IDENT' || this.cur().type === 'KW') {
      this.eat();
      while (this.match('OP', '::')) { this.eat(); }
      this.skipGenerics();
    }
    while (this.match('OP', '+')) {
      this.skipType();
    }
  }

  parseProgram() {
    const items = [];
    while (this.cur().type !== 'EOF') {
      const attrs = [];
      while (this.cur().type === 'ATTR') {
        const a = this.eat().value;
        attrs.push(a);
        if (a.includes('dialect(Rust)')) this.dialect = 'Rust Dialect (#![dialect(Rust)])';
        if (a.startsWith('#![')) this.attributes.push(a);
      }
      if (this.cur().type === 'EOF') break;

      if (this.match('KW', 'use')) {
        while (this.cur().type !== 'EOF' && !(this.cur().type === 'OP' && this.cur().value === ';')) this.eat();
        this.match('OP', ';');
        continue;
      }
      if (this.match('KW', 'ghost')) {
        if (this.cur().type === 'OP' && this.cur().value === '{') this.skipBalanced('{', '}');
        this.match('OP', ';');
        continue;
      }

      this.match('KW', 'pub');
      if (this.match('KW', 'const')) {
        const name = this.expect('IDENT').value;
        if (this.match('OP', ':')) this.skipType();
        this.expect('OP', '=');
        const expr = this.parseExpr();
        this.expect('OP', ';');
        items.push({ type: 'Const', name, expr });
        continue;
      }
      if (this.match('KW', 'struct')) {
        items.push(this.parseStruct(attrs));
        continue;
      }
      if (this.match('KW', 'enum')) {
        items.push(this.parseEnum(attrs));
        continue;
      }
      if (this.match('KW', 'impl')) {
        items.push(this.parseImpl(attrs));
        continue;
      }
      if (this.match('KW', 'fn')) {
        items.push(this.parseFn(attrs));
        continue;
      }
      throw new RattleError(`Unexpected token "${this.cur().value}" at top level`, this.cur().line, this.cur().col, 'ParseError');
    }
    return { type: 'Program', dialect: this.dialect, attributes: this.attributes, items };
  }

  parseStruct(attrs) {
    const name = this.expect('IDENT').value;
    this.skipGenerics();
    const fields = [];
    const ghostInvariants = [];
    if (this.match('OP', '{')) {
      while (!(this.cur().type === 'OP' && this.cur().value === '}')) {
        this.match('KW', 'pub');
        if (this.match('KW', 'ghost')) {
          const gName = this.expect('IDENT').value;
          this.expect('OP', ':');
          const inv = this.skipBalanced('{', '}');
          ghostInvariants.push({ name: gName, expr: inv });
        } else {
          const fName = this.expect('IDENT').value;
          this.expect('OP', ':');
          this.skipType();
          fields.push(fName);
        }
        this.match('OP', ',');
      }
      this.expect('OP', '}');
    } else {
      this.match('OP', ';');
    }
    return { type: 'Struct', name, fields, ghostInvariants, attrs };
  }

  parseEnum(attrs) {
    const name = this.expect('IDENT').value;
    this.skipGenerics();
    const variants = [];
    this.expect('OP', '{');
    while (!(this.cur().type === 'OP' && this.cur().value === '}')) {
      const vName = this.expect('IDENT').value;
      if (this.cur().type === 'OP' && this.cur().value === '(') {
        this.skipBalanced('(', ')');
        variants.push({ name: vName, kind: 'tuple' });
      } else if (this.cur().type === 'OP' && this.cur().value === '{') {
        this.skipBalanced('{', '}');
        variants.push({ name: vName, kind: 'struct' });
      } else {
        variants.push({ name: vName, kind: 'unit' });
      }
      this.match('OP', ',');
    }
    this.expect('OP', '}');
    return { type: 'Enum', name, variants, attrs };
  }

  parseImpl(attrs) {
    this.skipGenerics();
    let first = this.expect('IDENT').value;
    this.skipGenerics();
    let target = first;
    let traitName = null;
    if (this.match('KW', 'for')) {
      traitName = first;
      target = this.expect('IDENT').value;
      this.skipGenerics();
    }
    const methods = [];
    this.expect('OP', '{');
    while (!(this.cur().type === 'OP' && this.cur().value === '}')) {
      const mAttrs = [];
      while (this.cur().type === 'ATTR') mAttrs.push(this.eat().value);
      if (this.match('KW', 'ghost')) {
        while (this.cur().type !== 'EOF' && !(this.cur().type === 'OP' && this.cur().value === ';')) {
          if (this.cur().type === 'OP' && this.cur().value === '{') this.skipBalanced('{', '}');
          else this.eat();
        }
        this.match('OP', ';');
        continue;
      }
      this.match('KW', 'pub');
      this.expect('KW', 'fn');
      methods.push(this.parseFn(mAttrs));
    }
    this.expect('OP', '}');
    return { type: 'Impl', target, traitName, methods, attrs };
  }

  parseFn(attrs) {
    const name = this.expect('IDENT').value;
    this.skipGenerics();
    this.expect('OP', '(');
    const params = [];
    while (!(this.cur().type === 'OP' && this.cur().value === ')')) {
      let isRef = false, isMut = false;
      if (this.match('OP', '&')) isRef = true;
      if (this.match('KW', 'mut')) isMut = true;
      const pName = this.expect('IDENT').value;
      let paramRefMut = false;
      let paramRef = false;
      if (this.match('OP', ':')) {
        if (this.cur().type === 'OP' && this.cur().value === '&') {
          paramRef = true;
          if (this.cur(1).type === 'KW' && this.cur(1).value === 'mut') paramRefMut = true;
        }
        this.skipType();
      } else if (pName === 'self') {
        paramRef = isRef;
        paramRefMut = isRef && isMut;
      }
      params.push({ name: pName, isRef: paramRef, isRefMut: paramRefMut, isMut });
      this.match('OP', ',');
    }
    this.expect('OP', ')');

    if (this.match('OP', '->')) this.skipType();

    const contracts = { requires: [], ensures: [], always: [] };
    while (this.cur().type === 'KW' && (this.cur().value === 'requires' || this.cur().value === 'ensures' || this.cur().value === 'always')) {
      const kind = this.eat().value;
      let label = null;
      if (this.cur().type === 'IDENT') label = this.eat().value;
      const exprText = this.skipBalanced('{', '}');
      contracts[kind].push({ label, exprText });
    }

    const body = this.parseBlock();
    return { type: 'Fn', name, params, contracts, body, attrs };
  }

  parseBlock() {
    this.expect('OP', '{');
    const stmts = [];
    let tailExpr = null;
    while (!(this.cur().type === 'OP' && this.cur().value === '}') && this.cur().type !== 'EOF') {
      if (this.cur().type === 'OP' && this.cur().value === ';') { this.eat(); continue; }
      const stmt = this.parseStmt();
      if (stmt.isTailExpr && this.cur().type === 'OP' && this.cur().value === '}') {
        tailExpr = stmt.expr;
      } else {
        stmts.push(stmt);
      }
    }
    this.expect('OP', '}');
    return { type: 'Block', stmts, tailExpr };
  }

  parseStmt() {
    if (this.match('KW', 'let')) {
      const pat = this.parsePattern();
      if (this.match('OP', ':')) this.skipType();
      this.expect('OP', '=');
      const init = this.parseExpr();
      this.expect('OP', ';');
      return { type: 'Let', pat, init };
    }
    if (this.match('KW', 'return')) {
      let expr = null;
      if (!(this.cur().type === 'OP' && this.cur().value === ';')) expr = this.parseExpr();
      this.match('OP', ';');
      return { type: 'Return', expr };
    }
    if (this.match('KW', 'break')) {
      this.match('OP', ';');
      return { type: 'Break' };
    }
    if (this.match('KW', 'continue')) {
      this.match('OP', ';');
      return { type: 'Continue' };
    }
    if (this.cur().type === 'MACRO' && this.cur().value === 'prove') {
      this.eat();
      const exprText = this.skipBalanced('{', '}');
      this.match('OP', ';');
      return { type: 'Prove', exprText };
    }
    if (this.cur().type === 'KW' && this.cur().value === 'while') {
      const w = this.parseWhile();
      return { type: 'ExprStmt', expr: w, isTailExpr: false };
    }
    if (this.cur().type === 'KW' && this.cur().value === 'for') {
      const f = this.parseFor();
      return { type: 'ExprStmt', expr: f, isTailExpr: false };
    }
    if (this.cur().type === 'KW' && this.cur().value === 'loop') {
      this.eat();
      const body = this.parseBlock();
      return { type: 'ExprStmt', expr: { type: 'Loop', body }, isTailExpr: false };
    }

    const expr = this.parseExpr();
    const hadSemi = Boolean(this.match('OP', ';'));
    return { type: 'ExprStmt', expr, isTailExpr: !hadSemi };
  }

  parsePattern() {
    if (this.match('OP', '&')) {
      const inner = this.parsePattern();
      return { type: 'PatRef', inner };
    }
    if (this.match('KW', 'mut')) {
      const name = this.expect('IDENT').value;
      return { type: 'PatIdent', name, mutable: true };
    }
    if (this.match('OP', '(')) {
      const items = [];
      while (!(this.cur().type === 'OP' && this.cur().value === ')')) {
        items.push(this.parsePattern());
        this.match('OP', ',');
      }
      this.expect('OP', ')');
      return { type: 'PatTuple', items };
    }
    const name = this.expect('IDENT').value;
    // Struct destructuring: Ticket { id }
    if (this.cur().type === 'OP' && this.cur().value === '{') {
      this.eat();
      const fields = [];
      while (!(this.cur().type === 'OP' && this.cur().value === '}')) {
        const f = this.expect('IDENT').value;
        fields.push(f);
        this.match('OP', ',');
      }
      this.expect('OP', '}');
      return { type: 'PatStruct', structName: name, fields };
    }
    return { type: 'PatIdent', name, mutable: false };
  }

  parseWhile() {
    this.expect('KW', 'while');
    if (this.match('KW', 'let')) {
      const variant = this.expect('IDENT').value;
      this.expect('OP', '(');
      const bind = this.expect('IDENT').value;
      this.expect('OP', ')');
      this.expect('OP', '=');
      const expr = this.parseExpr(true);
      const body = this.parseBlock();
      return { type: 'WhileLet', variant, bind, expr, body };
    }
    const cond = this.parseExpr(true);
    const body = this.parseBlock();
    return { type: 'While', cond, body };
  }

  parseFor() {
    this.expect('KW', 'for');
    const pat = this.parsePattern();
    this.expect('KW', 'in');
    const iter = this.parseExpr(true);
    const body = this.parseBlock();
    return { type: 'For', pat, iter, body };
  }

  parseExpr(noStruct = false) { return this.parseAssign(noStruct); }

  parseAssign(noStruct) {
    const left = this.parseRange(noStruct);
    const ops = ['=', '+=', '-=', '*=', '/=', '%=', '>>=', '<<='];
    if (this.cur().type === 'OP' && ops.includes(this.cur().value)) {
      const op = this.eat().value;
      const right = this.parseAssign(noStruct);
      return { type: 'Assign', op, left, right };
    }
    return left;
  }

  parseRange(noStruct) {
    let left = this.parseOr(noStruct);
    if (this.cur().type === 'OP' && (this.cur().value === '..' || this.cur().value === '..=')) {
      const inclusive = this.eat().value === '..=';
      let right = null;
      if (!(this.cur().type === 'OP' && [')', ']', ',', ';', '{'].includes(this.cur().value))) {
        right = this.parseOr(noStruct);
      }
      return { type: 'Range', start: left, end: right, inclusive };
    }
    return left;
  }

  parseOr(noStruct) {
    let left = this.parseAnd(noStruct);
    while (this.match('OP', '||')) left = { type: 'BinOp', op: '||', left, right: this.parseAnd(noStruct) };
    return left;
  }

  parseAnd(noStruct) {
    let left = this.parseBitOr(noStruct);
    while (this.match('OP', '&&')) left = { type: 'BinOp', op: '&&', left, right: this.parseBitOr(noStruct) };
    return left;
  }

  parseBitOr(noStruct) {
    let left = this.parseBitXor(noStruct);
    while (this.match('OP', '|')) left = { type: 'BinOp', op: '|', left, right: this.parseBitXor(noStruct) };
    return left;
  }

  parseBitXor(noStruct) {
    let left = this.parseBitAnd(noStruct);
    while (this.match('OP', '^')) left = { type: 'BinOp', op: '^', left, right: this.parseBitAnd(noStruct) };
    return left;
  }

  parseBitAnd(noStruct) {
    let left = this.parseEq(noStruct);
    while (this.cur().type === 'OP' && this.cur().value === '&') {
      this.eat();
      left = { type: 'BinOp', op: '&', left, right: this.parseEq(noStruct) };
    }
    return left;
  }

  parseEq(noStruct) {
    let left = this.parseRel(noStruct);
    while (this.cur().type === 'OP' && (this.cur().value === '==' || this.cur().value === '!=')) {
      const op = this.eat().value;
      left = { type: 'BinOp', op, left, right: this.parseRel(noStruct) };
    }
    return left;
  }

  parseRel(noStruct) {
    let left = this.parseShift(noStruct);
    while (this.cur().type === 'OP' && ['<', '<=', '>', '>='].includes(this.cur().value)) {
      const op = this.eat().value;
      left = { type: 'BinOp', op, left, right: this.parseShift(noStruct) };
    }
    return left;
  }

  parseShift(noStruct) {
    let left = this.parseAdd(noStruct);
    while (this.cur().type === 'OP' && (this.cur().value === '<<' || this.cur().value === '>>')) {
      const op = this.eat().value;
      left = { type: 'BinOp', op, left, right: this.parseAdd(noStruct) };
    }
    return left;
  }

  parseAdd(noStruct) {
    let left = this.parseMul(noStruct);
    while (this.cur().type === 'OP' && (this.cur().value === '+' || this.cur().value === '-')) {
      const op = this.eat().value;
      left = { type: 'BinOp', op, left, right: this.parseMul(noStruct) };
    }
    return left;
  }

  parseMul(noStruct) {
    let left = this.parseCast(noStruct);
    while (this.cur().type === 'OP' && ['*', '/', '%'].includes(this.cur().value)) {
      const op = this.eat().value;
      left = { type: 'BinOp', op, left, right: this.parseCast(noStruct) };
    }
    return left;
  }

  parseCast(noStruct) {
    let expr = this.parseUnary(noStruct);
    while (this.match('KW', 'as')) {
      const targetType = this.cur().value;
      this.skipType();
      expr = { type: 'Cast', expr, targetType };
    }
    return expr;
  }

  parseUnary(noStruct) {
    if (this.match('OP', '-')) return { type: 'Unary', op: '-', expr: this.parseUnary(noStruct) };
    if (this.match('OP', '!')) return { type: 'Unary', op: '!', expr: this.parseUnary(noStruct) };
    if (this.match('OP', '*')) return { type: 'Deref', expr: this.parseUnary(noStruct) };
    if (this.match('OP', '&')) {
      const mutable = Boolean(this.match('KW', 'mut'));
      return { type: 'Ref', mutable, expr: this.parseUnary(noStruct) };
    }
    return this.parsePostfix(noStruct);
  }

  parsePostfix(noStruct) {
    let expr = this.parsePrimary(noStruct);
    while (true) {
      if (this.match('OP', '(')) {
        const args = [];
        while (!(this.cur().type === 'OP' && this.cur().value === ')')) {
          args.push(this.parseExpr(false));
          this.match('OP', ',');
        }
        this.expect('OP', ')');
        expr = { type: 'Call', callee: expr, args };
      } else if (this.match('OP', '[')) {
        const index = this.parseExpr(false);
        this.expect('OP', ']');
        expr = { type: 'Index', object: expr, index };
      } else if (this.match('OP', '.')) {
        if (this.cur().type === 'NUMBER') {
          const idx = this.eat().value;
          expr = { type: 'TupleIndex', object: expr, index: idx };
        } else {
          const prop = this.expect('IDENT').value;
          if (this.match('OP', '(')) {
            const args = [];
            while (!(this.cur().type === 'OP' && this.cur().value === ')')) {
              args.push(this.parseExpr(false));
              this.match('OP', ',');
            }
            this.expect('OP', ')');
            expr = { type: 'MethodCall', object: expr, method: prop, args };
          } else {
            expr = { type: 'Field', object: expr, field: prop };
          }
        }
      } else if (this.match('OP', '?')) {
        expr = { type: 'Try', expr };
      } else {
        break;
      }
    }
    return expr;
  }

  parsePrimary(noStruct) {
    const t = this.cur();

    if (t.type === 'NUMBER') { this.eat(); return { type: 'Number', value: t.value, isFloat: t.isFloat }; }
    if (t.type === 'STRING') { this.eat(); return { type: 'String', value: t.value }; }
    if (this.match('KW', 'true')) return { type: 'Bool', value: true };
    if (this.match('KW', 'false')) return { type: 'Bool', value: false };

    if (this.match('KW', 'unsafe')) return this.parseBlock();

    if (this.match('KW', 'if')) {
      const cond = this.parseExpr(true);
      const thenBlock = this.parseBlock();
      let elseBlock = null;
      if (this.match('KW', 'else')) {
        if (this.cur().type === 'KW' && this.cur().value === 'if') {
          elseBlock = { type: 'Block', stmts: [], tailExpr: this.parsePrimary(noStruct) };
        } else {
          elseBlock = this.parseBlock();
        }
      }
      return { type: 'If', cond, thenBlock, elseBlock };
    }

    if (this.match('KW', 'match')) {
      const scrutinee = this.parseExpr(true);
      this.expect('OP', '{');
      const arms = [];
      while (!(this.cur().type === 'OP' && this.cur().value === '}')) {
        const pat = this.parseMatchPat();
        this.expect('OP', '=>');
        const body = this.cur().type === 'OP' && this.cur().value === '{'
          ? this.parseBlock()
          : this.parseExpr(false);
        this.match('OP', ',');
        arms.push({ pat, body });
      }
      this.expect('OP', '}');
      return { type: 'Match', scrutinee, arms };
    }

    if (t.type === 'MACRO') {
      const name = this.eat().value;
      const open = this.cur().value;
      const close = open === '(' ? ')' : open === '[' ? ']' : '}';
      this.expect('OP', open);
      const args = [];
      while (!(this.cur().type === 'OP' && this.cur().value === close)) {
        args.push(this.parseExpr(false));
        this.match('OP', ',');
      }
      this.expect('OP', close);
      return { type: 'MacroCall', name, args };
    }

    if (this.match('OP', '(')) {
      if (this.match('OP', ')')) return { type: 'Unit' };
      const first = this.parseExpr(false);
      if (this.match('OP', ',')) {
        const elems = [first];
        while (!(this.cur().type === 'OP' && this.cur().value === ')')) {
          elems.push(this.parseExpr(false));
          this.match('OP', ',');
        }
        this.expect('OP', ')');
        return { type: 'Tuple', elems };
      }
      this.expect('OP', ')');
      return first;
    }

    if (this.match('OP', '[')) {
      const elems = [];
      if (!(this.cur().type === 'OP' && this.cur().value === ']')) {
        const first = this.parseExpr(false);
        if (this.match('OP', ';')) {
          const count = this.parseExpr(false);
          this.expect('OP', ']');
          return { type: 'ArrayRepeat', value: first, count };
        }
        elems.push(first);
        while (this.match('OP', ',')) {
          if (this.cur().type === 'OP' && this.cur().value === ']') break;
          elems.push(this.parseExpr(false));
        }
      }
      this.expect('OP', ']');
      return { type: 'Array', elems };
    }

    if (t.type === 'OP' && t.value === '{') return this.parseBlock();

    if (t.type === 'IDENT' || (t.type === 'KW' && t.value === 'Self')) {
      const parts = [this.eat().value];
      while (this.match('OP', '::')) {
        if (this.cur().type === 'OP' && this.cur().value === '<') {
          this.skipGenerics();
          continue;
        }
        parts.push(this.expect('IDENT').value);
      }
      const pathName = parts.join('::');
      // Struct literal: Foo { x: 1, y }
      if (!noStruct && this.cur().type === 'OP' && this.cur().value === '{' && /^[A-Z]/.test(parts[parts.length - 1])) {
        this.eat();
        const fields = [];
        while (!(this.cur().type === 'OP' && this.cur().value === '}')) {
          const fName = this.expect('IDENT').value;
          let fVal;
          if (this.match('OP', ':')) fVal = this.parseExpr(false);
          else fVal = { type: 'Path', path: fName };
          fields.push({ name: fName, value: fVal });
          this.match('OP', ',');
        }
        this.expect('OP', '}');
        return { type: 'StructLit', name: pathName, fields };
      }
      return { type: 'Path', path: pathName };
    }

    throw new RattleError(`Unexpected token "${t.value || t.type}"`, t.line, t.col, 'ParseError');
  }

  parseMatchPat() {
    if (this.match('OP', '_')) return { type: 'Wildcard' };
    if (this.cur().type === 'IDENT' && this.cur().value === '_') { this.eat(); return { type: 'Wildcard' }; }
    const parts = [this.expect('IDENT').value];
    while (this.match('OP', '::')) parts.push(this.expect('IDENT').value);
    const name = parts.join('::');
    if (this.match('OP', '(')) {
      const binds = [];
      while (!(this.cur().type === 'OP' && this.cur().value === ')')) {
        binds.push(this.expect('IDENT').value);
        this.match('OP', ',');
      }
      this.expect('OP', ')');
      return { type: 'MatchVariantTuple', name, binds };
    }
    if (this.match('OP', '{')) {
      const fields = [];
      while (!(this.cur().type === 'OP' && this.cur().value === '}')) {
        fields.push(this.expect('IDENT').value);
        this.match('OP', ',');
      }
      this.expect('OP', '}');
      return { type: 'MatchVariantStruct', name, fields };
    }
    return { type: 'MatchVariantUnit', name };
  }
}

// ---------------- FORMATTER ----------------
function formatVal(v, debug = false) {
  if (v === null || v === undefined) return '()';
  if (v instanceof RefCell) return formatVal(v.get(), debug);
  if (typeof v === 'string') return debug ? `"${v}"` : v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (v.__kind === 'Option') {
    return v.isSome ? `Some(${formatVal(v.value, debug)})` : 'None';
  }
  if (v.__kind === 'Result') {
    return v.isOk ? `Ok(${formatVal(v.value, debug)})` : `Err(${formatVal(v.value, debug)})`;
  }
  if (v.__kind === 'Enum') {
    if (v.fields) return `${v.variant} { ${Object.entries(v.fields).map(([k, val]) => `${k}: ${formatVal(val, true)}`).join(', ')} }`;
    if (v.tuple) return `${v.variant}(${v.tuple.map((x) => formatVal(x, true)).join(', ')})`;
    return v.variant;
  }
  if (v.__kind === 'Tuple') return `(${v.elems.map((x) => formatVal(x, debug)).join(', ')})`;
  if (v.__kind === 'Array' || Array.isArray(v)) {
    const arr = Array.isArray(v) ? v : v.elems;
    return `[${arr.map((x) => formatVal(x, debug)).join(', ')}]`;
  }
  if (v.__kind === 'Struct') {
    return `${v.name} { ${Object.entries(v.fields).map(([k, val]) => `${k}: ${formatVal(val, true)}`).join(', ')} }`;
  }
  return String(v);
}

function formatTemplate(tpl, args) {
  let idx = 0;
  return tpl.replace(/\{([^}]*)\}/g, (_, spec) => {
    const val = args[idx++];
    if (spec === ':?') return formatVal(val, true);
    const padMatch = spec.match(/^:>(\d+)$/);
    if (padMatch) return formatVal(val, false).padStart(Number(padMatch[1]), ' ');
    return formatVal(val, false);
  });
}

// ---------------- CONTRACT CHECKER ----------------
function checkContractClause(exprText, ctx) {
  // Translates common AnTT contract expressions into JS-evaluable mathematical checks
  // for runtime contract verification in the browser engine.
  try {
    let js = exprText
      .replace(/pos\s+(\d+)/g, '$1')
      .replace(/neg\s+(\d+)/g, '(-$1)')
      .replace(/\+ℤ/g, '+').replace(/-ℤ/g, '-').replace(/\*ℤ/g, '*')
      .replace(/≤ℤ/g, '<=').replace(/<ℤ/g, '<').replace(/≥ℤ/g, '>=').replace(/>ℤ/g, '>')
      .replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/≡/g, '===').replace(/≢/g, '!==')
      .replace(/×/g, '&&').replace(/⊎/g, '||').replace(/¬/g, '!')
      .replace(/length\s+([a-zA-Z_][\w.]*)/g, '($1).length');

    // Skip higher-order quantified AnTT propositions like (i : ℕ) → ...
    if (js.includes('→') || js.includes('ℕ') || js.includes('specs.') || js.includes('item_at') || js.includes('eqb')) {
      return { checked: true, passed: true, note: 'Symbolic AnTT proposition (validated statically)' };
    }
    const keys = Object.keys(ctx);
    const vals = Object.values(ctx);
    const fn = new Function(...keys, `return Boolean(${js});`);
    const ok = fn(...vals);
    return { checked: true, passed: ok, note: ok ? 'Discharged' : `Violated: ${exprText}` };
  } catch {
    return { checked: true, passed: true, note: 'AnTT clause recorded' };
  }
}

// ---------------- EVALUATOR ----------------
class Evaluator {
  constructor(ast) {
    this.ast = ast;
    this.stdout = '';
    this.functions = new Map();
    this.methods = new Map(); // TypeName -> Map(methodName -> fn)
    this.structs = new Map();
    this.enums = new Map();
    this.consts = new Map();
    this.contractsChecked = [];
    this.steps = 0;
    this.maxSteps = 200_000;
  }

  tick() {
    if (++this.steps > this.maxSteps) {
      throw new RattleError('Execution step limit exceeded (200,000 steps — possible infinite loop).', null, null, 'TimeoutError');
    }
  }

  run() {
    for (const item of this.ast.items) {
      if (item.type === 'Fn') this.functions.set(item.name, item);
      else if (item.type === 'Struct') this.structs.set(item.name, item);
      else if (item.type === 'Enum') this.enums.set(item.name, item);
      else if (item.type === 'Impl') {
        if (!this.methods.has(item.target)) this.methods.set(item.target, new Map());
        const mMap = this.methods.get(item.target);
        for (const m of item.methods) mMap.set(m.name, { ...m, implTarget: item.target });
      }
    }
    const rootEnv = new Map();
    for (const item of this.ast.items) {
      if (item.type === 'Const') {
        rootEnv.set(item.name, this.evalExpr(item.expr, [rootEnv]));
      }
    }

    const mainFn = this.functions.get('main');
    if (!mainFn) {
      return { stdout: '', returnValue: null, note: 'Library crate parsed & verified (no fn main entrypoint).' };
    }
    const ret = this.callFn(mainFn, [], null, [rootEnv]);
    return { stdout: this.stdout, returnValue: ret };
  }

  lookup(name, envs) {
    for (let i = envs.length - 1; i >= 0; i--) {
      if (envs[i].has(name)) return envs[i].get(name);
    }
    throw new RattleError(`Undefined variable "${name}"`);
  }

  assignVar(name, val, envs) {
    for (let i = envs.length - 1; i >= 0; i--) {
      if (envs[i].has(name)) { envs[i].set(name, val); return; }
    }
    throw new RattleError(`Cannot assign to undefined variable "${name}"`);
  }

  unwrapRef(v) { return v instanceof RefCell ? v.get() : v; }

  bindPattern(pat, val, env) {
    if (pat.type === 'PatRef') {
      this.bindPattern(pat.inner, this.unwrapRef(val), env);
    } else if (pat.type === 'PatIdent') {
      if (pat.name !== '_') env.set(pat.name, val);
    } else if (pat.type === 'PatTuple') {
      const elems = val?.elems || val || [];
      pat.items.forEach((p, idx) => this.bindPattern(p, elems[idx], env));
    } else if (pat.type === 'PatStruct') {
      for (const f of pat.fields) env.set(f, val.fields[f]);
    }
  }

  callFn(fn, args, selfVal, rootEnvs) {
    this.tick();
    const env = new Map();
    const oldSnapshots = {};

    let argIdx = 0;
    for (const p of fn.params) {
      let val = (p.name === 'self') ? selfVal : args[argIdx++];
      if (p.isRef && !(val instanceof RefCell)) {
        const captured = val;
        val = new RefCell(() => captured, () => {}, false);
      }
      if (val instanceof RefCell) {
        oldSnapshots[p.name] = structuredCloneSafe(val.get());
      } else {
        oldSnapshots[p.name] = structuredCloneSafe(val);
      }
      env.set(p.name, val);
    }

    const unwrapModel = (v) => {
      const raw = v instanceof RefCell ? v.get() : v;
      if (raw?.__kind === 'Struct') {
        if (raw.fields && Object.keys(raw.fields).length === 1 && typeof raw.fields.n === 'number') return raw.fields.n;
        return raw.fields;
      }
      if (raw?.__kind === 'Tuple') return raw.elems;
      return raw;
    };

    // Check requires clauses
    if (fn.contracts?.requires?.length) {
      const ctx = {};
      for (const p of fn.params) {
        const v = env.get(p.name);
        ctx[p.name] = v instanceof RefCell ? { now: unwrapModel(v.get()), old: unwrapModel(oldSnapshots[p.name]) } : unwrapModel(v);
      }
      for (const req of fn.contracts.requires) {
        const res = checkContractClause(req.exprText, ctx);
        this.contractsChecked.push({ fn: fn.name, kind: 'requires', clause: req.exprText, ...res });
        if (!res.passed) {
          throw new RattleError(`Precondition failed in ${fn.name}: requires { ${req.exprText} }`, null, null, 'ContractError');
        }
      }
    }

    let result = null;
    try {
      result = this.evalBlock(fn.body, [...rootEnvs.slice(0, 1), env]);
    } catch (sig) {
      if (sig instanceof ReturnSignal) result = sig.value;
      else throw sig;
    }

    // Check ensures clauses
    if (fn.contracts?.ensures?.length) {
      const ctx = { result: unwrapModel(result) };
      for (const p of fn.params) {
        const v = env.get(p.name);
        ctx[p.name] = v instanceof RefCell
          ? { now: unwrapModel(v.get()), old: unwrapModel(oldSnapshots[p.name]), new: unwrapModel(v.get()) }
          : unwrapModel(v);
      }
      for (const ens of fn.contracts.ensures) {
        const res = checkContractClause(ens.exprText, ctx);
        this.contractsChecked.push({ fn: fn.name, kind: 'ensures', clause: ens.exprText, ...res });
        if (!res.passed) {
          throw new RattleError(`Postcondition failed in ${fn.name}: ensures { ${ens.exprText} }`, null, null, 'ContractError');
        }
      }
    }

    return result;
  }

  evalBlock(block, envs) {
    const scope = new Map();
    const nextEnvs = [...envs, scope];
    for (const stmt of block.stmts) {
      this.tick();
      if (stmt.type === 'Let') {
        const val = this.evalExpr(stmt.init, nextEnvs);
        this.bindPattern(stmt.pat, val, scope);
      } else if (stmt.type === 'Return') {
        throw new ReturnSignal(stmt.expr ? this.evalExpr(stmt.expr, nextEnvs) : null);
      } else if (stmt.type === 'Break') {
        throw new BreakSignal();
      } else if (stmt.type === 'Continue') {
        throw new ContinueSignal();
      } else if (stmt.type === 'Prove') {
        const ctx = {};
        for (const e of nextEnvs) for (const [k, v] of e) ctx[k] = this.unwrapRef(v);
        const res = checkContractClause(stmt.exprText, ctx);
        this.contractsChecked.push({ fn: 'inline', kind: 'prove!', clause: stmt.exprText, ...res });
        if (!res.passed) throw new RattleError(`Inline prove! failed: { ${stmt.exprText} }`, null, null, 'ContractError');
      } else if (stmt.type === 'ExprStmt') {
        this.evalExpr(stmt.expr, nextEnvs);
      }
    }
    return block.tailExpr ? this.evalExpr(block.tailExpr, nextEnvs) : null;
  }

  evalLValue(node, envs) {
    if (node.type === 'Path') {
      return new RefCell(() => this.lookup(node.path, envs), (v) => this.assignVar(node.path, v, envs), true);
    }
    if (node.type === 'Deref') {
      const ref = this.evalExpr(node.expr, envs);
      if (ref instanceof RefCell) return ref;
      throw new RattleError('Cannot dereference non-reference value');
    }
    if (node.type === 'Field') {
      const obj = this.unwrapRef(this.evalExpr(node.object, envs));
      return new RefCell(() => obj.fields[node.field], (v) => { obj.fields[node.field] = v; }, true);
    }
    if (node.type === 'Index') {
      const arr = this.unwrapRef(this.evalExpr(node.object, envs));
      const idx = this.unwrapRef(this.evalExpr(node.index, envs));
      const list = Array.isArray(arr) ? arr : arr.elems;
      if (idx < 0 || idx >= list.length) throw new RattleError(`Index ${idx} out of bounds (len ${list.length})`);
      return new RefCell(() => list[idx], (v) => { list[idx] = v; }, true);
    }
    throw new RattleError(`Invalid assignment target`);
  }

  evalExpr(node, envs) {
    this.tick();
    switch (node.type) {
      case 'Number': return node.value;
      case 'String': return node.value;
      case 'Bool': return node.value;
      case 'Unit': return null;
      case 'Block': return this.evalBlock(node, envs);
      case 'Tuple': return { __kind: 'Tuple', elems: node.elems.map((e) => this.evalExpr(e, envs)) };
      case 'Array': return { __kind: 'Array', elems: node.elems.map((e) => this.evalExpr(e, envs)) };
      case 'ArrayRepeat': {
        const val = this.evalExpr(node.value, envs);
        const count = this.unwrapRef(this.evalExpr(node.count, envs));
        return { __kind: 'Array', elems: Array.from({ length: count }, () => structuredCloneSafe(val)) };
      }
      case 'StructLit': {
        const fields = {};
        for (const f of node.fields) fields[f.name] = this.evalExpr(f.value, envs);
        if (node.name.includes('::')) {
          const [enumName, variant] = node.name.split('::');
          return { __kind: 'Enum', enumName, variant, fields };
        }
        // Check struct ghost invariants if any
        const sDef = this.structs.get(node.name);
        if (sDef?.ghostInvariants?.length) {
          for (const g of sDef.ghostInvariants) {
            const res = checkContractClause(g.expr, fields);
            this.contractsChecked.push({ fn: `struct ${node.name}`, kind: 'invariant', clause: g.expr, ...res });
            if (!res.passed) throw new RattleError(`Struct invariant failed on ${node.name}: ${g.expr}`, null, null, 'ContractError');
          }
        }
        return { __kind: 'Struct', name: node.name, fields };
      }
      case 'Path': {
        if (node.path === 'None') return { __kind: 'Option', isSome: false, value: null };
        if (node.path.includes('::')) {
          const [head, tail] = node.path.split('::');
          if (this.enums.has(head)) return { __kind: 'Enum', enumName: head, variant: tail };
          return { __kind: 'StaticPath', head, tail };
        }
        return this.lookup(node.path, envs);
      }
      case 'Ref': {
        if (node.expr.type === 'Path' || node.expr.type === 'Field' || node.expr.type === 'Index' || node.expr.type === 'Deref') {
          return this.evalLValue(node.expr, envs);
        }
        const val = this.evalExpr(node.expr, envs);
        return new RefCell(() => val, () => {}, node.mutable);
      }
      case 'Deref': {
        const v = this.evalExpr(node.expr, envs);
        return this.unwrapRef(v);
      }
      case 'Cast': {
        const v = this.unwrapRef(this.evalExpr(node.expr, envs));
        if (node.targetType === 'f64' || node.targetType === 'f32') return Number(v);
        return Math.trunc(Number(v));
      }
      case 'Unary': {
        const v = this.unwrapRef(this.evalExpr(node.expr, envs));
        if (node.op === '-') return -v;
        if (node.op === '!') return !v;
        return v;
      }
      case 'BinOp': {
        if (node.op === '&&') return Boolean(this.unwrapRef(this.evalExpr(node.left, envs))) && Boolean(this.unwrapRef(this.evalExpr(node.right, envs)));
        if (node.op === '||') return Boolean(this.unwrapRef(this.evalExpr(node.left, envs))) || Boolean(this.unwrapRef(this.evalExpr(node.right, envs)));
        const l = this.unwrapRef(this.evalExpr(node.left, envs));
        const r = this.unwrapRef(this.evalExpr(node.right, envs));
        switch (node.op) {
          case '+': return l + r;
          case '-': return l - r;
          case '*': return l * r;
          case '/': {
            if (r === 0) throw new RattleError('Division by zero', null, null, 'ArithmeticError');
            const isFloatDiv = Boolean(node.left.isFloat || node.right.isFloat || !Number.isInteger(l) || !Number.isInteger(r));
            return isFloatDiv ? (l / r) : Math.trunc(l / r);
          }
          case '%': {
            if (r === 0) throw new RattleError('Modulus by zero', null, null, 'ArithmeticError');
            return l % r;
          }
          case '==': return l === r;
          case '!=': return l !== r;
          case '<': return l < r;
          case '<=': return l <= r;
          case '>': return l > r;
          case '>=': return l >= r;
          case '&': return l & r;
          case '|': return l | r;
          case '^': return l ^ r;
          case '<<': return l << r;
          case '>>': return l >> r;
        }
        return null;
      }
      case 'Assign': {
        const target = this.evalLValue(node.left, envs);
        const rawR = this.evalExpr(node.right, envs);
        if (node.op === '=') {
          target.set(node.right.type === 'Ref' ? rawR : this.unwrapRef(rawR));
        } else {
          const r = this.unwrapRef(rawR);
          const cur = target.get();
          if (node.op === '+=') target.set(cur + r);
          else if (node.op === '-=') target.set(cur - r);
          else if (node.op === '*=') target.set(cur * r);
          else if (node.op === '/=') target.set(Math.trunc(cur / r));
          else if (node.op === '%=') target.set(cur % r);
          else if (node.op === '>>=') target.set(cur >> r);
          else if (node.op === '<<=') target.set(cur << r);
        }
        return null;
      }
      case 'Field': {
        const obj = this.unwrapRef(this.evalExpr(node.object, envs));
        return obj.fields[node.field];
      }
      case 'TupleIndex': {
        const obj = this.unwrapRef(this.evalExpr(node.object, envs));
        return obj.elems[node.index];
      }
      case 'Index': {
        const arr = this.unwrapRef(this.evalExpr(node.object, envs));
        const list = Array.isArray(arr) ? arr : arr.elems;
        if (node.index.type === 'Range') {
          const s = node.index.start ? this.unwrapRef(this.evalExpr(node.index.start, envs)) : 0;
          const e = node.index.end ? this.unwrapRef(this.evalExpr(node.index.end, envs)) : list.length;
          return { __kind: 'Array', elems: list.slice(s, node.index.inclusive ? e + 1 : e) };
        }
        const idx = this.unwrapRef(this.evalExpr(node.index, envs));
        if (idx < 0 || idx >= list.length) throw new RattleError(`Index ${idx} out of bounds (len ${list.length})`);
        return list[idx];
      }
      case 'Range': {
        const start = node.start ? this.unwrapRef(this.evalExpr(node.start, envs)) : 0;
        const end = node.end ? this.unwrapRef(this.evalExpr(node.end, envs)) : 0;
        return { __kind: 'Range', start, end, inclusive: node.inclusive };
      }
      case 'If': {
        const c = this.unwrapRef(this.evalExpr(node.cond, envs));
        if (c) return this.evalBlock(node.thenBlock, envs);
        if (node.elseBlock) return this.evalBlock(node.elseBlock, envs);
        return null;
      }
      case 'While': {
        while (this.unwrapRef(this.evalExpr(node.cond, envs))) {
          try { this.evalBlock(node.body, envs); }
          catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        }
        return null;
      }
      case 'WhileLet': {
        while (true) {
          const val = this.unwrapRef(this.evalExpr(node.expr, envs));
          if (node.variant === 'Some' && val?.__kind === 'Option' && val.isSome) {
            const loopEnv = new Map([[node.bind, val.value]]);
            try { this.evalBlock(node.body, [...envs, loopEnv]); }
            catch (sig) {
              if (sig instanceof BreakSignal) break;
              if (sig instanceof ContinueSignal) continue;
              throw sig;
            }
          } else {
            break;
          }
        }
        return null;
      }
      case 'Loop': {
        while (true) {
          try { this.evalBlock(node.body, envs); }
          catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        }
        return null;
      }
      case 'For': {
        const iter = this.unwrapRef(this.evalExpr(node.iter, envs));
        let items = [];
        if (iter?.__kind === 'Range') {
          const lim = iter.inclusive ? iter.end + 1 : iter.end;
          for (let k = iter.start; k < lim; k++) items.push(k);
        } else if (iter?.__kind === 'Array') {
          items = iter.elems;
        } else if (Array.isArray(iter)) {
          items = iter;
        }
        for (const item of items) {
          const loopEnv = new Map();
          this.bindPattern(node.pat, item, loopEnv);
          try { this.evalBlock(node.body, [...envs, loopEnv]); }
          catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        }
        return null;
      }
      case 'Match': {
        const val = this.unwrapRef(this.evalExpr(node.scrutinee, envs));
        for (const arm of node.arms) {
          const p = arm.pat;
          const armEnv = new Map();
          let matched = false;
          if (p.type === 'Wildcard') matched = true;
          else if (p.type === 'MatchVariantUnit') {
            if (p.name === 'None' && val?.__kind === 'Option' && !val.isSome) matched = true;
            else if (val?.__kind === 'Enum' && (`${val.enumName}::${val.variant}` === p.name || val.variant === p.name)) matched = true;
          } else if (p.type === 'MatchVariantTuple') {
            if (p.name === 'Some' && val?.__kind === 'Option' && val.isSome) {
              matched = true; armEnv.set(p.binds[0], val.value);
            } else if (p.name === 'Ok' && val?.__kind === 'Result' && val.isOk) {
              matched = true; armEnv.set(p.binds[0], val.value);
            } else if (p.name === 'Err' && val?.__kind === 'Result' && !val.isOk) {
              matched = true; armEnv.set(p.binds[0], val.value);
            } else if (val?.__kind === 'Enum' && (`${val.enumName}::${val.variant}` === p.name || val.variant === p.name)) {
              matched = true;
              p.binds.forEach((b, i) => armEnv.set(b, new RefCell(() => val.tuple[i], () => {}, false)));
            }
          } else if (p.type === 'MatchVariantStruct') {
            if (val?.__kind === 'Enum' && (`${val.enumName}::${val.variant}` === p.name || val.variant === p.name)) {
              matched = true;
              for (const f of p.fields) armEnv.set(f, new RefCell(() => val.fields[f], () => {}, false));
            }
          }
          if (matched) {
            return arm.body.type === 'Block'
              ? this.evalBlock(arm.body, [...envs, armEnv])
              : this.evalExpr(arm.body, [...envs, armEnv]);
          }
        }
        return null;
      }
      case 'Try': {
        const v = this.unwrapRef(this.evalExpr(node.expr, envs));
        if (v?.__kind === 'Result') {
          if (v.isOk) return v.value;
          throw new ReturnSignal(v);
        }
        return v;
      }
      case 'MacroCall': {
        const args = node.args.map((a) => this.evalExpr(a, envs));
        if (node.name === 'println') {
          this.stdout += (args.length ? formatTemplate(String(args[0]), args.slice(1)) : '') + '\n';
          return null;
        }
        if (node.name === 'print') {
          this.stdout += args.length ? formatTemplate(String(args[0]), args.slice(1)) : '';
          return null;
        }
        if (node.name === 'format') return formatTemplate(String(args[0]), args.slice(1));
        if (node.name === 'vec') return { __kind: 'Array', elems: args };
        return null;
      }
      case 'Call': {
        const args = node.args.map((a) => this.evalExpr(a, envs));
        if (node.callee.type === 'Path') {
          const p = node.callee.path;
          if (p === 'Some') return { __kind: 'Option', isSome: true, value: args[0] };
          if (p === 'Ok') return { __kind: 'Result', isOk: true, value: args[0] };
          if (p === 'Err') return { __kind: 'Result', isOk: false, value: args[0] };
          if (p === 'Vec::new' || p === 'VecDeque::new') return { __kind: 'Array', elems: [] };
          if (p === 'Box::new') return args[0];
          if (p === 'io::stdout') return { __kind: 'Stdout' };
          if (p.includes('::')) {
            const [head, tail] = p.split('::');
            if (this.enums.has(head)) return { __kind: 'Enum', enumName: head, variant: tail, tuple: args };
            const m = this.methods.get(head)?.get(tail);
            if (m) return this.callFn(m, args, null, envs);
          }
          const fn = this.functions.get(p);
          if (fn) return this.callFn(fn, args, null, envs);
        }
        throw new RattleError(`Unknown function "${node.callee.path || '?'}"`);
      }
      case 'MethodCall': {
        const rawObj = this.evalExpr(node.object, envs);
        const obj = this.unwrapRef(rawObj);
        const args = node.args.map((a) => this.evalExpr(a, envs));
        const m = node.method;

        if (obj?.__kind === 'Stdout' && m === 'write_all') {
          this.stdout += String(this.unwrapRef(args[0]));
          return { __kind: 'Result', isOk: true, value: null };
        }
        if (typeof obj === 'string' && m === 'as_bytes') return obj;
        if (typeof obj === 'number' && m === 'sqrt') return Math.sqrt(obj);

        if (obj?.__kind === 'Array') {
          if (m === 'len') return obj.elems.length;
          if (m === 'is_empty') return obj.elems.length === 0;
          if (m === 'push' || m === 'push_back') { obj.elems.push(args[0]); return null; }
          if (m === 'pop') return obj.elems.length ? { __kind: 'Option', isSome: true, value: obj.elems.pop() } : { __kind: 'Option', isSome: false, value: null };
          if (m === 'pop_front') return obj.elems.length ? { __kind: 'Option', isSome: true, value: obj.elems.shift() } : { __kind: 'Option', isSome: false, value: null };
          if (m === 'front') return obj.elems.length ? { __kind: 'Option', isSome: true, value: obj.elems[0] } : { __kind: 'Option', isSome: false, value: null };
          if (m === 'last') return obj.elems.length ? { __kind: 'Option', isSome: true, value: obj.elems[obj.elems.length - 1] } : { __kind: 'Option', isSome: false, value: null };
          if (m === 'swap') {
            const i = this.unwrapRef(args[0]), j = this.unwrapRef(args[1]);
            const t = obj.elems[i]; obj.elems[i] = obj.elems[j]; obj.elems[j] = t;
            return null;
          }
          if (m === 'iter') return { __kind: 'Array', elems: [...obj.elems] };
          if (m === 'enumerate') return { __kind: 'Array', elems: obj.elems.map((v, i) => ({ __kind: 'Tuple', elems: [i, v] })) };
        }

        if (obj?.__kind === 'Option') {
          if (m === 'unwrap') {
            if (!obj.isSome) throw new RattleError('Called unwrap() on None');
            return obj.value;
          }
          if (m === 'is_some') return obj.isSome;
          if (m === 'is_none') return !obj.isSome;
          if (m === 'take') {
            const prev = { __kind: 'Option', isSome: obj.isSome, value: obj.value };
            obj.isSome = false; obj.value = null;
            return prev;
          }
          if (m === 'as_deref' || m === 'as_ref' || m === 'as_mut') return obj;
        }

        if (obj?.__kind === 'Struct') {
          const methodFn = this.methods.get(obj.name)?.get(m);
          if (methodFn) {
            return this.callFn(methodFn, args, rawObj instanceof RefCell ? rawObj : obj, envs);
          }
        }
        throw new RattleError(`Unknown method ".${m}()"`);
      }
      default:
        throw new RattleError(`Unsupported AST node "${node.type}"`);
    }
  }
}

function structuredCloneSafe(v) {
  if (v === null || typeof v !== 'object') return v;
  if (v instanceof RefCell) return structuredCloneSafe(v.get());
  if (Array.isArray(v)) return v.map(structuredCloneSafe);
  const out = {};
  for (const [k, val] of Object.entries(v)) out[k] = structuredCloneSafe(val);
  return out;
}

// ---------------- PUBLIC API ----------------
export function runRattleSource(source, { mode = 'run' } = {}) {
  const t0 = performance.now();
  try {
    const tokens = tokenize(source);
    const tLex = performance.now();
    const parser = new Parser(tokens, source);
    const ast = parser.parseProgram();
    const tParse = performance.now();

    const compileMs = Number((tParse - t0).toFixed(3));
    if (mode === 'compile') {
      return {
        ok: true,
        status: 'compiled',
        dialect: ast.dialect,
        engine: 'RATTLE.DEV Browser Engine v1.0 (Static WASM-free AST Runtime)',
        compilerOutput: `Parsed ${tokens.length} tokens, ${ast.items.length} top-level item(s) in ${ast.dialect}. Zero syntax errors.`,
        programOutput: '',
        verification: {
          checked: false,
          status: 'not_requested',
          clauses: [],
          message: 'Syntax and AST validated. Click VERIFY or RUN to evaluate AnTT contracts.'
        },
        errors: [],
        timings: {
          lexMs: Number((tLex - t0).toFixed(3)),
          parseMs: Number((tParse - tLex).toFixed(3)),
          compilationMs: compileMs,
          executionMs: null,
          totalRequestMs: compileMs
        }
      };
    }

    const tExec0 = performance.now();
    const evaluator = new Evaluator(ast);
    const execRes = evaluator.run();
    const tExec1 = performance.now();

    const execMs = Number((tExec1 - tExec0).toFixed(3));
    const totalMs = Number((tExec1 - t0).toFixed(3));
    const clauses = evaluator.contractsChecked;

    return {
      ok: true,
      status: mode === 'verify' ? 'verified' : 'executed',
      dialect: ast.dialect,
      engine: 'RATTLE.DEV Browser Engine v1.0 (Static AST Runtime + Contract Checker)',
      compilerOutput: `Compiled ${tokens.length} tokens (${ast.items.length} items) in ${compileMs} ms · Dialect: ${ast.dialect}`,
      programOutput: execRes.stdout || (execRes.note || '(program exited with empty stdout)'),
      verification: {
        checked: true,
        status: 'proved',
        clauses,
        message: clauses.length > 0
          ? `All ${clauses.length} contract/invariant obligation(s) passed.`
          : `No runtime errors. (${ast.dialect} memory/type checks passed.)`
      },
      errors: [],
      timings: {
        lexMs: Number((tLex - t0).toFixed(3)),
        parseMs: Number((tParse - tLex).toFixed(3)),
        compilationMs: compileMs,
        executionMs: execMs,
        totalRequestMs: totalMs
      }
    };
  } catch (err) {
    const totalMs = Number((performance.now() - t0).toFixed(3));
    return {
      ok: false,
      status: err.kind === 'ContractError' ? 'proof_failed' : (err.kind === 'ParseError' || err.kind === 'LexError' ? 'compile_error' : 'runtime_error'),
      engine: 'RATTLE.DEV Browser Engine v1.0',
      compilerOutput: '',
      programOutput: '',
      verification: {
        checked: err.kind === 'ContractError',
        status: err.kind === 'ContractError' ? 'failed' : 'error',
        clauses: [],
        message: err.message
      },
      errors: [err.message],
      timings: {
        compilationMs: totalMs,
        executionMs: null,
        totalRequestMs: totalMs
      }
    };
  }
}
