import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAllTestCasesMarkdown,
  buildSingleTestCaseMarkdown,
} from '../src/utils/testCasesMarkdown.js';

describe('testCasesMarkdown', () => {
  const requirements = [
    {
      id: 'req-1',
      text: 'Users can export checklists to CSV',
      originalQuote: 'Clients need CSV export for checklists',
    },
  ];

  const testCases = [
    {
      requirementId: 'req-1',
      title: 'Export checklist as CSV',
      type: 'functional',
      preconditions: ['At least one checklist item exists'],
      steps: ['Open project brief', 'Click Export CSV'],
      expectedResult: 'CSV downloads with all checklist rows',
      needsConfirmation: true,
      confirmationNote: 'Confirm whether client quotes should be a separate column.',
    },
  ];

  it('formats a single test case with numbered steps and confirmation note', () => {
    const md = buildSingleTestCaseMarkdown(testCases[0], requirements[0]);
    assert.match(md, /### Export checklist as CSV/);
    assert.match(md, /\*\*Type:\*\* functional/);
    assert.match(md, /\*\*Requirement:\*\* Users can export checklists to CSV/);
    assert.match(md, /\*\*Needs client confirmation:\*\* Yes — Confirm whether client quotes/);
    assert.match(md, /1\. Open project brief/);
    assert.match(md, /2\. Click Export CSV/);
    assert.match(md, /\*\*Expected result:\*\* CSV downloads with all checklist rows/);
  });

  it('formats all test cases grouped by requirement with draft banner and quotes', () => {
    const md = buildAllTestCasesMarkdown({
      projectTitle: 'Northstar Portal',
      testCases,
      requirements,
    });
    assert.match(md, /# Northstar Portal — Draft test cases/);
    assert.match(md, /> Draft test cases for team review\. Check them before use\./);
    assert.match(md, /## Users can export checklists to CSV/);
    assert.match(md, /> "Clients need CSV export for checklists"/);
    assert.match(md, /### Export checklist as CSV/);
  });
});
