const LETTERS = ['a', 'b', 'c', 'd', 'e'];

function buildOptionList(options) {
  if (!Array.isArray(options) || options.length === 0) {
    return [];
  }
  const list = options.slice(0, 4).map((opt, idx) => ({
    letter: LETTERS[idx] || String.fromCharCode(97 + idx),
    label: opt,
  }));
  const nextIdx = list.length;
  list.push({
    letter: LETTERS[nextIdx] || String.fromCharCode(97 + nextIdx),
    label: 'Something else',
  });
  return list;
}

function formatQuestionBlock(item, index, { tone, format }) {
  const num = index + 1;
  const optionItems = buildOptionList(item.options);

  if (format === 'whatsapp') {
    const inlineOpts = optionItems.length
      ? ` (${optionItems.map((o) => `${o.letter}) ${o.label}`).join(' / ')})`
      : '';
    if (tone === 'whatsapp_short') {
      return `${num}. ${item.question}${inlineOpts}`;
    }
    if (tone === 'formal') {
      return `${num}. Could you please confirm: ${item.question}${inlineOpts}`;
    }
    return `${num}. ${item.question}${inlineOpts}`;
  }

  const lines = [];
  if (tone === 'formal') {
    lines.push(`${num}. Could you please confirm: ${item.question}`);
  } else {
    lines.push(`${num}. ${item.question}`);
  }

  if (optionItems.length > 0) {
    for (const opt of optionItems) {
      lines.push(`   ${opt.letter}) ${opt.label}`);
    }
  }

  return lines.join('\n');
}

function getToneWrapper(tone) {
  if (tone === 'formal') {
    return {
      greeting:
        'Hello,\n\nThank you for sharing your project details. Before we finalize the scope, could you please confirm the following points?',
      closing: 'Thank you for your time and clarification.\n\nBest regards,',
    };
  }
  if (tone === 'whatsapp_short') {
    return {
      greeting: '',
      closing: '',
    };
  }
  // friendly (default)
  return {
    greeting:
      'Hi there! Thanks for sending over your project idea. Here are a few quick questions so we get everything right:',
    closing: 'Thanks! Looking forward to your replies.',
  };
}

export function formatQuestions(
  questions,
  { tone = 'friendly', format = 'plain' } = {}
) {
  if (!Array.isArray(questions) || questions.length === 0) {
    return '';
  }

  const { greeting, closing } = getToneWrapper(tone);
  const bodyBlocks = questions.map((item, idx) =>
    formatQuestionBlock(item, idx, { tone, format })
  );

  const separator = format === 'whatsapp' || tone === 'whatsapp_short' ? '\n' : '\n\n';
  const questionsText = bodyBlocks.join(separator);

  const parts = [];
  if (format === 'email') {
    parts.push('Subject: A few questions about your project');
  }
  if (greeting) {
    parts.push(greeting);
  }
  parts.push(questionsText);
  if (closing) {
    parts.push(closing);
  }

  return parts.join('\n\n');
}
