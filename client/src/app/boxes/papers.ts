import type { Color } from '../document/document';

/** The colors of the notes. They are as bright at night as they are during the day. */
export const PAPERS: Readonly<Record<Color, string>> = {
  red: '#ffc9c4',
  orange: '#ffd8a8',
  yellow: '#fff09a',
  green: '#cdf2bd',
  teal: '#b9f0e8',
  blue: '#c5e2ff',
  purple: '#e2d3ff',
  pink: '#ffcfe5',
  gray: '#e6e6ec',
};
