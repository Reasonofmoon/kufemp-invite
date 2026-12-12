// Loads apps-script/Code.gs in a node vm with fake GAS services and checks behaviour.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const source = readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8');

function createEnv() {
  const sheets = new Map();
  const mails = [];
  const cache = new Map();
  const makeSheet = () => ({
    rows: [],
    getLastRow() { return this.rows.length; },
    appendRow(row) { this.rows.push(row); },
    setFrozenRows() {},
  });
  const spreadsheet = {
    getSheetByName: (n) => sheets.get(n) ?? null,
    insertSheet: (n) => { const s = makeSheet(); sheets.set(n, s); return s; },
  };
  const sandbox = {
    console,
    SpreadsheetApp: { getActiveSpreadsheet: () => spreadsheet },
    MailApp: { sendEmail: (m) => mails.push(m), getRemainingDailyQuota: () => 100 },
    CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, v) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) },
    Session: { getScriptTimeZone: () => 'Asia/Seoul' },
    Utilities: { formatDate: () => '2027-01-01 10:00:00' },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (t) => ({ text: t, setMimeType() { return this; } }),
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  return { sandbox, sheets, mails };
}

const valid = {
  type: 'apply', name: '홍길동', org: '○○연구소 대표', phone: '010-1234-5678',
  email: 'hong@example.com', interest: '1부', note: '', reEnroll: false,
  consent: true, passCode: 'KU-FEMP27-0001', website: '',
};
const post = (env, body) =>
  JSON.parse(env.sandbox.doPost({ postData: { contents: JSON.stringify(body) } }).text);

const tests = {
  'apply saves one row and sends one mail to both recipients'() {
    const env = createEnv();
    const res = post(env, valid);
    assert.equal(res.ok, true);
    assert.equal(env.sheets.get('입학지원사전접수').rows.length, 2); // header + data
    assert.equal(env.mails.length, 1);
    const to = env.mails[0].to.split(',');
    assert.ok(to.includes('soundfury37@gmail.com'));
    assert.ok(to.includes('jinsimcj@gmail.com'));
    assert.equal(env.mails[0].replyTo, 'hong@example.com');
  },
  'consult is stored in a different sheet'() {
    const env = createEnv();
    post(env, { ...valid, type: 'consult' });
    assert.equal(env.sheets.get('1:1입학상담').rows.length, 2);
    assert.equal(env.sheets.has('입학지원사전접수'), false);
  },
  'honeypot is not stored'() {
    const env = createEnv();
    const res = post(env, { ...valid, website: 'http://spam' });
    assert.equal(res.ok, true);
    assert.equal(env.sheets.size, 0);
    assert.equal(env.mails.length, 0);
  },
  'missing required field is rejected'() {
    const env = createEnv();
    const res = post(env, { ...valid, name: '' });
    assert.equal(res.ok, false);
    assert.equal(env.sheets.size, 0);
  },
  'missing consent is rejected'() {
    const env = createEnv();
    const res = post(env, { ...valid, consent: false });
    assert.equal(res.ok, false);
    assert.equal(res.error, 'consent_required');
    assert.equal(env.mails.length, 0);
  },
  'formula injection values get a leading apostrophe'() {
    const env = createEnv();
    post(env, { ...valid, name: '=HYPERLINK("x")', note: '@cmd' });
    const row = env.sheets.get('입학지원사전접수').rows[1];
    assert.equal(row[3], `'=HYPERLINK("x")`);
    assert.equal(row[8], "'@cmd");
  },
  'duplicate within 60 seconds is rejected'() {
    const env = createEnv();
    assert.equal(post(env, valid).ok, true);
    const second = post(env, valid);
    assert.equal(second.ok, false);
    assert.equal(second.error, 'duplicate');
    assert.equal(env.sheets.get('입학지원사전접수').rows.length, 2);
  },
  'mail failure keeps the row and reports mailed false'() {
    const env = createEnv();
    env.sandbox.MailApp.sendEmail = () => { throw new Error('quota'); };
    const res = post(env, valid);
    assert.equal(res.ok, true);
    assert.equal(res.mailed, false);
    assert.equal(env.sheets.get('입학지원사전접수').rows.length, 2);
  },
};

let failed = 0;
for (const [name, fn] of Object.entries(tests)) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (err) {
    failed += 1;
    console.log(`FAIL ${name}\n  ${err.message}`);
  }
}
console.log(`${Object.keys(tests).length - failed}/${Object.keys(tests).length} passed`);
process.exit(failed === 0 ? 0 : 1);
