'use strict';
/* Regression checks for saving exam results from Persian-digit inputs.
   Run: node tests/exam-results-save.test.js */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const examJs = read('js/05-exam.js');
const coreJs = read('js/01-core.js');

function extractFunction(source, name) {
  const match = new RegExp(`function\\s+${name}\\s*\\(`).exec(source);
  if (!match) throw new Error(`function ${name} not found`);
  const parenStart = source.indexOf('(', match.index);
  let depth = 0, parenEnd = -1;
  for (let i = parenStart; i < source.length; i++) {
    if (source[i] === '(') depth++;
    else if (source[i] === ')') { depth--; if (depth === 0) { parenEnd = i; break; } }
  }
  const open = source.indexOf('{', parenEnd + 1);
  depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') { depth--; if (depth === 0) return source.slice(match.index, i + 1); }
  }
  throw new Error(`function ${name} has no closing brace`);
}

const results = [];
function test(name, fn) {
  try { fn(); results.push(`  ✓ ${name}`); }
  catch (error) { results.push(`  ✗ ${name}\n      ${error.message}`); process.exitCode = 1; }
}

const utilsContext = {};
vm.createContext(utilsContext);
vm.runInContext(read('js/00-utils.js'), utilsContext);
const readInt = utilsContext.__masirUtils.readInt;

test('Persian digits in numeric fields are parsed as numbers', () => {
  assert.strictEqual(readInt('۱۲', 0), 12);
  assert.strictEqual(readInt('۶۰۰۰', null), 6000);
  assert.strictEqual(readInt('', null), null);
});

test('exam results no longer parse inputs with unary +', () => {
  assert(!/\+v\.(correct|wrong|blank|taraz)/.test(examJs), 'subject fields must use readInt');
  assert(!/\+values\[sj\]\./.test(examJs), 'live percentage preview must use readInt');
  assert(!/\+result\.(correct|wrong|blank)/.test(examJs), 'mismatch check must use readInt');
  assert(!/\+t\b|\+p\b|\+rc\b|\+rr2\b/.test(examJs), 'taraz/rank fields must use readInt');
  assert(/readInt\(v\.correct,0\)/.test(examJs), 'saved correct counts must use readInt');
  assert(/readInt\(v\.taraz,null\)/.test(examJs), 'optional taraz must use readInt');
  assert(/readInt\(t,null\)/.test(examJs), 'total taraz must use readInt');
  assert(/readInt\(c,0\)/.test(coreJs), 'percentage helper must accept Persian digits');
  assert(/readInt\(d\.correct,0\)/.test(coreJs), 'exam totals must accept Persian digits');
  assert(!/c\+=\+d\.correct/.test(coreJs), 'totals must not use unary +');
});

test('mismatch warnings understand Persian digit result strings', () => {
  const ctx = {
    readInt,
    fa: String,
    examAnswerCountsBySubject: () => ({ ریاضی: { total: 20, answered: 20, correct: 12, wrong: 3, blank: 5 } })
  };
  vm.createContext(ctx);
  vm.runInContext(extractFunction(examJs, 'examAnswerResultMismatches'), ctx);

  assert.strictEqual(ctx.examAnswerResultMismatches({}, { ریاضی: { correct: '۱۲', wrong: '۳', blank: '۵' } }).length, 0);
  assert.strictEqual(ctx.examAnswerResultMismatches({}, { ریاضی: { correct: '۱۱', wrong: '۳', blank: '۵' } }).length, 1);
});

console.log('exam-results-save tests');
console.log(results.join('\n'));
if (process.exitCode) process.exit(process.exitCode);
