export function tokenizeChatText(message, choices = []) {
  const escaped = choices.map((choice) => choice.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`print\\([^\\n)]*\\)${escaped.length ? `|${escaped.join('|')}` : ''}`, 'g');
  const tokens = [];
  let position = 0;
  for (const match of message.matchAll(pattern)) {
    if (match.index > position) tokens.push({ type: 'text', value: message.slice(position, match.index) });
    const value = match[0];
    const quoted = value.match(/^print\("([^"]*)"\)$/);
    tokens.push(value.startsWith('print(')
      ? { type: 'code', value, answer: quoted?.[1] }
      : { type: 'choice', value });
    position = match.index + value.length;
  }
  if (position < message.length) tokens.push({ type: 'text', value: message.slice(position) });
  return tokens;
}
