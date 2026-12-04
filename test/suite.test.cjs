const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeCases } = require('../lib/suite-runner.cjs');
const { highFrequency74 } = require('../scenarios/high-frequency-74.cjs');
test('10 场景覆盖 PDF 与 App，编号唯一且只在首场景登录', () => {
 assert.equal(highFrequency74.cases.length, 10);
 assert.equal(new Set(highFrequency74.cases.map(item => item.id)).size, 10);
 assert.deepEqual(highFrequency74.cases.filter(item => item.setup).map(item => item.id), ['S01']);
 assert.match(highFrequency74.cases.find(item => item.id === 'S09').title, /PDF/);
 assert.match(highFrequency74.cases.find(item => item.id === 'S10').title, /App/);
});
test('缺少执行或跳过场景不会误报整批通过', () => {
 assert.equal(summarizeCases([{ status: 'PASS' }], 10).status, 'FAIL');
 assert.equal(summarizeCases([{ status: 'PASS' }, { status: 'SKIP' }], 2).status, 'FAIL');
 assert.equal(summarizeCases([{ status: 'PASS' }, { status: 'FAIL' }], 2).status, 'FAIL');
 assert.equal(summarizeCases([{ status: 'PASS' }, { status: 'PASS' }], 2).status, 'PASS');
});

const { isReadOnlyRequest } = require('../lib/read-only-policy.cjs');
test('只读模式拒绝重建型 GET 与业务写入', () => {
 assert.equal(isReadOnlyRequest('GET', 'http://192.168.2.74/api/cloud/v1/app/backend/inspection-report?mobi_id=9001'), true);
 assert.equal(isReadOnlyRequest('GET', 'http://192.168.2.74/api/cloud/v1/app/backend/inspection-report?mobi_id=9001&re_build=true'), false);
 assert.equal(isReadOnlyRequest('PUT', 'http://192.168.2.74/api/cloud/v1/app/backend/inspection-report'), false);
 assert.equal(isReadOnlyRequest('POST', 'http://192.168.2.74/api/cloud/v1/user/login'), true);
});
