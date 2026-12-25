import { withEmoji } from './smileys';

describe('withEmoji', () => {
  it.each([
    ['Nice :)', 'Nice 🙂'],
    [':) :D <3', '🙂 😄 ❤️'],
    ['I <3 this\n:P', 'I ❤️ this\n😛'],
    ['http://example.com/:)', 'http://example.com/:)'],
    ['f(x:) is 8:30', 'f(x:) is 8:30'],
    ['Nothing here', 'Nothing here'],
  ])('turns %j into %j', (text, result) => {
    expect(withEmoji(text)).toBe(result);
  });
});
