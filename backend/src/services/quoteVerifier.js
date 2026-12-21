export function verifyQuote(quote, sourceText) {
  if (typeof quote !== 'string' || typeof sourceText !== 'string') {
    return false;
  }

  const trimmed = quote.trim();
  if (!trimmed) {
    return false;
  }

  return sourceText.includes(trimmed);
}
