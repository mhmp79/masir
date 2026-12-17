'use strict';
/* Regression checks for the exam-analysis review workflow.
   Run: node tests/exam-analysis-review.test.js */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const examJs = read('js/05-exam.js');
const examCss = read('css/09-exam.css');
const indexHtml = read('index.html');

const results = [];
function test(name, fn) {
  try { fn(); results.push(`  ✓ ${name}`); }
  catch (error) { results.push(`  ✗ ${name}\n      ${error.message}`); process.exitCode = 1; }
}

test('analysis cards expose an edit button instead of a whole-card click', () => {
  assert(/class="ac-edit-btn" data-edit-qid=/.test(examJs), 'edit button must carry question + exam ids');
  assert(!/role="button" tabindex="0"/.test(examJs), 'card itself must not act as a button');
  assert(!/card\.onclick=/.test(examJs), 'card click must not open the editor');
  assert(/querySelectorAll\('\[data-edit-qid\]'\)/.test(examJs), 'edit buttons must be bound explicitly');
});

test('global analysis renders a bounded first page with a show-more control', () => {
  assert(/const GA_PAGE_SIZE=\d+/.test(examJs), 'page size must be defined');
  assert(/qs\.slice\(0,gaVisibleCount\)/.test(examJs), 'only a page of cards may be rendered initially');
  assert(/data-ga-more/.test(examJs), 'a show-more control must be available');
});

test('answer editing is an icon button beside the exam settings button', () => {
  assert(/id="examAnswerEditBtn"/.test(indexHtml), 'header answer button must exist');
  assert(/examAnswerEditBtn[\s\S]*examSettingsBtn/.test(indexHtml), 'answer button must sit next to settings');
  assert(/bindExamAnswerEditButton\(exam\)/.test(examJs), 'header button must be bound per exam');
  assert(!/id="examAnswerModeBtn"/.test(examJs), 'large in-body answer button must be gone');
});

test('typography keeps topic smaller than the note text', () => {
  const topicSize = /\.ac-topic-main\{font-size:(\d+(?:\.\d+)?)px/.exec(examCss);
  const noteSize = /\.ac-note-main\{\s*font-size:(\d+(?:\.\d+)?)px/.exec(examCss);
  assert(topicSize && noteSize, 'both typography rules must exist');
  assert(Number(noteSize[1]) > Number(topicSize[1]), 'note text must be larger than the topic title');
  assert(Number(noteSize[1]) <= 13.5, 'note text must stay readable but not oversized');
});

test('long lists opt out of offscreen rendering work', () => {
  assert(/\.analysis-card\s*\{[\s\S]*?content-visibility:\s*auto/.test(examCss), 'analysis cards must use content-visibility');
  assert(/contain-intrinsic-size/.test(examCss), 'containers need an intrinsic size to avoid scroll jumps');
});

test('answer entry updates only the changed row', () => {
  assert(/const refreshInputState=\(changed,all\)=>/.test(examJs), 'refresh helper must accept a changed question');
  assert(/rowsToUpdate/.test(examJs), 'row updates must be limited');
  assert(/refreshInputState\(question\)/.test(examJs), 'single answers must pass the changed question');
});

test('breakpoint changes resync exam panels without a reload', () => {
  assert(/matchMedia\('\(max-width:767px\)'\)/.test(examJs), 'mobile breakpoint must be observed');
  assert(/addEventListener\('change',sync\)/.test(examJs), 'breakpoint changes must trigger the resync');
  assert(/renderExamOverlay\(\);\s*return;/.test(examJs), 'an open exam overlay must be repainted');
});

console.log('exam-analysis-review tests');
console.log(results.join('\n'));
if (process.exitCode) process.exit(process.exitCode);
