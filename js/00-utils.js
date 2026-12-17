'use strict';

/* ============================================================
   UTILS — shared pure helpers
   نسخه ۱.۰.۰ — digit conversion + string similarity
   ============================================================ */

const FA_DIGITS_MAP = '۰۱۲۳۴۵۶۷۸۹';
const EN_DIGIT_RE = /[0-9]/g;
const FA_DIGIT_RE = /[۰-۹]/g;
const ANY_LOCAL_DIGIT_RE = /[۰-۹٠-٩]/g;

/** Convert every ASCII digit in a string to its Persian/Farsi glyph. */
function toFaDigits(value) {
  return String(value == null ? '' : value).replace(EN_DIGIT_RE, (d) => FA_DIGITS_MAP[+d]);
}

/** Convert every Persian/Farsi digit in a string to its ASCII digit. */
function toEnDigits(value) {
  return String(value == null ? '' : value).replace(ANY_LOCAL_DIGIT_RE, (d) =>
    String(d.charCodeAt(0) >= 0x06F0 ? FA_DIGITS_MAP.indexOf(d) : d.charCodeAt(0) - 0x0660)
  );
}

/** Levenshtein edit distance (case-sensitive by design; callers normalize). */
function levenshtein(a, b) {
  const left = String(a == null ? '' : a);
  const right = String(b == null ? '' : b);
  if (left === right) return 0;
  if (!left.length) return right.length;
  if (!right.length) return left.length;
  let previous = Array.from({ length: right.length + 1 }, (_, i) => i);
  for (let i = 1; i <= left.length; i++) {
    const current = [i];
    for (let j = 1; j <= right.length; j++) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + cost
      );
    }
    previous = current;
  }
  return previous[right.length];
}

/** Jaccard similarity over a token list/string. */
function jaccard(a, b) {
  const tokens = (value) => new Set(
    String(value == null ? '' : value)
      .split(/[\s,،_/\-]+/)
      .map((token) => token.trim())
      .filter(Boolean)
  );
  const left = tokens(a);
  const right = tokens(b);
  if (!left.size && !right.size) return 1;
  if (!left.size || !right.size) return 0;
  let intersection = 0;
  left.forEach((token) => { if (right.has(token)) intersection++; });
  const union = left.size + right.size - intersection;
  return union ? intersection / union : 0;
}

/* ---------- FEAT-7: question-type similarity / auto-group ---------- */
function normalizeTypeLabel(label) {
  return String(label == null ? '' : label)
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS_MAP.indexOf(d)))
    .replace(/[\u064B-\u065F\u0640]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function questionTypeSimilarity(a, b) {
  const left = normalizeTypeLabel(a);
  const right = normalizeTypeLabel(b);
  if (!left || !right) return 0;
  if (left === right) return 1;
  const maxLen = Math.max(left.length, right.length);
  const editScore = 1 - levenshtein(left, right) / maxLen;
  const tokenScore = jaccard(left, right);
  return Math.max(editScore, tokenScore);
}

/* FEAT-7 thresholds: at least two similar types, and the suggested cluster
   must cover at least 30% of the subject's question types. */
function suggestQuestionTypeGroups(types, options) {
  const opts = options || {};
  const threshold = opts.threshold == null ? 0.65 : +opts.threshold;
  const minCount = opts.minCount == null ? 2 : +opts.minCount;
  const minShare = opts.minShare == null ? 0.3 : +opts.minShare;
  const list = (types || []).filter(Boolean).map((type, index) => ({
    type, index, label: type.label != null ? type.label : String(type)
  }));
  if (list.length < minCount) return [];
  const parent = list.map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[rb] = ra; };
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      if (questionTypeSimilarity(list[i].label, list[j].label) >= threshold) union(i, j);
    }
  }
  const clusters = new Map();
  list.forEach((item, i) => {
    const root = find(i);
    if (!clusters.has(root)) clusters.set(root, []);
    clusters.get(root).push(item);
  });
  return [...clusters.values()]
    .filter((members) => members.length >= minCount && members.length / list.length >= minShare)
    .map((members) => ({
      members,
      count: members.length,
      share: members.length / list.length,
      score: members.slice(1).reduce((sum, member) =>
        sum + questionTypeSimilarity(members[0].label, member.label), 0) / (members.length - 1)
    }))
    .sort((a, b) => b.score - a.score || b.count - a.count);
}

