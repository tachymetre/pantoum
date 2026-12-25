// Makes the list for the emoji picker out of emojibase-data, which is five times as large:
//
//   node tools/emoji.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

/** Newer ones are still empty boxes on many computers. */
const NEWEST = 15;

const NAMES = {
  'smileys-emotion': 'Smileys',
  'people-body': 'People',
  'animals-nature': 'Nature',
  'food-drink': 'Food',
  'travel-places': 'Places',
  activities: 'Fun',
  objects: 'Things',
  symbols: 'Symbols',
  flags: 'Flags',
};

const require = createRequire(import.meta.url);
const { groups } = require('emojibase-data/en/messages.json');
const emoji = require('emojibase-data/en/data.json');

const result = Object.entries(NAMES).map(([key, name]) => {
  const group = groups.find((group) => group.key === key).order;
  const list = emoji
    .filter((entry) => entry.group === group && entry.version <= NEWEST)
    .sort((a, b) => a.order - b.order)
    // First its name, then other words that people may look for.
    .map(({ emoji, label, tags = [] }) => [
      emoji,
      [label, ...tags.filter((tag) => !label.includes(tag))].join(', '),
    ]);
  return [name, list];
});

const file = new URL('../src/app/composer/emoji.json', import.meta.url);
writeFileSync(file, JSON.stringify(result));
console.log(`${result.flatMap(([, list]) => list).length} emoji`);
