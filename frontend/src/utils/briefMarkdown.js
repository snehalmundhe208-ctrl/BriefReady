function getStructuredFields(brief) {
  return Array.isArray(brief?.structuredFields?.fields)
    ? brief.structuredFields.fields
    : [];
}

function getOpenPoints(brief) {
  if (Array.isArray(brief?.structuredFields?.openPoints)) {
    return brief.structuredFields.openPoints;
  }
  return Array.isArray(brief?.unresolvedRequirements)
    ? brief.unresolvedRequirements
    : [];
}

function getDeliverables(brief) {
  if (Array.isArray(brief?.deliverables) && brief.deliverables.length > 0) {
    return brief.deliverables;
  }
  if (Array.isArray(brief?.structuredFields?.deliverablesChecklist)) {
    return brief.structuredFields.deliverablesChecklist;
  }
  return [];
}

export function buildBriefMarkdown({ project, brief }) {
  if (!brief) return '';

  const lines = [];
  const title = brief.title || project?.title || 'Project Brief';
  lines.push(`# ${title}`);

  const meta = [];
  if (project?.clientName) meta.push(`Client: ${project.clientName}`);
  if (brief.version) meta.push(`Version ${brief.version}`);
  if (meta.length > 0) {
    lines.push(meta.join(' | '));
  }

  lines.push('');
  lines.push(
    '> This brief contains only details stated by the client. Fields marked To be confirmed need the client\'s answer.'
  );

  if (brief.description) {
    lines.push('');
    lines.push('## Project overview');
    lines.push(brief.description);
  }

  const fields = getStructuredFields(brief);
  if (fields.length > 0) {
    lines.push('');
    lines.push('## Structured brief');
    for (const field of fields) {
      const value = field.effectiveValue || field.displayValue || 'To be confirmed';
      const formattedValue = value.includes('\n')
        ? `\n${value
            .split('\n')
            .map((line) => `  ${line}`)
            .join('\n')}`
        : ` ${value}`;
      lines.push(`- **${field.label}** (${field.status}):${formattedValue}`);

      const quotes = Array.isArray(field.values)
        ? field.values.map((v) => v.quote).filter(Boolean)
        : [];
      for (const quote of quotes) {
        lines.push(`  > "${quote}"`);
      }
    }
  }

  const deliverables = getDeliverables(brief);
  lines.push('');
  lines.push('## Deliverables checklist');
  if (deliverables.length === 0) {
    lines.push('- To be confirmed');
  } else {
    for (const item of deliverables) {
      const text = typeof item === 'string' ? item : item.text || item.title || '';
      const quote =
        typeof item === 'object' && item ? item.quote || item.originalQuote : null;
      lines.push(quote ? `- [ ] ${text} — _"${quote}"_` : `- [ ] ${text}`);
    }
  }

  const openPoints = getOpenPoints(brief);
  lines.push('');
  lines.push('## Open points (Unclear & Missing)');
  if (openPoints.length === 0) {
    lines.push('All identified requirements are confirmed.');
  } else {
    for (const point of openPoints) {
      const quote = point.quote || point.originalQuote || null;
      lines.push(`- **[${point.category}]** ${point.text}`);
      if (quote) {
        lines.push(`  > "${quote}"`);
      }
    }
  }

  const questions = Array.isArray(brief.clientQuestions) ? brief.clientQuestions : [];
  lines.push('');
  lines.push('## Client questions & responses');
  if (questions.length === 0) {
    lines.push('No client questions recorded.');
  } else {
    questions.forEach((q, idx) => {
      lines.push(`${idx + 1}. **${q.questionText}**`);
      const answer = q.response?.responseText
        ? q.response.responseText
        : '_Awaiting client response._';
      lines.push(`   ${answer}`);
    });
  }

  return lines.join('\n');
}

export function buildChecklistMarkdown({ project, brief }) {
  if (!brief) return '';

  const title = brief.title || project?.title || 'Project Brief';
  const deliverables = getDeliverables(brief);
  const lines = [`# ${title} — Deliverables checklist`, ''];

  if (deliverables.length === 0) {
    lines.push('_No confirmed deliverables yet._');
    return lines.join('\n');
  }

  for (const item of deliverables) {
    const text = typeof item === 'string' ? item : item.text || item.title || '';
    const quote =
      typeof item === 'object' && item ? item.quote || item.originalQuote : null;
    lines.push(quote ? `- [ ] ${text} — _"${quote}"_` : `- [ ] ${text}`);
  }

  return lines.join('\n');
}
