// Copies the fonts that authors can choose, and writes the CSS that loads them:
//
//   node tools/fonts.mjs
//
// The names have a hash of the content, so that browsers can keep the files for good.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

/**
 * Key, package, name, weights, and what to use until it is there. That is always something that the page uses anyway:
 * every font that a browser has to look for on the device takes time, just when the page is about to appear.
 */
const FONTS = [
  ['lora', '@fontsource-variable/lora', 'Lora', '400 700', 'var(--serif)'],
  [
    'playfair',
    '@fontsource-variable/playfair-display',
    'Playfair Display',
    '400 900',
    'var(--serif)',
  ],
  ['hand', '@fontsource/patrick-hand', 'Patrick Hand', '400', 'var(--sans)'],
  ['script', '@fontsource-variable/dancing-script', 'Dancing Script', '400 700', 'var(--sans)'],
  ['round', '@fontsource-variable/baloo-2', 'Baloo 2', '400 800', 'var(--sans)'],
  ['comic', '@fontsource/bangers', 'Bangers', '400', 'var(--sans)'],
  ['poster', '@fontsource/lobster', 'Lobster', '400', 'var(--sans)'],
  ['typewriter', '@fontsource/space-mono', 'Space Mono', '400', 'monospace'],
  ['pixel', '@fontsource/vt323', 'VT323', '400', 'monospace'],
];
const SUBSETS = ['vietnamese', 'latin-ext', 'latin'];

const require = createRequire(import.meta.url);
const root = join(import.meta.dirname, '..');
const folder = join(root, 'public/fonts');
rmSync(folder, { recursive: true, force: true });
mkdirSync(folder, { recursive: true });

const ranges = {};
const lines = [];
const licenses = [];

for (const [key, name, family, weight, fallback] of FONTS) {
  const source = dirname(require.resolve(`${name}/package.json`));
  const id = name.split('/')[1];
  const style = existsSync(join(source, 'wght.css')) ? 'wght' : '400';
  const css = readFileSync(join(source, `${style}.css`), 'utf8');
  const files = SUBSETS.map((subset) => {
    const content = readFileSync(join(source, `files/${id}-${subset}-${style}-normal.woff2`));
    const hash = createHash('sha256').update(content).digest('hex').slice(0, 8).toUpperCase();
    const file = `${id}-${subset}-${hash}.woff2`;
    writeFileSync(join(folder, file), content);
    const block = css.slice(css.indexOf(`/* ${id}-${subset}-${style}-normal */`));
    ranges[subset] = /unicode-range: ([^;]+);/.exec(block)[1];
    return file;
  });
  lines.push(`  ${key}: {
    name: ${JSON.stringify(family)},
    fallback: ${JSON.stringify(fallback)},
    css: faces('${family}', '${weight}', ${JSON.stringify(files)}),
  },`);
  licenses.push(`${family}\n${readFileSync(join(source, 'LICENSE'), 'utf8').split('\n')[0]}`);
}

writeFileSync(
  join(root, 'src/app/look/font-faces.ts'),
  `// Made by \`tools/fonts.mjs\`.

/** The letters in each file. Browsers only load the files with letters that they need. */
const RANGES = ${JSON.stringify(
    SUBSETS.map((subset) => ranges[subset]),
    null,
    2,
  )};

const faces = (family: string, weight: string, files: readonly string[]) =>
  files
    .map(
      (file, i) =>
        \`@font-face{font-family:'\${family}';font-weight:\${weight};font-display:swap;src:url(/fonts/\${file}) format('woff2');unicode-range:\${RANGES[i] ?? ''}}\`,
    )
    .join('');

export const FONT_FACES = {
${lines.join('\n')}
} as const;
`,
);

const text = readFileSync(
  join(dirname(require.resolve('@fontsource/lobster/package.json')), 'LICENSE'),
  'utf8',
);
writeFileSync(
  join(root, 'licenses/fonts.txt'),
  `The fonts in public/fonts come from Fontsource (https://fontsource.org).\n\n${licenses.join('\n\n')}\n\n${text.slice(text.indexOf('This Font Software')).trim()}\n`,
);
