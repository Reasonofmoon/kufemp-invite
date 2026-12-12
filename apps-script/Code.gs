/**
 * KU-FEMP 27th cohort invitation - form backend (Google Apps Script web app).
 * Saves each submission to a Sheet and notifies the staff by email.
 * Notification recipients live ONLY in this file (never in the front-end).
 */

var DEFAULT_NOTIFY_EMAILS = ['soundfury37@gmail.com', 'jinsimcj@gmail.com'];
var NOTIFY_PROPERTY_KEY = 'NOTIFY_EMAIL';
var SHEET_NAMES = { apply: '입학지원사전접수', consult: '1:1입학상담' };
var HEADERS = [
  '접수일시', '접수번호', '신청구분', '성명', '소속·직위', '연락처',
  '이메일', '관심영역', '문의사항', '입학구분', '개인정보동의', '처리상태'
];
var DUPLICATE_WINDOW_SECONDS = 60;
var LOCK_WAIT_MS = 10000;
var MAX_LEN = { name: 60, org: 120, phone: 30, email: 120, interest: 120, note: 1000, passCode: 40 };
var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------- pure functions ----------

function sanitizeCell(value, maxLen) {
  var text = String(value === undefined || value === null ? '' : value).trim();
  if (text.length > maxLen) text = text.slice(0, maxLen);
  return text;
}

/** Neutralise spreadsheet formula injection. Apply to sheet cells only (not mail text). */
function neutralizeFormula(text) {
  return /^[=+\-@\t\r]/.test(text) ? "'" + text : text;
}

function validatePayload(data) {
  if (!data || typeof data !== 'object') return { ok: false, error: 'invalid_payload' };
  if (data.type !== 'apply' && data.type !== 'consult') return { ok: false, error: 'invalid_type' };
  if (!String(data.name || '').trim()) return { ok: false, error: 'name_required' };
  if (!String(data.org || '').trim()) return { ok: false, error: 'org_required' };
  var digits = String(data.phone || '').replace(/[^0-9]/g, '');
  if (digits.length < 9) return { ok: false, error: 'phone_invalid' };
  if (!EMAIL_PATTERN.test(String(data.email || '').trim())) return { ok: false, error: 'email_invalid' };
  if (data.consent !== true) return { ok: false, error: 'consent_required' };
  return { ok: true };
}

function normalizePayload(data) {
  return {
    type: data.type,
    name: sanitizeCell(data.name, MAX_LEN.name),
    org: sanitizeCell(data.org, MAX_LEN.org),
    phone: sanitizeCell(data.phone, MAX_LEN.phone),
    email: sanitizeCell(data.email, MAX_LEN.email),
    interest: sanitizeCell(data.interest, MAX_LEN.interest),
    note: sanitizeCell(data.note, MAX_LEN.note),
    passCode: sanitizeCell(data.passCode, MAX_LEN.passCode),
    reEnroll: data.reEnroll === true
  };
}

function typeLabel(type) {
  return type === 'consult' ? '1:1 입학 상담 신청' : '입학 지원 사전 접수';
}

function admissionLabel(reEnroll) {
  return reEnroll === true ? '재입학' : '신규 입학';
}

function buildRow(record, timestamp) {
  return [
    timestamp, neutralizeFormula(record.passCode), typeLabel(record.type),
    neutralizeFormula(record.name), neutralizeFormula(record.org),
    neutralizeFormula(record.phone), neutralizeFormula(record.email),
    neutralizeFormula(record.interest), neutralizeFormula(record.note),
    admissionLabel(record.reEnroll), 'Y', '접수'
  ];
}

function buildMailSubject(record) {
  return '[KU-FEMP 27기] ' + typeLabel(record.type) + ' - ' + record.name + ' (' + record.passCode + ')';
}

