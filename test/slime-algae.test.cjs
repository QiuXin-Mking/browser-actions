const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../lib/slime-algae-assertions.cjs');
const { cases, configFor, zipEntries } = require('../scenarios/slime-algae.cjs');
const { allowedRequest, selectCases, cleanError } = require('../slime-algae.cjs');

test('30 个源用例均有独立编号与执行函数；生命周期未授权时明确阻塞', async () => {
  assert.deepEqual(cases.map(x => x.id), Array.from({ length: 30 }, (_, i) => 'T' + (i + 1)));
  for (const item of cases) assert.equal(typeof item.run, 'function');
  await assert.rejects(cases.find(x => x.id === 'T27').run(null, { baseURL: 'http://192.168.2.102', allowWrites: false }, {}), A.BlockedError);
  await assert.rejects(cases.find(x => x.id === 'T29').run(), A.BlockedError);
});
test('合并断言能拒绝漏求和、type5未合并、错误斜杠和静默空响应', () => {
  const group = { items: [{ type: 4, ratio: .05 }, { type: 5, ratio: .1 }], display_items: [{ type: 4, ratio: .15 }], display_value: ['Port Side was observed with 15% slime\/algae.'] };
  A.assertMerged(group, [{ type: 4, ratio: .15 }]);
  assert.throws(() => A.assertMerged({ ...group, display_items: [{ type: 4, ratio: .05 }] }, [{ type: 4, ratio: .15 }]));
  assert.throws(() => A.assertMerged({ ...group, display_items: group.items }, group.items));
  assert.throws(() => A.assertMerged({ ...group, display_value: ['15% slime\\algae.'] }, [{ type: 4, ratio: .15 }]));
  assert.throws(() => A.assertMerged({ ...group, display_value: ['15% slime\/algae and 10% algae.'] }, [{ type: 4, ratio: .15 }]));
  assert.throws(() => A.assertMerged({}, []));
});
test('历史缺省 false、空 protobuf 投影合法；非空投影/翻转/重复目标必须失败', () => {
  const target = { partId: '2' };
  const report = { test_result: { cleaning_ratio: [{ id: '2', items: [{ type: { value: 5 }, ratio: .1 }], display_items: [], display_value: [] }] } };
  A.assertHistorical(report, target);
  A.assertPairs(report.test_result.cleaning_ratio[0].items, [{ type: 5, ratio: .1 }]);
  assert.throws(() => A.assertHistorical({ ...report, inspection_config: { slime_algae_merge: true } }, target));
  assert.throws(() => A.assertHistorical({ test_result: { cleaning_ratio: [{ id: '2', display_value: ['15% slime\/algae'] }] } }, target));
  assert.throws(() => A.groupOf({ test_result: { cleaning_ratio: [{ id: '2' }, { id: '2' }] } }, target));
  assert.throws(() => A.groupOf(report, { partId: '9' }), A.BlockedError);
});
test('原始4/5保存断言拒绝折叠和比例丢失，float32读回容差有效', () => {
  const expected = [{ type: 4, ratio: .05 }, { type: 5, ratio: .1 }];
  A.assertPairs([{ type: { value: 4 }, ratio: .0500000007 }, { type: { value: 5 }, ratio: .1000000014 }], expected);
  assert.throws(() => A.assertPairs([{ type: 4, ratio: .15 }], expected));
  assert.throws(() => A.assertPairs([{ type: 4, ratio: .05 }, { type: 5, ratio: .2 }], expected));
});
test('写入预期返回明细数组本身而非条目数量，并在写前拒绝缺失/空/数字', () => {
  const afterItems = [{ type: 4, ratio: .2 }];
  const expected = A.requireItemsFixture(afterItems, '缺少afterItems');
  assert.equal(expected, afterItems);
  A.assertPairs([{ type: { value: 4 }, ratio: .2 }], expected);
  for (const invalid of [undefined, [], 1]) assert.throws(() => A.requireItemsFixture(invalid, '缺少afterItems'), A.BlockedError);
});
test('preview标志只读preview_config，历史缺省false且不误用检测/清洗根字段', () => {
  assert.equal(A.flagOf({ preview_config: { slime_algae_merge: true } }, 'preview'), true);
  assert.equal(A.flagOf({ preview_config: { slime_algae_merge: false }, slime_algae_merge: true }, 'preview'), false);
  assert.equal(A.flagOf({ inspection_config: { slime_algae_merge: true }, slime_algae_merge: true }, 'preview'), false);
  assert.equal(A.flagOf({ slime_algae_merge: true }, 'clean'), true);
});
test('API正确也不能掩盖UI重复4/5行或第五行', () => {
  const merged = 'Slime/Algae';
  A.assertVisibleMarineLabels([merged, 'Barnacles'], [merged]);
  assert.throws(() => A.assertVisibleMarineLabels([merged, 'Slime', 'Algae'], [merged]));
  assert.throws(() => A.assertVisibleMarineLabels([merged, merged], [merged]));
  assert.throws(() => A.assertVisibleMarineLabels([merged, 'Barnacles', 'Mussels', 'Tunicates', 'Seagrass'], [merged, 'Barnacles', 'Mussels', 'Tunicates'], { exact: true }));
});
test('悬停明细把比例绑定物种行，交换5%/10%即失败', () => {
  const expected = [{ label: 'Slime', percent: 5 }, { label: 'Algae', percent: 10 }];
  A.assertHoverRows([{ label: 'Slime', amount: '5%' }, { label: 'Algae', amount: '10%' }], expected);
  assert.throws(() => A.assertHoverRows([{ label: 'Slime', amount: '10%' }, { label: 'Algae', amount: '5%' }], expected));
  assert.throws(() => A.assertHoverRows([{ label: 'Slime/Algae', amount: '15%' }], expected));
});
test('102写入需双门禁，其他源和74重建均拒绝；只放行当前场景的必要写', () => {
  const params = { baseURL: 'http://192.168.2.102', allowWrites: true, currentJobId: '9036', currentJobUid: 'QX36' };
  const save = params.baseURL + '/api/cloud/v1/app/backend/inspection-report/summary-batch';
  const editing = { id: 'T10', writes: true };
  assert.equal(allowedRequest('PUT', save, params, editing, { mobi_id: '9036' }), true);
  assert.equal(allowedRequest('PUT', save, params, editing, { mobi_id: '9001' }), false);
  assert.equal(allowedRequest('PUT', save, params, editing), false);
  assert.equal(allowedRequest('PUT', save, { ...params, currentJobId: undefined }, editing, { mobi_id: '9036' }), false);
  assert.equal(allowedRequest('PUT', save, params, editing, { mobi_id: '9036', uid: 'QX01' }), false);
  const receipt = params.baseURL + '/api/cloud/v1/app/backend/photo-library-download/photo-receipts';
  assert.equal(allowedRequest('POST', receipt, { ...params, currentPhotoId: '9009031' }, { id: 'T23', writes: true }, { mobi_id: '9036', photo_id: 9009031 }), true);
  assert.equal(allowedRequest('POST', receipt, { ...params, currentPhotoId: '9009031' }, { id: 'T23', writes: true }, { mobi_id: '9036', photo_id: 1999578 }), false);
  assert.equal(allowedRequest('POST', receipt, { ...params, currentPhotoId: '9009031' }, { id: 'T23', writes: true }, { mobi_id: '9036', task_id: 'unrelated-task' }), false);
  const photoStatus = params.baseURL + '/api/cloud/v1/app/backend/photo-library-download/photo-status';
  assert.equal(allowedRequest('POST', photoStatus, { ...params, allowWrites: false, currentPhotoId: '9009031' }, { id: 'T24', writes: false }, { mobi_id: '9036', photo_ids: [9009031] }), true);
  assert.equal(allowedRequest('POST', photoStatus, { ...params, allowWrites: false, currentPhotoId: '9009031' }, { id: 'T24', writes: false }, { mobi_id: '9001', photo_ids: [9009031] }), false);
  assert.equal(allowedRequest('POST', photoStatus, { ...params, allowWrites: false, currentPhotoId: '9009031' }, { id: 'T24', writes: false }, { mobi_id: '9036', photo_ids: [9009031, 1999578] }), false);
  assert.equal(allowedRequest('PUT', save, { ...params, allowWrites: false }, editing), false);
  assert.equal(allowedRequest('PUT', save, params, { id: 'T6', writes: false }), false);
  assert.equal(allowedRequest('PUT', save.replace('.102', '.74'), params, editing), false);
  assert.equal(allowedRequest('GET', 'http://192.168.2.74/api/cloud/v1/app/backend/inspection-report?re_build=true', params, editing), false);
  assert.equal(allowedRequest('POST', params.baseURL + '/api/cloud/v1/app/backend/inspection-report/email/send', params, editing), false);
  assert.throws(() => A.assertWriteTarget(params.baseURL, false), A.BlockedError);
  assert.throws(() => A.assertWriteTarget('http://192.168.2.74', true));
  assert.throws(() => A.assertWriteTarget('http://192.168.2.102.example.com', true));
});
test('APIRequestContext不经过route时，不安全GET仍核对102、显式开关和目标ID', () => {
  const { assertReadRequest } = require('../lib/slime-algae-browser.cjs');
  const base = 'http://192.168.2.102';
  const url = '/api/cloud/v1/app/backend/inspection-report?mobi_id=9036&re_build=true';
  assert.doesNotThrow(() => assertReadRequest(url, base, { allowWrites: true, jobId: 9036 }));
  assert.throws(() => assertReadRequest(url, base));
  assert.throws(() => assertReadRequest(url, base, { allowWrites: true, jobId: 9001 }));
  assert.throws(() => assertReadRequest(url, 'http://192.168.2.74', { allowWrites: true, jobId: 9036 }));
  assert.throws(() => assertReadRequest('http://192.168.2.74' + url, base, { allowWrites: true, jobId: 9036 }));
  assert.throws(() => assertReadRequest(url + '&is_refresh_cleaning_ratio=true', base, { allowWrites: true, jobId: 9036 }));
});
test('BLOCKED、缺用例、FAIL不可能汇总成全套PASS；子集范围显式选择', () => {
  assert.equal(A.summarize([{ status: 'PASS' }]).status, 'BLOCKED');
  assert.equal(A.summarize([{ status: 'PASS' }, { status: 'BLOCKED' }], 2).status, 'BLOCKED');
  assert.equal(A.summarize([{ status: 'FAIL' }], 1).status, 'FAIL');
  assert.equal(A.summarize([{ status: 'PASS' }], 1).status, 'PASS');
  assert.deepEqual(selectCases('T1,T30').map(x => x.id), ['T1', 'T30']);
  assert.throws(() => selectCases('T31'));
  assert.throws(() => selectCases('T1,T1'));
  assert.equal(configFor({ targets: { sample: { uid: 'QX31' } }, cases: { T1: { target: 'sample' } } }, 'T1').target.uid, 'QX31');
});
test('错误输出去掉密码、客户token和签名，不把配置内容泄漏到结果', () => {
  const text = cleanError(new Error('secret Bearer clienttoken ?token=clienttoken&signature=signature'), ['secret', 'clienttoken']);
  assert.doesNotMatch(text, /secret|clienttoken|=signature/);
});
test('ZIP目录解析读取全角百分号且拒绝非ZIP，避免用包名冒充包内照片名', () => {
  const name = Buffer.from('Port_Slime-Algae-15％.jpg');
  const central = Buffer.alloc(46 + name.length); central.writeUInt32LE(0x02014b50); central.writeUInt16LE(name.length, 28); name.copy(central, 46);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(1, 10); end.writeUInt32LE(0, 16);
  assert.deepEqual(zipEntries(Buffer.concat([central, end])), ['Port_Slime-Algae-15％.jpg']);
  assert.throws(() => zipEntries(Buffer.from('not a zip')));
});
test('部署前后外部证据比较拒绝DDL/存量/AI/环境/时间差异', async () => {
  const fs = require('node:fs/promises'); const os = require('node:os'); const path = require('node:path');
  const { verifyExternalEvidence } = require('../scenarios/slime-algae.cjs');
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'slime-evidence-'));
  const baseline = { environment: '192.168.2.102', capturedAt: '2026-12-09T01:00:00Z', tables: { enum_biofouling: { ddlSha256: 'a'.repeat(64), rowsSha256: 'b'.repeat(64) }, mobilization_biofouling: { ddlSha256: 'c'.repeat(64), rowsSha256: 'd'.repeat(64) } }, aiLabels: [{ class_id: 4, name: 'Slime' }, { class_id: 5, name: 'Algae' }] };
  const params = { baseURL: 'http://192.168.2.102', fixtureDir: directory }; const conf = { evidence: { before: 'before.json', after: 'after.json' } };
  const after = () => ({ ...structuredClone(baseline), capturedAt: '2026-12-09T02:00:00Z' });
  try {
    await assert.rejects(verifyExternalEvidence(params, conf), A.BlockedError);
    await fs.writeFile(path.join(directory, 'before.json'), JSON.stringify(baseline));
    await assert.rejects(verifyExternalEvidence(params, conf), A.BlockedError);
    await fs.writeFile(path.join(directory, 'after.json'), JSON.stringify(after()));
    assert.equal((await verifyExternalEvidence(params, conf)).environment, '192.168.2.102');
    for (const mutate of [value => { value.tables.enum_biofouling.ddlSha256 = 'e'.repeat(64); }, value => { value.tables.mobilization_biofouling.rowsSha256 = 'f'.repeat(64); }, value => { value.aiLabels[1].name = 'Slime/Algae'; }, value => { value.aiLabels.pop(); }, value => { value.environment = '192.168.2.74'; }, value => { value.capturedAt = baseline.capturedAt; }]) {
      const value = after(); mutate(value); await fs.writeFile(path.join(directory, 'after.json'), JSON.stringify(value));
      await assert.rejects(verifyExternalEvidence(params, conf));
    }
    await fs.writeFile(path.join(directory, 'after.json'), '{broken');
    await assert.rejects(verifyExternalEvidence(params, conf), SyntaxError);
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
});

