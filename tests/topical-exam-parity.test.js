'use strict';
/* Regression tests for topical exam answer entry, notes and output rules.
   Run: node tests/topical-exam-parity.test.js */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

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
  throw new Error(`unterminated function ${name}`);
}

function loadFunctions(file, names, globals) {
  const source = read(file);
  const sandbox = Object.assign({ Math, JSON, Set, Map, Number, String, Array, Object, Date }, globals || {});
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  names.forEach(name => vm.runInContext(extractFunction(source, name), sandbox));
  return sandbox;
}

const results = [];
function test(name, fn) {
  try { fn(); results.push(`  ✓ ${name}`); }
  catch (error) { results.push(`  ✗ ${name}\n      ${error.message}`); process.exitCode = 1; }
}

const utilsSandbox = { Math, JSON, Set, Map, Number, String, Array, Object, Date };
utilsSandbox.globalThis = utilsSandbox;
vm.createContext(utilsSandbox);
vm.runInContext(read('js/00-utils.js'), utilsSandbox);
const readInt = utilsSandbox.__masirUtils.readInt;

const state = {
  subjects: [{ name: 'فیزیک', type: 'specialized', color: '#fff' }],
  exams: []
};

test('normalization repairs topical subject scope and drops stale taraz/rank', () => {
  const core = loadFunctions('js/01-core.js', ['normalizeExam'], {
    uid: () => 'new-id', TODAY_KEY: 'today', normalizeQuestion: (q) => q,
    readInt: (value, fallback = 0) => {
      const n = Number(String(value == null ? '' : value).replace(/[^0-9.\-]/g, ''));
      return Number.isFinite(n) ? Math.trunc(n) : fallback;
    },
    state
  });
  const exam = core.normalizeExam({
    id: 't1', kind: 'topical', name: 'مبحثی', includedSubjects: [],
    subjects: { 'فیزیک': { correct: 1, wrong: 0, blank: 0 } },
    questions: [{ subject: 'فیزیک' }],
    totalTaraz: 6000, rank: 123, rankCountry: 45, rankRegion: 9, participants: 1000
  });
  assert(exam.includedSubjects.includes('فیزیک'), 'saved subjects must restore answer-sheet scope');
  assert.strictEqual(exam.totalTaraz, null);
  assert.strictEqual(exam.rank, null);
  assert.strictEqual(exam.rankCountry, null);
  assert.strictEqual(exam.rankRegion, null);
  assert.strictEqual(exam.participants, null);
});

test('topical questions use the same answer-sheet scope as their subjects', () => {
  const core = loadFunctions('js/01-core.js', ['examSubjectNames', 'getSortedQuestions'], {
    state, specializedSubjectNames: () => ['فیزیک']
  });
  const exam = {
    kind: 'topical', includedSubjects: [], subjects: null,
    questions: [{ id: 'q1', subject: 'فیزیک', number: 1, status: 'wrong' }]
  };
  assert.strictEqual(core.getSortedQuestions(exam).length, 1, 'question must remain enterable/correctable');
});

test('answer-derived topical results rebuild scope and clear taraz/rank', () => {
  const core = loadFunctions('js/01-core.js', ['examSubjectNames'], {
    state, specializedSubjectNames: () => ['فیزیک']
  });
  const examHelpers = loadFunctions('js/05-exam.js', ['syncExamResultsFromAnswers'], {
    state,
    examSubjectNames: core.examSubjectNames,
    examAnswerCountsBySubject: () => ({ 'فیزیک': { total: 2, answered: 2, correct: 1, wrong: 1, blank: 0 } })
  });
  const exam = {
    kind: 'topical', includedSubjects: [], subjectOrder: [], hasResults: false,
    totalTaraz: 6200, rank: 321, rankCountry: 12, rankRegion: 3, participants: 900
  };
  examHelpers.syncExamResultsFromAnswers(exam);
  assert.strictEqual(exam.hasResults, true);
  assert.deepStrictEqual(Array.from(exam.includedSubjects), ['فیزیک']);
  assert.deepStrictEqual(Array.from(exam.subjectOrder), ['فیزیک']);
  assert.strictEqual(exam.subjects['فیزیک'].taraz, null);
  assert.strictEqual(exam.totalTaraz, null);
  assert.strictEqual(exam.rank, null);
});

