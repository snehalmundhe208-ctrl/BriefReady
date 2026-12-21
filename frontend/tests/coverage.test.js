import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  KEY_DECISIONS,
  computeCoverage,
  getReadinessLabel,
} from '../src/utils/coverage.js';

describe('computeCoverage', () => {
  it('handles 0 requirements without NaN and defaults all decisions to Missing', () => {
    const result = computeCoverage([]);

    assert.equal(result.total, 0);
    assert.deepEqual(result.counts, {
      confirmed: 0,
      unclear: 0,
      missing: 0,
      total: 0,
    });
    assert.deepEqual(result.percentages, {
      confirmed: 0,
      unclear: 0,
      missing: 0,
    });
    assert.equal(Number.isNaN(result.percentages.confirmed), false);
    assert.equal(Number.isNaN(result.readinessScore), false);
    assert.equal(result.readinessScore, 0);
    assert.equal(result.readinessLabel, 'Not ready to start');
    assert.equal(result.decisions.length, KEY_DECISIONS.length);
    for (const d of result.decisions) {
      assert.equal(d.status, 'Missing');
      assert.equal(d.quote, null);
    }
    assert.deepEqual(result.needsAttention, []);
  });

  it('computes counts, percentages, and needsAttention accurately', () => {
    const result = computeCoverage([
      {
        id: '1',
        text: 'Include Home and Contact pages',
        originalQuote: 'We need Home and Contact pages',
        category: 'CONFIRMED',
      },
      {
        id: '2',
        text: 'Users can upload PDF attachments',
        originalQuote: 'Clients upload PDF attachments',
        category: 'CONFIRMED',
      },
      {
        id: '3',
        text: 'Launch timeline maybe next quarter',
        originalQuote: 'Launch maybe next quarter',
        category: 'UNCLEAR',
      },
      {
        id: '4',
        text: 'Budget range has not been specified',
        originalQuote: null,
        category: 'MISSING',
      },
    ]);

    assert.deepEqual(result.counts, {
      confirmed: 2,
      unclear: 1,
      missing: 1,
      total: 4,
    });
    assert.deepEqual(result.percentages, {
      confirmed: 50,
      unclear: 25,
      missing: 25,
    });
    assert.equal(result.needsAttention.length, 2);
    assert.deepEqual(
      result.needsAttention.map((item) => item.id),
      ['3', '4']
    );

    const pages = result.decisions.find((d) => d.key === 'pages');
    assert.equal(pages.status, 'Confirmed');
    assert.equal(pages.quote, 'We need Home and Contact pages');

    const deadline = result.decisions.find((d) => d.key === 'deadline');
    assert.equal(deadline.status, 'Unclear');
    assert.equal(deadline.quote, 'Launch maybe next quarter');

    const content = result.decisions.find((d) => d.key === 'contentOwner');
    assert.equal(content.status, 'Missing');
    assert.equal(content.quote, null);
  });

  it('marks a decision Confirmed when any matching CONFIRMED requirement exists even if an UNCLEAR one also matches', () => {
    const result = computeCoverage([
      {
        id: 'u-budget',
        text: 'Budget is around something flexible',
        originalQuote: 'Budget maybe flexible',
        category: 'UNCLEAR',
      },
      {
        id: 'c-budget',
        text: 'Approved fixed budget of $10,000',
        originalQuote: 'Fixed budget is $10,000',
        category: 'CONFIRMED',
      },
    ]);

    const budget = result.decisions.find((d) => d.key === 'budget');
    assert.equal(budget.status, 'Confirmed');
    assert.equal(budget.quote, 'Fixed budget is $10,000');
  });

  it('classifies readiness thresholds accurately at 39, 40, 74, and 75', () => {
    assert.equal(getReadinessLabel(39), 'Not ready to start');
    assert.equal(getReadinessLabel(40), 'Needs clarification');
    assert.equal(getReadinessLabel(74), 'Needs clarification');
    assert.equal(getReadinessLabel(75), 'Ready to scope');
  });

  it('does not falsely match Pricing page as Budget or Target launch as Definition of done', () => {
    const result = computeCoverage([
      {
        id: 'p1',
        text: 'Include Home, Pricing, and Contact pages',
        originalQuote: 'Pages needed: Home, Pricing, Contact',
        category: 'CONFIRMED',
      },
      {
        id: 'd1',
        text: 'Target launch timeline is unclear',
        originalQuote: 'Maybe sometime next quarter',
        category: 'UNCLEAR',
      },
    ]);

    assert.equal(result.decisions.find((d) => d.key === 'pages').status, 'Confirmed');
    assert.equal(result.decisions.find((d) => d.key === 'budget').status, 'Missing');
    assert.equal(result.decisions.find((d) => d.key === 'deadline').status, 'Unclear');
    assert.equal(result.decisions.find((d) => d.key === 'definitionOfDone').status, 'Missing');
  });
});