test('量化三路对照拒绝仍按Algae宏观计算或缺乏可区分预期', () => {
  const expected = { mergedPercent: 4, historicalPercent: 5 };
  const rows = [5, 4, 5].map((type, i) => ({ items: [{ type, ratio: .1 }], flag: i !== 2, text: 'Proceeding with cleaning may save up to ' + (i === 2 ? 5 : 4) + '% fuel.' }));
  A.assertFuelContrast(rows, expected);
  assert.throws(() => A.assertFuelContrast(rows.map((r, i) => i === 0 ? { ...r, text: rows[2].text } : r), expected));
  assert.throws(() => A.assertFuelContrast(rows, { mergedPercent: 4, historicalPercent: 4 }), A.BlockedError);
});
test('预览text-only契约保存原4/5原文、只投影合并文字，错误继承必须失败', () => {
  const target = { kind: 'preview', partId: '2', rawValue: ['5% slime and 10% algae'], displayValue: ['15% slime\/algae'] };
  const group = { id: '2', value: target.rawValue, display_value: target.displayValue };
  const report = { preview_config: { slime_algae_merge: true }, test_result: { cleaning_ratio: [group] } };
  A.assertPreviewText(report, target, true);
  assert.throws(() => A.assertPreviewText({ ...report, test_result: { cleaning_ratio: [{ ...group, value: target.displayValue }] } }, target, true));
  assert.throws(() => A.assertPreviewText({ ...report, preview_config: {} }, target, true));
  A.assertPreviewText({ preview_config: {}, test_result: { cleaning_ratio: [{ id: '2', value: target.rawValue }] } }, target, false);
});
test('预检和生命周期API写入同样绑定102/当前样本/特定字段，不放行通知与任意照片', () => {
  const base = 'http://192.168.2.102';
  const params = { baseURL: base, allowWrites: true, currentJobId: '9041', currentJobUid: 'QX41', currentPhotoId: '9009041' };
  const body = { mobi_id: { value: '9041' }, photo_redo_logs: [{ action: 4, vessel_part_id: '2', line: 0, index: -1, mobi_photo_id: [9009041], is_partitioned: false }] };
  const scenario = { id: 'T19', writes: true };
  assert.equal(allowedRequest('PUT', base + '/api/cloud/v1/app/backend/preview-report', params, scenario, body), true);
  assert.equal(allowedRequest('PUT', base + '/api/cloud/v1/app/backend/preview-report', params, scenario, { ...body, is_published: { value: true } }), false);
  assert.equal(allowedRequest('PUT', base + '/api/cloud/v1/app/backend/preview-report', { ...params, currentPhotoId: '1999578' }, scenario, body), false);
  const life = { ...params, currentJobId: '9045', currentJobUid: 'QX45', notificationIsolated: true }; const publish = { mobi_id: { value: '9045' }, is_published: { value: true } };
  const path = base + '/api/cloud/v1/app/backend/inspection-report'; const t27 = { id: 'T27', writes: true };
  assert.equal(allowedRequest('PUT', path, life, t27, publish), true);
  assert.equal(allowedRequest('PUT', path, { ...life, notificationIsolated: false }, t27, publish), false);
  assert.equal(allowedRequest('PUT', path, { ...life, currentJobUid: 'QX01' }, t27, publish), false);
  assert.equal(allowedRequest('PUT', path, life, t27, { ...publish, recommend_cleaning: {} }), false);
  assert.equal(allowedRequest('POST', path + '/email/send', life, t27, publish), false);
});
test('安全stdin桥接固定102且不把缺失凭据当作成功', () => {
  const { applyCredentials } = require('../slime-algae-credentials.cjs'); const env = {};
  applyCredentials({ environment: '192.168.2.102', username: 'test', password: 'secret', clientToken: 'jwt' }, env);
  assert.equal(env.BASE_URL, 'http://192.168.2.102'); assert.equal(env.SLIME_CLIENT_APP_TOKEN, 'jwt');
  assert.throws(() => applyCredentials({ environment: '192.168.2.74' }, {}));
  assert.throws(() => applyCredentials({ environment: '192.168.2.102', username: 'test' }, {}));
});

