const rawBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
const API_BASE = rawBase.endsWith('/api') ? rawBase : `${rawBase}/api`;

async function postJson(path, body) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      data?.error?.message ||
      data?.message ||
      `Request failed (${response.status}). Please try again.`;
    throw new Error(message);
  }

  return data;
}

export async function analyzeRequirementsApi(text) {
  return postJson('/requirements', { text });
}

export async function generateQuestionsApi({
  text,
  requirements,
  previousQuestions = [],
  attempt = 0,
  answers = [],
}) {
  const payload = {
    text,
    requirements,
    previousQuestions,
    attempt,
  };
  if (Array.isArray(answers) && answers.length > 0) {
    payload.answers = answers;
  }
  return postJson('/questions', payload);
}
