// Made by `tools/fonts.mjs`.

/** The letters in each file. Browsers only load the files with letters that they need. */
const RANGES = [
  'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB',
  'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
];

const faces = (family: string, weight: string, files: readonly string[]) =>
  files
    .map(
      (file, i) =>
        `@font-face{font-family:'${family}';font-weight:${weight};font-display:swap;src:url(/fonts/${file}) format('woff2');unicode-range:${RANGES[i] ?? ''}}`,
    )
    .join('');

export const FONT_FACES = {
  lora: {
    family: "'Lora', Georgia, serif",
    css: faces('Lora', '400 700', [
      'lora-vietnamese-98C22DE8.woff2',
      'lora-latin-ext-2A2D9C22.woff2',
      'lora-latin-DDB8C660.woff2',
    ]),
  },
  playfair: {
    family: "'Playfair Display', Didot, Georgia, serif",
    css: faces('Playfair Display', '400 900', [
      'playfair-display-vietnamese-EF644622.woff2',
      'playfair-display-latin-ext-42898AD4.woff2',
      'playfair-display-latin-E0C764A8.woff2',
    ]),
  },
  hand: {
    family: "'Patrick Hand', 'Segoe Print', 'Bradley Hand', cursive",
    css: faces('Patrick Hand', '400', [
      'patrick-hand-vietnamese-7813E19E.woff2',
      'patrick-hand-latin-ext-C16846BA.woff2',
      'patrick-hand-latin-AC5BC903.woff2',
    ]),
  },
  script: {
    family: "'Dancing Script', 'Brush Script MT', cursive",
    css: faces('Dancing Script', '400 700', [
      'dancing-script-vietnamese-AA3C9DAB.woff2',
      'dancing-script-latin-ext-35F77AD5.woff2',
      'dancing-script-latin-51ACDC0E.woff2',
    ]),
  },
  round: {
    family: "'Baloo 2', 'Arial Rounded MT Bold', sans-serif",
    css: faces('Baloo 2', '400 800', [
      'baloo-2-vietnamese-FB54AF34.woff2',
      'baloo-2-latin-ext-DFD52EE2.woff2',
      'baloo-2-latin-26FB4610.woff2',
    ]),
  },
  comic: {
    family: "'Bangers', Impact, sans-serif",
    css: faces('Bangers', '400', [
      'bangers-vietnamese-3275F18F.woff2',
      'bangers-latin-ext-2C9576BB.woff2',
      'bangers-latin-04F54FF4.woff2',
    ]),
  },
  poster: {
    family: "'Lobster', 'Brush Script MT', cursive",
    css: faces('Lobster', '400', [
      'lobster-vietnamese-9B4B385E.woff2',
      'lobster-latin-ext-51A1F5B2.woff2',
      'lobster-latin-AED68C73.woff2',
    ]),
  },
  typewriter: {
    family: "'Space Mono', 'Courier New', monospace",
    css: faces('Space Mono', '400', [
      'space-mono-vietnamese-A748973D.woff2',
      'space-mono-latin-ext-44AD50C7.woff2',
      'space-mono-latin-FB4A81A2.woff2',
    ]),
  },
  pixel: {
    family: "'VT323', 'Lucida Console', monospace",
    css: faces('VT323', '400', [
      'vt323-vietnamese-84B335A5.woff2',
      'vt323-latin-ext-4435F062.woff2',
      'vt323-latin-8DDBEBCC.woff2',
    ]),
  },
} as const;