test('真实预检创建需独立新鲜absent快照，已有/重复/过期/错环境均拒绝', () => {
  const snapshot = { environment: '192.168.2.102', capturedAt: new Date().toISOString(), reports: [{ uid: 'QX41', mobi_id: '9041', absent: true }] };
  assert.equal(A.previewCreationEvidence(snapshot, 'QX41').mobi_id, '9041');
  for (const mutate of [s => { s.reports[0].absent = false; }, s => { s.reports.push(s.reports[0]); }, s => { s.environment = '192.168.2.74'; }, s => { s.capturedAt = '2000-01-01T00:00:00Z'; }, s => { s.reports = []; }]) {
    const changed = structuredClone(snapshot); mutate(changed); assert.throws(() => A.previewCreationEvidence(changed, 'QX41'), A.BlockedError);
  }
  assert.throws(() => A.previewCreationEvidence({ ...snapshot, reports: [{ uid: 'QX41', mobi_id: '1454', absent: true }] }, 'QX41'));
});

test('新正斜杠模板/API明确拒绝旧反斜杠，历史原文不能被合并', () => {
  const target = { expectedPdfText: ['10% Slime/Algae'] };
  A.assertTemplateText('Port Side 10% Slime/Algae', target, true);
  assert.throws(() => A.assertTemplateText('Port Side 10% Slime' + String.fromCharCode(92) + 'Algae', target, true));
  assert.throws(() => A.assertVisibleMarineLabels(['Slime/Algae', 'Slime' + String.fromCharCode(92) + 'Algae'], ['Slime/Algae']));
  const old = { expectedPdfText: ['Port Side was observed with 5% slime and 10% algae.'] };
  A.assertTemplateText(old.expectedPdfText[0], old, false);
  assert.throws(() => A.assertTemplateText('Port Side was observed with 15% slime/algae.', old, false));
});