/* ---------- FEAT-5: delegated numeric input normalization ----------
   Numeric fields are text inputs so Persian/English digits can be typed.
   Digits are normalized to Persian glyphs for display (keeping caret stable),
   while readNum/readInt convert back to numbers for logic/storage. */
function normalizeNumericInputValue(value, caretStart, caretEnd) {
  const converted = toEnDigits(value).replace(/\u066B/g, '.');
  const start = caretStart == null ? converted.length : +caretStart;
  const end = caretEnd == null ? start : +caretEnd;
  let clean = '';
  let removedBeforeStart = 0;
  let removedBeforeEnd = 0;
  for (let i = 0; i < converted.length; i++) {
    const char = converted[i];
    if (/[0-9.\-]/.test(char)) clean += toFaDigits(char);
    else {
      if (i < start) removedBeforeStart++;
      if (i < end) removedBeforeEnd++;
    }
  }
  return { value: clean, removed: removedBeforeStart, removedEnd: removedBeforeEnd };
}

function handleNumericInput(event) {
  const input = event && event.target;
  if (!input || !input.classList || !input.classList.contains('num-input')) return;
  if (typeof input.selectionStart !== 'number') return;
  const start = input.selectionStart;
  const end = input.selectionEnd;
  const normalized = normalizeNumericInputValue(input.value, start, end);
  if (normalized.value === input.value) return;
  input.value = normalized.value;
  const preservedStart = Math.max(0, start - normalized.removed);
  const preservedEnd = Math.max(preservedStart, end - normalized.removedEnd);
  try { input.setSelectionRange(preservedStart, preservedEnd); } catch (_) {}
}

