'use strict';
/* Regression tests for half-space input behavior and exam-time activity.
   Run: node tests/exam-time-activity.test.js */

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

function fakeInput(value, start, end) {
  return {
    tagName: 'INPUT', type: 'text', dir: 'rtl', dataset: {},
    classList: { contains: () => false },
    readOnly: false, disabled: false,
    value, selectionStart: start, selectionEnd: end,
    setSelectionRange(s, e) { this.selectionStart = s; this.selectionEnd = e; },
    setRangeText(text, s, e) {
      this.value = this.value.slice(0, s) + text + this.value.slice(e);
      this.selectionStart = this.selectionEnd = s + text.length;
    },
    dispatchEvent() {}
  };
}

/* The utils file contains regex literals with braces, so evaluate its pure
   top-level section instead of extracting functions one by one. */
function loadUtils() {
  const source = read('js/00-utils.js');
  const cut = source.indexOf("if (typeof document !== 'undefined')");
  const sandbox = { Math, JSON, Set, Map, Number, String, Array, Object, Date, console };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(source.slice(0, cut < 0 ? source.length : cut), sandbox);
  return sandbox;
}
const utils = loadUtils();

test('typing does not insert a half-space', () => {
  const input = fakeInput('می ', 3, 3);
  utils.handlePersianTextInput({ target: input });
  assert.strictEqual(input.value, 'می ');
  const input2 = fakeInput('می کنم', 6, 6);
  utils.handlePersianTextInput({ target: input2 });
  assert.strictEqual(input2.value, 'می کنم');
});

test('pasting does convert a half-space', () => {
  const input = fakeInput('', 0, 0);
  let prevented = false;
  utils.handleHalfSpacePaste({
    target: input,
    clipboardData: { getData: () => 'می کنم' },
    preventDefault() { prevented = true; }
  });
  assert.strictEqual(input.value, 'می\u200cکنم');
  assert.strictEqual(prevented, true);
});

test('explicit shortcut converts a half-space', () => {
  const input = fakeInput('می کنم', 6, 6);
  utils.handleHalfSpaceShortcut({
    target: input, ctrlKey: true, altKey: false, metaKey: false, code: 'Space', key: ' ', preventDefault() {}
  });
  assert.strictEqual(input.value, 'می کنم');
  utils.handleHalfSpaceShortcut({
    target: input, ctrlKey: true, altKey: true, metaKey: false, code: 'Space', key: ' ', preventDefault() {}
  });
  assert.strictEqual(input.value, 'می\u200cکنم');
});

test('exam and analysis time are counted once their day arrives', () => {
  const core = loadFunctions('js/01-core.js', ['examAnalysisMinutes', 'countedActivities'], {
    state: {
      activities: [{ id: 'a1', date: 'today', minutes: 60, subject: 'فیزیک' }],
      exams: [
        { id: 'e1', date: 'today', startMin: 480, endMin: 660, analysisMin: 45, hasResults: false },
        { id: 'e2', date: 'future', startMin: 480, endMin: 660, hasResults: false }
      ],
      settings: { examName: 'آزمون' }
    },
    readInt: utils.readInt,
    EXAM_SUBJECT: 'آزمون',
    jdnFromKey: (key) => key === 'today' ? 100 : 101,
    TODAY_JDN: 100
  });
  const acts = core.countedActivities(['today', 'future']);
  const examAct = acts.find(a => a.id === 'exam-e1');
  const analysisAct = acts.find(a => a.id === 'analysis-e1');
  assert(examAct, 'today exam should be present');
  assert.strictEqual(examAct.minutes, 180);
  assert(analysisAct, 'analysis must be a separate activity');
  assert.strictEqual(analysisAct.minutes, 45);
  assert.strictEqual(analysisAct.topic, 'تحلیل آزمون');
  assert.strictEqual(analysisAct.examId, 'e1');
  assert.strictEqual(analysisAct.subject, 'آزمون', 'analysis stays inside the exam aggregate');
  assert.strictEqual(acts.filter(a => a.subject === 'آزمون').reduce((s, a) => s + a.minutes, 0), 225);
  assert(!acts.some(a => a.id === 'exam-e2' || a.id === 'analysis-e2'), 'future exam must not inflate activity');
});

test('exam time editor is wired into settings, timeline and activity list', () => {
  const examSource = read('js/05-exam.js');
  const planSource = read('js/03-plan.js');
  const activitySource = read('js/04-activity.js');
  assert(/function\s+openExamTimeModal\s*\(/.test(examSource));
  assert(/exam\.startMin\s*=\s*newStart/.test(examSource));
  assert(/exam\.endMin\s*=\s*newEnd/.test(examSource));
  assert(/openExamTimeModal\(el\.dataset\.examId\)/.test(planSource));
  assert(/data-exam-activity/.test(activitySource));
});

test('analysis time has its own editor from quick start and the activity list', () => {
  const examSource = read('js/05-exam.js');
  const activitySource = read('js/04-activity.js');
  const sqlSource = read('js/13-sql-api.js');
  const migration = read('server/sql/004_exam_time.sql');
  assert(/function\s+openExamAnalysisTimeModal\s*\(/.test(examSource));
  assert(/exam\.analysisMin\s*=\s*minutes/.test(examSource));
  assert(/id="etAnalysisTime"/.test(examSource));
  assert(/data-exam-analysis=/.test(activitySource));
  assert(/openExamAnalysisTimeModal\(analysisItem\.dataset\.examAnalysisActivity/.test(activitySource));
  assert(/analysisMin: 'analysis_min'/.test(sqlSource));
  assert(/ADD COLUMN IF NOT EXISTS analysis_min/.test(migration));
  const reportsSource = read('js/09-reports.js');
  const dashboardSource = read('js/02-dashboard.js');
  assert(/analysisTime/.test(reportsSource), 'weekly table and PNG must track analysis time');
  assert(/📝 تحلیل /.test(reportsSource), 'weekly outputs must label analysis time');
  assert(/analysisMin/.test(dashboardSource), 'dashboard report data must expose analysis time');
  assert(/تحلیل \$\{hmTotalStr\(g\.analysisMin\)\}/.test(dashboardSource), 'dashboard PNG must print analysis time separately');
});

console.log('exam-time / half-space regression tests:');
results.forEach(line => console.log(line));
