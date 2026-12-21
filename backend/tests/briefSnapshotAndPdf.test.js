import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildBriefSnapshot, enrichBriefWithStructuredFields } from '../src/services/brief.service.js';
import { updateBriefFieldsSchema } from '../src/validators/schemas.js';
import { generateBriefPdfBuffer } from '../src/services/pdfExport.service.js';

describe('buildBriefSnapshot', () => {
  it('derives deliverables strictly from confirmed Deliverable/Features in client wording without invented labels', () => {
    const snapshot = buildBriefSnapshot({
      title: 'Acme Portal',
      description: 'Portal build',
      requirements: [
        {
          id: 'req-1',
          text: 'Build a modern website quickly',
          originalText: 'Build a modern website quickly',
          originalQuote: 'Build a modern website quickly',
          category: 'CONFIRMED',
          source: 'MANUAL',
          isEdited: false,
          updatedAt: new Date(),
        },
        {
          id: 'req-2',
          text: 'Include role-based access control',
          originalText: 'Include role-based access control',
          originalQuote: 'Need role-based access control for staff',
          category: 'CONFIRMED',
          source: 'AI',
          isEdited: false,
          updatedAt: new Date(),
        },
        {
          id: 'req-3',
          text: 'Budget not confirmed',
          originalText: 'Budget not confirmed',
          originalQuote: null,
          category: 'MISSING',
          source: 'HEURISTIC',
          isEdited: false,
          updatedAt: new Date(),
        },
      ],
      questions: [],
    });

    assert.equal(snapshot.deliverables.length, 2);
    assert.deepEqual(snapshot.deliverables[0], {
      requirementId: 'req-1',
      text: 'Build a modern website quickly',
      quote: 'Build a modern website quickly',
      originalQuote: 'Build a modern website quickly',
      fieldKey: 'deliverable',
      fieldLabel: 'Deliverable',
    });
    assert.equal(snapshot.deliverables[1].text, 'Include role-based access control');
    assert.equal(snapshot.deliverables[1].originalQuote, 'Need role-based access control for staff');
    assert.equal(
      snapshot.deliverables.some((d) => d.title === 'Responsive web application interface'),
      false
    );

    const enriched = enrichBriefWithStructuredFields({
      ...snapshot,
      fieldOverrides: { budget: '$8,000' },
    });
    const budgetField = enriched.structuredFields.fields.find((f) => f.key === 'budget');
    assert.equal(budgetField.effectiveValue, '$8,000');
    assert.equal(budgetField.status, 'Edited by you');
  });
});

describe('updateBriefFieldsSchema', () => {
  it('accepts valid field keys and rejects unknown keys or >2000 character values', () => {
    const ok = updateBriefFieldsSchema.safeParse({
      fieldOverrides: {
        budget: '$10,000',
        deadline: null,
      },
    });
    assert.equal(ok.success, true);

    const unknown = updateBriefFieldsSchema.safeParse({
      fieldOverrides: {
        inventedField: 'Nope',
      },
    });
    assert.equal(unknown.success, false);

    const tooLong = updateBriefFieldsSchema.safeParse({
      fieldOverrides: {
        deliverable: 'a'.repeat(2001),
      },
    });
    assert.equal(tooLong.success, false);

    const empty = updateBriefFieldsSchema.safeParse({
      fieldOverrides: {},
    });
    assert.equal(empty.success, false);
  });
});

describe('generateBriefPdfBuffer', () => {
  it('generates a valid PDF buffer including structured fields and overrides', async () => {
    const snapshot = buildBriefSnapshot({
      title: 'Acme Website',
      description: 'Marketing site rebuild',
      requirements: [
        {
          id: 'req-1',
          text: 'Build a modern website quickly',
          originalQuote: 'Build a modern website quickly',
          category: 'CONFIRMED',
        },
      ],
      questions: [],
    });

    const enriched = enrichBriefWithStructuredFields({
      ...snapshot,
      version: 2,
      updatedAt: new Date(),
      fieldOverrides: { deadline: 'May 30, 2027' },
    });

    const pdf = await generateBriefPdfBuffer({
      project: { clientName: 'Acme Corp', status: 'ACTIVE' },
      brief: enriched,
    });

    assert.ok(Buffer.isBuffer(pdf));
    assert.equal(pdf.subarray(0, 5).toString('utf8'), '%PDF-');
    assert.ok(pdf.length > 1000);
  });
});
