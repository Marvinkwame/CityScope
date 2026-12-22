/** WCAG contrast, for tests that check what is drawn can be read. */
import { expect } from 'vitest';

export type Rgb = [number, number, number];

/** Text smaller than about 24px needs this much contrast (WCAG 2.1 AA, 1.4.3). */
const READABLE = 4.5;

function parseWithAlpha(colour: string): { rgb: Rgb; alpha: number } {
  const hex = /^#([0-9a-f]{6})$/i.exec(colour);
  if (hex) return { rgb: [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)) as Rgb, alpha: 1 };
  const rgb = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/.exec(colour);
  if (rgb) return { rgb: [rgb[1], rgb[2], rgb[3]].map((v) => Math.round(Number(v))) as Rgb, alpha: Number(rgb[4] ?? 1) };
  throw new Error(`unparseable colour ${colour}`);
}

/** The colour's red, green and blue, without its alpha. */
export function parseColour(colour: string): Rgb {
  return parseWithAlpha(colour).rgb;
}

/** `colour` drawn over `under`, at its own alpha times `opacity`. */
export function drawnOver(colour: string, under: Rgb, opacity = 1): Rgb {
  const { rgb, alpha } = parseWithAlpha(colour);
  const a = alpha * opacity;
  return rgb.map((v, i) => Math.round(v * a + under[i] * (1 - a))) as Rgb;
}

function luminance([r, g, b]: Rgb): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const TRANSPARENT = 'rgba(0,0,0,0)';

/** An element's own background. MUI's buttons set theirs through a CSS variable, which draws nothing while it is unset. */
function backgroundOf(style: CSSStyleDeclaration): string {
  const variable = /^var\((--[\w-]+)\)$/.exec(style.backgroundColor);
  return (variable ? style.getPropertyValue(variable[1]).trim() : style.backgroundColor) || TRANSPARENT;
}

/** How an element is drawn: what is under its text, and what the text is drawn with. */
interface Drawn {
  under: Rgb;
  opacity: number;
  hidden: boolean;
  colour: string;
}

/**
 * The contrast of every piece of text inside `root`, as drawn on `surface`:
 * the text's colour, dimmed by the opacity of everything around it, over the
 * backgrounds between it and the surface. Leaves out text only screen readers
 * get, and disabled buttons, which WCAG doesn't ask to be readable.
 */
function textContrasts(root: Element, surface: Rgb): { text: string; contrast: number }[] {
  // jsdom works out styles slowly, so each element is asked once.
  const drawn = new Map<Element, Drawn>();
  const drawnAt = (element: Element): Drawn => {
    const known = drawn.get(element);
    if (known) return known;
    const style = getComputedStyle(element);
    const parent = element === root || !element.parentElement ? null : drawnAt(element.parentElement);
    // The sidebar's sections start transparent and fade in with an animation, which jsdom never runs.
    const fadesIn = style.getPropertyValue('animation').includes('inst-rise');
    const result: Drawn = {
      under: drawnOver(backgroundOf(style), parent?.under ?? surface),
      opacity: (parent?.opacity ?? 1) * (fadesIn ? 1 : Number(style.opacity || 1)),
      hidden: (parent?.hidden ?? false) || style.clip.startsWith('rect(0') || element.matches(':disabled'),
      colour: style.color,
    };
    drawn.set(element, result);
    return result;
  };

  const found: { text: string; contrast: number }[] = [];
  const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (nodes.nextNode()) {
    const text = nodes.currentNode.textContent?.trim();
    const element = nodes.currentNode.parentElement;
    if (!text || !element) continue;
    const { under, opacity, hidden, colour } = drawnAt(element);
    if (!hidden) found.push({ text, contrast: Number(contrast(drawnOver(colour, under, opacity), under).toFixed(2)) });
  }
  return found;
}

/** All the text inside `root` can be read on `surface`. `including` proves that the text a test is about was measured. */
export function expectReadable(root: Element, surface: Rgb, including: readonly string[]) {
  const texts = textContrasts(root, surface);
  expect(texts.map((t) => t.text)).toEqual(expect.arrayContaining([...including]));
  expect(texts.filter((t) => t.contrast < READABLE)).toEqual([]);
}