function buildMailBody(record, timestamp) {
  return [
    '새 신청이 접수되었습니다.',
    '',
    '구분: ' + typeLabel(record.type),
    '입학구분: ' + admissionLabel(record.reEnroll),
    '접수번호: ' + record.passCode,
    '접수일시: ' + timestamp,
    '성명: ' + record.name,
    '소속·직위: ' + record.org,
    '연락처: ' + record.phone,
    '이메일: ' + record.email,
    '관심영역: ' + record.interest,
    '문의사항: ' + (record.note || '-')
  ].join('\n');
}

function parseRecipients(raw) {
  return String(raw || '').split(',')
    .map(function (s) { return s.trim(); })
    .filter(function (s) { return EMAIL_PATTERN.test(s); });
}

// ---------- GAS service helpers ----------

function getRecipients() {
  var stored = PropertiesService.getScriptProperties().getProperty(NOTIFY_PROPERTY_KEY);
  var fromProps = parseRecipients(stored);
  return fromProps.length > 0 ? fromProps : DEFAULT_NOTIFY_EMAILS.slice();
}

function getOrCreateSheet(spreadsheet, name) {
  var sheet = spreadsheet.getSheetByName(name);
  if (!sheet) sheet = spreadsheet.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function isDuplicate(record) {
  var cache = CacheService.getScriptCache();
  var key = 'dup:' + record.type + ':' + record.email.toLowerCase();
  return Boolean(cache.get(key));
}

/** Record a submission in the cache. Call only after the row was saved to the sheet. */
function markSubmitted(record) {
  var key = 'dup:' + record.type + ':' + record.email.toLowerCase();
  CacheService.getScriptCache().put(key, '1', DUPLICATE_WINDOW_SECONDS);
}

function sendNotification(record, timestamp) {
  MailApp.sendEmail({
    to: getRecipients().join(','),
    subject: buildMailSubject(record),
    body: buildMailBody(record, timestamp),
    replyTo: record.email
  });
}

// ---------- entry points ----------

function doPost(e) {
  var data;
  try {
    data = JSON.parse((e && e.postData && e.postData.contents) || '');
  } catch (err) {
    return jsonResponse({ ok: false, error: 'invalid_json' });
  }

  // Honeypot: pretend success so bots learn nothing
  if (data && data.website) return jsonResponse({ ok: true });

  var check = validatePayload(data);
  if (!check.ok) return jsonResponse({ ok: false, error: check.error });

  var record = normalizePayload(data);
  if (isDuplicate(record)) return jsonResponse({ ok: true, duplicate: true });

  var timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
  var lock = LockService.getScriptLock();
  lock.waitLock(LOCK_WAIT_MS);
  try {
    var sheet = getOrCreateSheet(SpreadsheetApp.getActiveSpreadsheet(), SHEET_NAMES[record.type]);
    sheet.appendRow(buildRow(record, timestamp));
    markSubmitted(record);
  } finally {
    lock.releaseLock();
  }

  var mailed = true;
  try {
    sendNotification(record, timestamp);
  } catch (mailErr) {
    // Keep the saved row even if the notification fails
    console.error('mail failed: ' + mailErr);
    mailed = false;
  }
  return jsonResponse({ ok: true, passCode: record.passCode, mailed: mailed });
}

function doGet() {
  return jsonResponse({ ok: true, service: 'ku-femp-27-rsvp' });
}

/** Run once from the editor: creates both sheets and triggers the permission prompts. */
function setup() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  getOrCreateSheet(spreadsheet, SHEET_NAMES.apply);
  getOrCreateSheet(spreadsheet, SHEET_NAMES.consult);
  MailApp.getRemainingDailyQuota();
}

/** Run from the editor to verify mail delivery to the configured recipients. */
function sendTestNotification() {
  sendNotification({
    type: 'apply', name: '테스트', org: '테스트', phone: '010-0000-0000',
    email: 'test@example.com', interest: '-', note: '', passCode: 'KU-FEMP27-TEST', reEnroll: false
  }, 'test');
}
