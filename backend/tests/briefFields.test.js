import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BRIEF_FIELD_DEFINITIONS,
  TO_BE_CONFIRMED,
  applyFieldOverrideUpdates,
  buildStructuredFields,
  mergeFieldOverrides,
} from '../src/services/briefFields.js';

describe('buildStructuredFields', () => {
  it('puts "Build a modern website quickly" in Deliverable and leaves all other fields To be confirmed', () => {
    const result = buildStructuredFields([
      {
        id: 'req-1',
        text: 'Build a modern website quickly',
        originalQuote: 'Build a modern website quickly',
        category: 'CONFIRMED',
      },
    ]);

    assert.equal(result.fields.length, BRIEF_FIELD_DEFINITIONS.length);

    const deliverable = result.fields.find((f) => f.key === 'deliverable');
    assert.equal(deliverable.status, 'From client request');
    assert.equal(deliverable.displayValue, 'Build a modern website quickly');
    assert.deepEqual(deliverable.values, [
      {
        text: 'Build a modern website quickly',
        quote: 'Build a modern website quickly',
        requirementId: 'req-1',
      },
    ]);

    for (const field of result.fields) {
      if (field.key === 'deliverable') continue;
      assert.equal(field.status, 'To be confirmed', `${field.key} should be To be confirmed`);
      assert.equal(field.displayValue, TO_BE_CONFIRMED);
      assert.deepEqual(field.values, []);
    }

    assert.equal(result.openPoints.length, 0);
    assert.equal(result.deliverablesChecklist.length, 1);
    assert.equal(result.deliverablesChecklist[0].fieldKey, 'deliverable');
  });

  it('never puts UNCLEAR or MISSING requirements into fields and lists them in openPoints', () => {
    const result = buildStructuredFields([
      {
        id: 'req-unclear',
        text: 'Launch sometime next month maybe',
        originalQuote: 'maybe next month',
        category: 'UNCLEAR',
      },
      {
        id: 'req-missing',
        text: 'Budget has not been specified',
        originalQuote: null,
        category: 'MISSING',
      },
    ]);

    for (const field of result.fields) {
      assert.equal(field.status, 'To be confirmed');
      assert.equal(field.displayValue, TO_BE_CONFIRMED);
      assert.equal(field.values.length, 0);
    }

    assert.deepEqual(result.openPoints, [
      {
        requirementId: 'req-unclear',
        text: 'Launch sometime next month maybe',
        category: 'UNCLEAR',
        quote: 'maybe next month',
      },
      {
        requirementId: 'req-missing',
        text: 'Budget has not been specified',
        category: 'MISSING',
        quote: null,
      },
    ]);
    assert.equal(result.deliverablesChecklist.length, 0);
  });

  it('never drops unmatched confirmed items and classifies deterministic fields', () => {
    const requirements = [
      { id: '1', text: 'Target launch by June 30', originalQuote: 'launch by June 30', category: 'CONFIRMED' },
      { id: '2', text: 'Fixed budget is $4,500', originalQuote: '$4,500', category: 'CONFIRMED' },
      { id: '3', text: 'Client will supply logo and copy', originalQuote: 'we have logo and copy', category: 'CONFIRMED' },
      { id: '4', text: 'Include Home, About, and Contact pages', originalQuote: 'Home, About, Contact', category: 'CONFIRMED' },
      { id: '5', text: 'Clean minimal theme and brand colors', originalQuote: 'minimal theme', category: 'CONFIRMED' },
      { id: '6', text: 'Users can export invoices to CSV', originalQuote: 'export invoices to CSV', category: 'CONFIRMED' },
      { id: '7', text: 'Must operate without third-party trackers', originalQuote: 'no third-party trackers', category: 'CONFIRMED' },
    ];

    const result = buildStructuredFields(requirements);
    const totalPlaced = result.fields.reduce((sum, field) => sum + field.values.length, 0);
    assert.equal(totalPlaced, requirements.length);

    assert.equal(result.fields.find((f) => f.key === 'deadline').values[0].requirementId, '1');
    assert.equal(result.fields.find((f) => f.key === 'budget').values[0].requirementId, '2');
    assert.equal(result.fields.find((f) => f.key === 'contentProvidedBy').values[0].requirementId, '3');
    assert.equal(result.fields.find((f) => f.key === 'pages').values[0].requirementId, '4');
    assert.equal(result.fields.find((f) => f.key === 'style').values[0].requirementId, '5');
    assert.equal(result.fields.find((f) => f.key === 'features').values[0].requirementId, '6');
    assert.equal(result.fields.find((f) => f.key === 'constraints').values[0].requirementId, '7');

    // Deliverables checklist includes Deliverable and Features only
    assert.deepEqual(
      result.deliverablesChecklist.map((d) => d.requirementId),
      ['6']
    );
  });
});

describe('mergeFieldOverrides & applyFieldOverrideUpdates', () => {
  it('preserves overrides across regenerated structured fields and supports clearing', () => {
    const initialOverrides = {
      budget: '$5,000 fixed',
      style: 'Editorial serif with teal accents',
    };

    // Simulate regeneration after new requirements arrive
    const regenerated = buildStructuredFields([
      {
        id: 'req-1',
        text: 'Build a SaaS customer portal',
        originalQuote: 'Build a SaaS customer portal',
        category: 'CONFIRMED',
      },
    ]);

    const merged = mergeFieldOverrides(regenerated, initialOverrides);

    const deliverable = merged.fields.find((f) => f.key === 'deliverable');
    assert.equal(deliverable.effectiveValue, 'Build a SaaS customer portal');
    assert.equal(deliverable.status, 'From client request');
    assert.equal(deliverable.isEdited, false);

    const budget = merged.fields.find((f) => f.key === 'budget');
    assert.equal(budget.effectiveValue, '$5,000 fixed');
    assert.equal(budget.baseStatus, 'To be confirmed');
    assert.equal(budget.status, 'Edited by you');
    assert.equal(budget.isEdited, true);

    const style = merged.fields.find((f) => f.key === 'style');
    assert.equal(style.effectiveValue, 'Editorial serif with teal accents');
    assert.equal(style.isEdited, true);

    const afterClear = applyFieldOverrideUpdates(initialOverrides, {
      budget: null,
      unknownKey: 'ignored',
    });
    assert.deepEqual(afterClear, { style: 'Editorial serif with teal accents' });

    const reMerged = mergeFieldOverrides(regenerated, afterClear);
    assert.equal(reMerged.fields.find((f) => f.key === 'budget').effectiveValue, TO_BE_CONFIRMED);
    assert.equal(reMerged.fields.find((f) => f.key === 'budget').isEdited, false);
  });
});
