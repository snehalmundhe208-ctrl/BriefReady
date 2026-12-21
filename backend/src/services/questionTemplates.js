export const QUESTION_TEMPLATES = {
  pages: 'Which pages should be included in the project?',
  features: 'Which main features must work on day one?',
  contentOwner: 'Who will provide the text, images, and branding?',
  deadline: 'What is the target launch date or deadline?',
  budget: 'What is the expected budget range for this project?',
  definitionOfDone: 'How will you decide the project is complete?',
};

export const QUESTION_TEMPLATE_META = {
  pages: {
    category: 'Scope',
    why: 'Knowing the page count helps estimate design and build effort.',
    options: ['1 to 3 pages', '4 to 7 pages', '8 or more pages'],
  },
  features: {
    category: 'Features',
    why: 'Must-have features determine the core scope and technical setup.',
    options: [],
  },
  contentOwner: {
    category: 'Content',
    why: 'Missing text or images often delays launch dates.',
    options: ['We will provide everything', 'We need help writing copy', 'We have partial content'],
  },
  deadline: {
    category: 'Timeline',
    why: 'Your target date sets the pace and what fits in version one.',
    options: ['Within 2 weeks', 'In 1 to 2 months', 'Flexible timeline'],
  },
  budget: {
    category: 'Budget',
    why: 'A budget range helps suggest the right approach without overbuilding.',
    options: ['Under $2,000', '$2,000 to $5,000', 'Over $5,000'],
  },
  definitionOfDone: {
    category: 'Scope',
    why: 'Clear sign-off criteria prevent misunderstandings at handoff.',
    options: ['Live and tested on mobile', 'Approved by our team', 'Includes training handoff'],
  },
};

export const VAGUE_WORD_QUESTIONS = {
  modern: 'What does modern mean to you? Share example sites.',
  simple: 'Which parts should be simple or minimal?',
  ASAP: 'What exact date do you mean by ASAP?',
  quickly: 'What exact timeline or launch date do you need?',
  nice: 'What visual style looks nice to you?',
  clean: 'Can you share examples of a clean layout?',
  good: 'What specific result would feel good to you?',
};

export const VAGUE_WORD_META = {
  modern: {
    category: 'Design',
    why: 'Design taste varies, so examples prevent costly redesigns.',
    options: ['Bold and visual', 'Minimal and airy', 'Corporate and structured'],
  },
  simple: {
    category: 'Scope',
    why: 'Defining what stays simple avoids cutting needed features later.',
    options: ['Fewer pages', 'Minimal visual design', 'Fewer user steps'],
  },
  ASAP: {
    category: 'Timeline',
    why: 'Urgent timelines may require splitting work into phases.',
    options: ['This week', 'Within 2 weeks', 'Within 1 month'],
  },
  quickly: {
    category: 'Timeline',
    why: 'A concrete target date helps plan realistic milestones.',
    options: ['Within 2 weeks', 'Within 1 month', 'Within 2 months'],
  },
  nice: {
    category: 'Design',
    why: 'Clarifying visual expectations avoids subjective rework.',
    options: ['Bright and welcoming', 'Sleek and dark', 'Classic and trustworthy'],
  },
  clean: {
    category: 'Design',
    why: 'Layout references align expectations before design starts.',
    options: ['Lots of whitespace', 'Card-based grid', 'Single-column focus'],
  },
  good: {
    category: 'Scope',
    why: 'Measurable outcomes keep the team focused on what matters.',
    options: ['More customer inquiries', 'Faster user tasks', 'Professional brand look'],
  },
};