function readNum(value, fallback=0){
  const s = toEnDigits(String(value == null ? '' : value)).replace(/[^0-9.\-]/g,'').trim();
  if(s===''||s==='-'||s==='.'||s==='-.') return fallback;
  const n = Number(s);
  return Number.isFinite(n) ? n : fallback;
}
function readInt(value, fallback=0){
  const n = readNum(value, NaN);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

/* ---------- Half-space (nim-fasele) support for text inputs ----------
   Half-space is applied only when text is pasted, or when the user explicitly
   presses Ctrl+Alt+Space inside a Persian text field. It is never inserted
   automatically while typing. */
const HALFSPACE_PREFIXES = ['می','نمی','بی','پیش','باز','بر','در','فرو','فرا','هم','نا','غیر','کم','پر'];
function applyHalfSpace(value){
  if(!value || value.indexOf(' ') === -1) return value;
  let out = String(value);
  // prefix + space + Persian letter => prefix + ZWNJ
  for(const p of HALFSPACE_PREFIXES){
    const re = new RegExp('(^|[\\s\\(\\[\\{«"\\u200C])(' + p + ') ', 'g');
    out = out.replace(re, '$1$2\u200C');
  }
  // common verbal suffix patterns: " می کنم" style already covered by prefix rule
  // "ها " before certain suffixes: "ها ی" / "ها یی" -> "ها‌ی/ها‌یی"
  out = out.replace(/(\u0647\u0627) (\u06CC\u06CC?)(?=[\s\.\u060C\u061F!\?]|$)/g, '$1\u200C$2');
  // "تر ین" -> "تر‌ین" (comparative/superlative common typo fix)
  out = out.replace(/(\u062A\u0631) (\u06CC\u0646)(?=[\s\.\u060C\u061F!\?]|$)/g, '$1\u200C$2');
  return out;
}
function normalizeTextFieldDigits(value){
  // Convert Latin/Arabic-Indic digits to Persian digits for Persian text inputs.
  // 1:1 char mapping keeps caret position stable.
  return String(value == null ? '' : value).replace(/[0-9\u0660-\u0669]/g, (ch) => {
    if (ch >= '0' && ch <= '9') return FA_DIGITS_MAP[+ch];
    const code = ch.charCodeAt(0) - 0x0660;
    return (code >= 0 && code <= 9) ? FA_DIGITS_MAP[code] : ch;
  });
}

function isHalfSpaceField(input){
  if(!input) return false;
  const tag = (input.tagName||'').toLowerCase();
  if(tag !== 'input' && tag !== 'textarea') return false;
  if(tag === 'input'){
    const type = (input.type||'text').toLowerCase();
    if(['number','date','time','email','password','url','tel','checkbox','radio','file','range','color','month','week','datetime-local'].includes(type)) return false;
    if(input.classList && input.classList.contains('num-input')) return false;
  }
  if(input.dir === 'ltr' || input.dataset.noHalfspace === '1' || input.dataset.noFaDigits === '1') return false;
  if(input.readOnly || input.disabled) return false;
  return typeof input.selectionStart === 'number';
}

function setFieldValuePreservingSelection(input,value,start,end){
  input.value = value;
  try { input.setSelectionRange(start,end); } catch(_){}
}

function convertHalfSpaceText(value){
  return applyHalfSpace(normalizeTextFieldDigits(value));
}

/* Typing only normalizes digits. Half-space is left exactly as the user typed it. */
function handlePersianTextInput(event){
  const input = event && event.target;
  if(!isHalfSpaceField(input)) return;
  const val = input.value;
  if(!val) return;
  const next = normalizeTextFieldDigits(val);
  if(next === val) return;
  setFieldValuePreservingSelection(input,next,input.selectionStart,input.selectionEnd);
}

/* Pasting is an explicit user action, so pasted text may be converted. */
function handleHalfSpacePaste(event){
  const input = event && event.target;
  if(!isHalfSpaceField(input)) return;
  const clipboard = event.clipboardData;
  const text = clipboard && typeof clipboard.getData === 'function' ? clipboard.getData('text') : '';
  if(!text) return;
  const next = convertHalfSpaceText(text);
  if(next === text) return;
  event.preventDefault();
  const start = input.selectionStart;
  const end = input.selectionEnd;
  if(typeof input.setRangeText === 'function'){
    input.setRangeText(next,start,end,'end');
  }else{
    const pos = start + next.length;
    setFieldValuePreservingSelection(input,input.value.slice(0,start)+next+input.value.slice(end),pos,pos);
  }
  try { input.dispatchEvent(new Event('input',{bubbles:true})); } catch(_){}
}

/* Explicit opt-in: Ctrl+Alt+Space converts the active Persian text field. */
function handleHalfSpaceShortcut(event){
  if(!(event && (event.ctrlKey||event.metaKey) && event.altKey &&
       (event.code === 'Space' || event.key === ' '))) return;
  const input = event.target;
  if(!isHalfSpaceField(input)) return;
  event.preventDefault();
  const val = input.value;
  if(!val) return;
  const next = convertHalfSpaceText(val);
  if(next === val) return;
  setFieldValuePreservingSelection(input,next,input.selectionStart,input.selectionEnd);
  try { input.dispatchEvent(new Event('input',{bubbles:true})); } catch(_){}
  try { if(typeof toast === 'function') toast('نیم\u200Cفاصله اعمال شد'); } catch(_){}
}

function normalizeAllNumInputs(root){
  const scope = root && root.querySelectorAll ? root : document;
  scope.querySelectorAll('.num-input').forEach(input=>{
    if(!input || typeof input.value !== 'string') return;
    const v = input.value;
    if(!v) return;
    const normalized = normalizeNumericInputValue(v, v.length, v.length);
    if(normalized.value !== v) input.value = normalized.value;
  });
}

if (typeof document !== 'undefined') {
  document.addEventListener('input', handleNumericInput, true);
  document.addEventListener('change', handleNumericInput, true);
  document.addEventListener('input', handlePersianTextInput, true);
  document.addEventListener('paste', handleHalfSpacePaste, true);
  document.addEventListener('keydown', handleHalfSpaceShortcut, true);
  // Normalize pre-filled numeric inputs (rendered with English digits) to Persian digits.
  const _normObs = () => normalizeAllNumInputs(document);
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _normObs);
  else _normObs();
  new MutationObserver((mutations)=>{
    for(const m of mutations){
      if(m.type === 'childList'){
        m.addedNodes.forEach(node=>{
          if(!node || node.nodeType!==1) return;
          if(node.classList && node.classList.contains('num-input')) {
            const v=node.value; if(v){ const n=normalizeNumericInputValue(v,v.length,v.length); if(n.value!==v) node.value=n.value; }
          }
          if(node.querySelectorAll) normalizeAllNumInputs(node);
        });
      }
    }
  }).observe(document.documentElement, {childList:true, subtree:true});
}

/* Test/debug hook: harmless in the browser, useful for node-based checks. */
if (typeof globalThis !== 'undefined') {
  globalThis.__masirUtils = {
    toFaDigits, toEnDigits, levenshtein, jaccard,
    normalizeTypeLabel, questionTypeSimilarity, suggestQuestionTypeGroups,
    normalizeNumericInputValue, readNum, readInt, applyHalfSpace
  };
  globalThis.readNum = readNum;
  globalThis.readInt = readInt;
  globalThis.applyHalfSpace = applyHalfSpace;
}