test('LINE原始合计保留0.156，display与模板仍15%；预期来自固定RAW_ITEMS', () => {
  for (const file of ['../fixtures/slime-algae.synthetic-102.json', '../fixtures/slime-algae.example.json']) {
    const fixture = require(file);
    const input = fixture.targets.newAutoCrowded.rawItems;
    const total = input.filter(item => [4, 5].includes(item.type)).reduce((sum, item) => sum + item.ratio, 0);
    assert.equal(total, .0551 + .1009); assert.equal(total, .156);
    assert.equal(fixture.cases.T3.expectedAutoSlot[0].ratio, total);
    assert.equal(fixture.targets.newAutoCrowded.displayItems.find(item => item.type === 4).ratio, .15);
    assert.equal(Math.floor((total + 1e-6) * 100), 15);
    assert.equal(fixture.cases.T26.templateTargets.find(item => item.id === 'automatic-overview').automaticOverview, true);
    assert.deepEqual(fixture.targets.autoCrowdedTemplate.expectedPdfText, ['15% Slime/Algae', '5% Seagrass', '4% Tubeworms', '3% Mussels', '2% Barnacles']);
    assert.equal(fixture.targets.autoCrowdedTemplate.expectedPdfItemCount, 5);
    A.assertPairs([{ type: 4, ratio: .1560000032 }], [{ type: 4, ratio: total }]);
    assert.throws(() => A.assertPairs([{ type: 4, ratio: .15 }], [{ type: 4, ratio: total }]));
  }
});
test('仅确定LINE protobuf标量节点将省略type映射0，通用items缺type仍失败', () => {
  const actual = A.lineSummaryItems([{ type: 4, attributes: { ratio: .156 } }, { attributes: { ratio: .03 } }]);
  A.assertPairs(actual, [{ type: 4, ratio: .156 }, { type: 0, ratio: .03 }]);
  assert.throws(() => A.lineSummaryItems([{ type: null, attributes: { ratio: .03 } }]));
  assert.throws(() => A.lineSummaryItems([{ type: { value: 0 }, attributes: { ratio: .03 } }]));
  assert.throws(() => A.assertPairs([{ ratio: .03 }], [{ type: 0, ratio: .03 }]));
});
test('模板来源只保留origin/pathname/mobi_id，拒绝非102与错误目标且不落token', () => {
  const { sanitizedTemplateSource, assertTemplateSource } = require('../lib/slime-algae-browser.cjs');
  const source = sanitizedTemplateSource('http://192.168.2.102:3200/report/v1/preview?mobi_id=9047&token=secret-token&other=private-value#secret-fragment');
  assert.deepEqual(source, { origin: 'http://192.168.2.102:3200', pathname: '/report/v1/preview', mobi_id: '9047' });
  assertTemplateSource(source, 9047); assert.doesNotMatch(JSON.stringify(source), /token|private|fragment/);
  assert.throws(() => assertTemplateSource({ ...source, origin: 'http://192.168.2.74' }, 9047));
  assert.throws(() => assertTemplateSource({ ...source, origin: 'http://192.168.2.102.example.com' }, 9047));
  assert.throws(() => assertTemplateSource(source, 1581));
});

