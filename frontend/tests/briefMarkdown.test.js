import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBriefMarkdown,
  buildChecklistMarkdown,
} from '../src/utils/briefMarkdown.js';

describe('briefMarkdown', () => {
  const sampleBrief = {
    title: 'Acme Website',
    version: 3,
    description: 'Marketing website for Acme.',
    deliverables: [
      {
        requirementId: 'r1',
        text: 'Build a modern website quickly',
        quote: 'Build a modern website quickly',
      },
    ],
    structuredFields: {
      fields: [
        {
          key: 'deliverable',
          label: 'Deliverable',
          status: 'From client request',
          effectiveValue: 'Build a modern website quickly',
          values: [{ quote: 'Build a modern website quickly' }],
        },
        {
          key: 'budget',
          label: 'Budget',
          status: 'To be confirmed',
          effectiveValue: 'To be confirmed',
          values: [],
        },
      ],
      openPoints: [
        {
          requirementId: 'r2',
          category: 'MISSING',
          text: 'Project budget not specified',
          quote: null,
        },
      ],
    },
    clientQuestions: [
      {
        id: 'q1',
        questionText: 'What is your target budget?',
        response: null,
      },
    ],
  };

  it('builds clean markdown with structured fields, quotes, open points, and questions', () => {
    const md = buildBriefMarkdown({
      project: { clientName: 'Acme Corp' },
      brief: sampleBrief,
    });

    assert.match(md, /# Acme Website/);
    assert.match(md, /Client: Acme Corp \| Version 3/);
    assert.match(md, /Fields marked To be confirmed need the client's answer/);
    assert.match(md, /\*\*Deliverable\*\* \(From client request\): Build a modern website quickly/);
    assert.match(md, /> "Build a modern website quickly"/);
    assert.match(md, /\*\*Budget\*\* \(To be confirmed\): To be confirmed/);
    assert.match(md, /## Open points/);
    assert.match(md, /\*\*\[MISSING\]\*\* Project budget not specified/);
    assert.match(md, /1\. \*\*What is your target budget\?\*\*/);
  });

  it('builds clean deliverables checklist markdown', () => {
    const checklist = buildChecklistMarkdown({
      project: { clientName: 'Acme Corp' },
      brief: sampleBrief,
    });
    assert.match(checklist, /# Acme Website — Deliverables checklist/);
    assert.match(checklist, /- \[ \] Build a modern website quickly — _"Build a modern website quickly"_/);
  });
});
