import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_CASES_PER_REQUIREMENT,
  MAX_TOTAL_TEST_CASES,
  buildFallbackTestCases,
  findInventedNumbers,
  sanitizeTestCases,
} from '../src/services/testCaseRules.js';

describe('sanitizeTestCases', () => {
  it('drops items with unknown requirementId and keeps valid confirmed items', () => {
    const confirmed = [{ id: 'req-1', text: 'Users can export reports to CSV' }];
    const result = sanitizeTestCases(
      [
        {
          requirementId: 'unknown-id',
          title: 'Should be dropped',
          type: 'functional',
          preconditions: [],
          steps: ['Open page'],
          expectedResult: 'Works',
        },
        {
          requirementId: 'req-1',
          title: 'Export report as CSV',
          type: 'functional',
          preconditions: ['Report has rows'],
          steps: ['Open reports page', 'Click export CSV'],
          expectedResult: 'CSV file downloads',
          needsConfirmation: false,
          confirmationNote: null,
        },
      ],
      confirmed
    );

    assert.equal(result.length, 1);
    assert.equal(result[0].requirementId, 'req-1');
    assert.equal(result[0].title, 'Export report as CSV');
  });

  it('enforces max 3 per requirement and max 20 overall caps', () => {
    const confirmed = Array.from({ length: 8 }, (_, idx) => ({
      id: `req-${idx + 1}`,
      text: `Requirement ${idx + 1}`,
    }));

    const raw = [];
    for (const req of confirmed) {
      for (let i = 1; i <= 5; i++) {
        raw.push({
          requirementId: req.id,
          title: `${req.id} case ${i}`,
          type: 'functional',
          preconditions: [],
          steps: ['Open app', 'Trigger action'],
          expectedResult: 'Matches requirement',
        });
      }
    }

    const result = sanitizeTestCases(raw, confirmed);
    assert.equal(result.length, MAX_TOTAL_TEST_CASES);

    const counts = new Map();
    for (const item of result) {
      counts.set(item.requirementId, (counts.get(item.requirementId) || 0) + 1);
    }
    for (const count of counts.values()) {
      assert.ok(count <= MAX_CASES_PER_REQUIREMENT);
    }
  });

  it('flags invented numbers in steps or expectedResult and sets needsConfirmation=true', () => {
    const confirmed = [
      { id: 'req-1', text: 'Users can upload PDF feedback attachments' },
      { id: 'req-2', text: 'Page must load within 2 seconds' },
    ];

    assert.deepEqual(
      findInventedNumbers(['Upload a 15MB PDF'], 'File uploads within 500ms', confirmed[0].text),
      ['15', '500']
    );

    const result = sanitizeTestCases(
      [
        {
          requirementId: 'req-1',
          title: 'Upload PDF attachment',
          type: 'edge',
          preconditions: [],
          steps: ['Select a 15MB PDF file'],
          expectedResult: 'Upload completes',
          needsConfirmation: false,
          confirmationNote: null,
        },
        {
          requirementId: 'req-2',
          title: 'Verify load timing',
          type: 'functional',
          preconditions: [],
          steps: ['Open page'],
          expectedResult: 'Page loads in under 2 seconds',
          needsConfirmation: false,
          confirmationNote: null,
        },
      ],
      confirmed
    );

    assert.equal(result[0].needsConfirmation, true);
    assert.match(result[0].confirmationNote, /15/);
    assert.equal(result[1].needsConfirmation, false);
    assert.equal(result[1].confirmationNote, null);
  });
});

describe('buildFallbackTestCases', () => {
  it('returns one generic functional test case per confirmed requirement', () => {
    const confirmed = [
      { id: 'req-a', text: 'Users can reset their password' },
      { id: 'req-b', text: 'Admin can export audit logs' },
    ];

    const fallback = buildFallbackTestCases(confirmed);
    assert.equal(fallback.length, 2);
    assert.equal(fallback[0].requirementId, 'req-a');
    assert.equal(fallback[0].title, 'Verify that Users can reset their password');
    assert.equal(fallback[0].type, 'functional');
    assert.equal(fallback[0].steps.length, 2);
    assert.equal(fallback[0].needsConfirmation, false);
    assert.equal(fallback[1].requirementId, 'req-b');
  });
});
