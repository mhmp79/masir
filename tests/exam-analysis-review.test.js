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
const coreJs = read('js/01-core.js');
const manifest = JSON.parse(read('manifest.json'));
const serviceWorker = read('sw.js');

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

test('first answer entry is on the page, then editing moves to a text button', () => {
  assert(/id="examAnswerEditBtn"[^>]*>ویرایش پاسخها<\/button>/.test(indexHtml), 'header button must have a text label');
  assert(!/exam-ov-icon-btn-answer/.test(indexHtml), 'no empty icon placeholder may remain in the header');
  assert(/examAnswerEditBtn[\s\S]*examSettingsBtn/.test(indexHtml), 'answer button must sit next to settings');
  assert(/id="enterExamAnswersBtn"/.test(examJs), 'first answer entry needs a visible page button');
  assert(/enterExamAnswersBtn'\)\.onclick=startExamAnswerMode/.test(examJs), 'page button must start answer mode');
  assert(/bindExamAnswerEditButton\(exam\)/.test(examJs), 'header button must be bound per exam');
  assert(/btn\.textContent=examAnswerMode\?'ذخیره پاسخها':'ویرایش پاسخها'/.test(examJs), 'header must show save while editing and edit afterwards');
  assert(/btn\.hidden=!hasAnswers&&!examAnswerMode/.test(examJs), 'header button stays hidden until answers exist');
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

test('release version is 0.9.505 including the offline cache name', () => {
  assert(coreJs.includes("const APP_VERSION = '0.9.505';"), 'app version must be bumped');
  assert.strictEqual(manifest.version, '0.9.505', 'manifest version must match');
  assert(serviceWorker.includes('konkur-shell-v0-9-505-r62'), 'cache must bust stale shells');
});

console.log('exam-analysis-review tests');
console.log(results.join('\n'));
if (process.exitCode) process.exit(process.exitCode);