const renderGlobals = {
  state,
  parseKey: () => ({ jd: 1, jm: 1 }),
  jdnFromKey: () => 1,
  fa: (v) => String(v),
  esc: (v) => String(v),
  DOW: ['Yu'], MONTHS: ['فروردین'], dowIndex: () => 0,
  examTotals: () => ({ c: 1, w: 0, b: 0, t: 1, pctNeg: 100, pctRaw: 100 }),
  examPctFromCounts: () => 100,
  examSubjectNames: () => ['فیزیک'],
  subjColor: () => '#fff',
  readInt
};

const topicalExam = {
  id: 't1', name: 'مبحثی', kind: 'topical', date: 'today', hasResults: true,
  includedSubjects: ['فیزیک'], subjectOrder: ['فیزیک'],
  subjects: { 'فیزیک': { correct: 1, wrong: 0, blank: 0, taraz: null } },
  totalTaraz: null, rank: null, rankCountry: null, rankRegion: null, participants: null
};

test('topical comparison table omits taraz and rank columns', () => {
  const examSource = loadFunctions('js/05-exam.js', ['renderExamListTable'], renderGlobals);
  const html = examSource.renderExamListTable([topicalExam]);
  assert(html.includes('آزمون‌های مبحثی'));
  assert(!html.includes('تراز'), 'topical output must not mention taraz');
  assert(!html.includes('رتبه'), 'topical output must not mention rank');
});

test('topical comparison detail cards omit taraz column', () => {
  const examSource = loadFunctions('js/05-exam.js', ['renderExamDetailsHTML'], renderGlobals);
  const html = examSource.renderExamDetailsHTML([topicalExam]);
  assert(html.includes('فیزیک'));
  assert(!html.includes('تراز'), 'topical details must not mention taraz');
});

test('topical-only comparison summary uses percentages, not taraz/rank', () => {
  const body = { innerHTML: '', querySelectorAll: () => [] };
  const exportButton = {};
  const sandbox = loadFunctions('js/05-exam.js', ['renderExamCompare'], Object.assign({}, renderGlobals, {
    document: {
      getElementById: (id) => id === 'examCompareBody' ? body : exportButton
    },
    getExamChartData: () => [topicalExam],
    examsWithTaraz: () => [],
    exportExamCompareImage: () => {},
    renderExamDetailsHTML: () => '<div></div>',
    renderExamListTable: () => '<div></div>',
    renderExamPercentChartSVG: () => '<svg></svg>'
  }));
  sandbox.renderExamCompare();
  assert(body.innerHTML.includes('درصد اول'));
  assert(!body.innerHTML.includes('تراز'));
  assert(!body.innerHTML.includes('رتبه'));
  assert.strictEqual(typeof exportButton.onclick, 'function');
});

test('per-exam notes stay available to both exam kinds', () => {
  const source = read('js/05-exam.js');
  const analysis = /function\s+renderExamAnalysisTab\s*\([\s\S]*?\n\}/.exec(source);
  assert(analysis, 'analysis tab renderer must exist');
  assert(/renderExamNotesTab\(exam,analysisBody\)/.test(analysis[0]));
  assert(!/kind\s*===\s*'topical'/.test(analysis[0]), 'analysis tab must not exclude topical exams');
});

test('global analysis still includes topical exam questions', () => {
  const source = read('js/05-exam.js');
  assert(/exam\.kind==='topical'\?new Set\(examSubjectNames\(exam\)\)/.test(source));
});

console.log('topical exam parity regression tests:');
results.forEach(line => console.log(line));
