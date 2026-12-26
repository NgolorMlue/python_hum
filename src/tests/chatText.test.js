import assert from 'node:assert/strict';
import test from 'node:test';
import { tokenizeChatText } from '../ui/chatText.js';

test('Merchant reply marks choices and the value inside example code', () => {
  const tokens = tokenizeChatText(
    'Type Hello!, Hi!, Good morning! inside the double quotes. Example:\nprint("Hi!")',
    ['Hello!', 'Hi!', 'Good morning!'],
  );
  assert.deepEqual(tokens.filter((token) => token.type === 'choice').map((token) => token.value),
    ['Hello!', 'Hi!', 'Good morning!']);
  assert.deepEqual(tokens.at(-1), { type: 'code', value: 'print("Hi!")', answer: 'Hi!' });
});

test('Merchant text remains plain content when no choice or code matches', () => {
  assert.deepEqual(tokenizeChatText('<hello>', ['Hi!']), [{ type: 'text', value: '<hello>' }]);
});
