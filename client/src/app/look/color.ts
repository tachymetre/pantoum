/** A color as `#rrggbb`. */
export type Hex = string;

type Channels = readonly [number, number, number];

const channelsOf = (color: Hex): Channels => [
  parseInt(color.slice(1, 3), 16),
  parseInt(color.slice(3, 5), 16),
  parseInt(color.slice(5, 7), 16),
];

/** How bright a color appears, from 0 for black to 1 for white, as defined by WCAG. */
export function luminanceOf(color: Hex): number {
  const [red, green, blue] = channelsOf(color).map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as unknown as Channels;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** From 1 for the same color to 21 for black on white. Text needs 4.5. */
export function contrastOf(a: Hex, b: Hex): number {
  const [dark, light] = [luminanceOf(a), luminanceOf(b)].sort((x, y) => x - y) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

/** @param share How much of the second color is in the mix, from 0 to 1. */
export function mix(a: Hex, b: Hex, share: number): Hex {
  const other = channelsOf(b);
  const mixed = channelsOf(a).map((channel, i) =>
    Math.round(channel + ((other[i] ?? 0) - channel) * share)
      .toString(16)
      .padStart(2, '0'),
  );
  return `#${mixed.join('')}`;
}

/** Mixes as little of the second color into the first as it takes to make it fit. */
export function nudge(color: Hex, towards: Hex, fits: (color: Hex) => boolean): Hex {
  if (fits(color)) return color;
  let [tooLittle, enough] = [0, 1];
  for (let i = 0; i < 10; i++) {
    const share = (tooLittle + enough) / 2;
    if (fits(mix(color, towards, share))) enough = share;
    else tooLittle = share;
  }
  return mix(color, towards, enough);
}