test('自动Overview模板必须五项且显示整数15%，不可把LINE cap套在原始照片格', () => {
  const target = require('../fixtures/slime-algae.synthetic-102.json').targets.autoCrowdedTemplate;
  const text = 'Port Side 15% Slime/Algae, 5% Seagrass, 4% Tubeworms, 3% Mussels and 2% Barnacles';
  A.assertTemplateText(text, target, true);
  assert.throws(() => A.assertTemplateText(text.replace('15%', '15.6%'), target, true));
  assert.throws(() => A.assertTemplateText(text + ', 1% Tunicates', target, true));
  assert.throws(() => A.assertTemplateText(text.replace(' and 2% Barnacles', ''), target, true));
});

test('PDF比例物种token拒绝整数/小数尾部、负号及更长物种名的子串误匹配', () => {
  const target = require('../fixtures/slime-algae.synthetic-102.json').targets.autoCrowdedTemplate;
  const valid = 'Port Side 15% Slime/Algae, 5% Seagrass, 4% Tubeworms, 3% Mussels and 2% Barnacles';
  A.assertTemplateText(valid, target, true);
  const invalid = [
    'Port Side 15% Slime/Algae, 15% Seagrass, 14% Tubeworms, 13% Mussels and 12% Barnacles',
    valid.replace('5% Seagrass', '15% Seagrass'),
    valid.replace('5% Seagrass', '105% Seagrass'),
    valid.replace('4% Tubeworms', '14% Tubeworms'),
    valid.replace('5% Seagrass', '15.5% Seagrass'),
    valid.replace('5% Seagrass', '.5% Seagrass'),
    valid.replace('5% Seagrass', '-5% Seagrass'),
    valid.replace('5% Seagrass', '- 5% Seagrass'),
    valid.replace('5% Seagrass', '−5% Seagrass'),
    valid.replace('5% Seagrass', '－5% Seagrass'),
    valid.replace('5% Seagrass', '0–5% Seagrass'),
    valid.replace('Seagrass', 'SeagrassExtra'),
    valid.replace('Seagrass', 'Seagrass Extra'),
    valid.replace('Seagrass', 'Seagrass-Variant'),
    valid.replace('Slime/Algae', 'Slime/AlgaeExtra'),
  ];
  for (const text of invalid) assert.throws(() => A.assertTemplateText(text, target, true), text);
  A.assertTemplateText('Port Side 5% Slime and 10% Algae.', { expectedPdfText: ['5% Slime', '10% Algae'] }, false);
  assert.throws(() => A.assertTemplateText('Port Side 15% Slime and 10% Algae.', { expectedPdfText: ['5% Slime', '10% Algae'] }, false));
  assert.throws(() => A.assertTemplateText('Port Side 5% Slime/Algae and 10% Algae.', { expectedPdfText: ['5% Slime', '10% Algae'] }, false));
});
