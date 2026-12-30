import type { Enums } from '@/types/database';

export type CardFinish = Enums<'card_finish_type'>;
export type CardShade = Enums<'card_shade_type'>;
export type BackgroundType = Enums<'background_type'>;

export type SolidPalette = {
  id: string;
  label: string;
  type: 'solid';
  value: string;
};

export type GradientPalette = {
  id: string;
  label: string;
  type: 'gradient';
  value: [string, string, ...string[]];
  angle?: number;
};

export type CardPalette = SolidPalette | GradientPalette;

export type CardFinishMeta = {
  id: CardFinish;
  label: string;
  tagline: string;
  badge?: string;
};

export type CardShadeMeta = {
  id: CardShade;
  label: string;
  overlayOpacity: number;
};

/**
 * 3-step atmospheric tint/glaze that deepens any palette cleanly.
 */
export const CARD_SHADES: CardShadeMeta[] = [
  { id: 'vivid', label: 'Vivid', overlayOpacity: 0 },
  { id: 'deep', label: 'Deep', overlayOpacity: 0.34 },
  { id: 'noir', label: 'Noir', overlayOpacity: 0.6 },
];

export function getShadeOpacity(shade: CardShade = 'vivid'): number {
  return CARD_SHADES.find((s) => s.id === shade)?.overlayOpacity ?? 0;
}

/**
 * Marvel Snap-inspired card finish system with 3D parallax text depth.
 */
export const CARD_FINISHES: CardFinishMeta[] = [
  { id: 'matte', label: 'Matte', tagline: 'Clean editorial poster' },
  { id: 'shimmer', label: 'Shimmer', tagline: 'Floating text + light sweep' },
  { id: 'aurora', label: 'Aurora', tagline: 'Living nebula + 3D drift' },
  { id: 'prism_foil', label: 'Prism Foil', tagline: 'Tilt-reactive 3D holo', badge: '3D' },
];

export const GRADIENT_PALETTES: GradientPalette[] = [
  { id: 'crimson_dusk', label: 'Crimson', type: 'gradient', value: ['#FF385C', '#8E1A2E'], angle: 135 },
  { id: 'sunlit_yellow', label: 'Sunlit', type: 'gradient', value: ['#FFE566', '#F5B700'], angle: 135 },
  { id: 'honey_gold', label: 'Honey', type: 'gradient', value: ['#D98A00', '#6B3300'], angle: 145 },
  { id: 'marigold_sunset', label: 'Marigold', type: 'gradient', value: ['#FF9F1C', '#C9184A'], angle: 135 },
  { id: 'midnight_iris', label: 'Iris', type: 'gradient', value: ['#5856D6', '#161433'], angle: 145 },
  { id: 'velvet_plum', label: 'Plum', type: 'gradient', value: ['#9E1F47', '#2D1B69'], angle: 125 },
  { id: 'ocean_abyss', label: 'Abyss', type: 'gradient', value: ['#007AFF', '#081A33'], angle: 150 },
  { id: 'electric_cyan', label: 'Cyan', type: 'gradient', value: ['#00C2FF', '#004B7A'], angle: 140 },
  { id: 'soft_mint', label: 'Mint', type: 'gradient', value: ['#B7F4D8', '#5EEAD4'], angle: 135 },
  { id: 'peach_bloom', label: 'Peach', type: 'gradient', value: ['#FFD6BA', '#FF9F80'], angle: 135 },
  { id: 'ember_rose', label: 'Ember', type: 'gradient', value: ['#FF6B35', '#D90429'], angle: 135 },
  { id: 'teal_eclipse', label: 'Eclipse', type: 'gradient', value: ['#17A697', '#0A1F24'], angle: 145 },
  { id: 'violet_haze', label: 'Haze', type: 'gradient', value: ['#AF52DE', '#261447'], angle: 135 },
  { id: 'obsidian_slate', label: 'Obsidian', type: 'gradient', value: ['#323236', '#0A0A0C'], angle: 160 },
];

export const SOLID_PALETTES: SolidPalette[] = [
  { id: 'charcoal', label: 'Charcoal', type: 'solid', value: '#1C1C1E' },
  { id: 'solar_yellow', label: 'Solar', type: 'solid', value: '#FFD60A' },
  { id: 'warm_cream', label: 'Cream', type: 'solid', value: '#F5EFE2' },
  { id: 'nana_rose', label: 'Rose', type: 'solid', value: '#FF385C' },
  { id: 'deep_wine', label: 'Wine', type: 'solid', value: '#8E1A2E' },
  { id: 'indigo_dark', label: 'Indigo', type: 'solid', value: '#2D1B69' },
  { id: 'navy_ink', label: 'Navy', type: 'solid', value: '#1A3A5C' },
  { id: 'pine_dark', label: 'Pine', type: 'solid', value: '#1A4D2E' },
  { id: 'burnt_ochre', label: 'Amber', type: 'solid', value: '#8A4500' },
  { id: 'graphite', label: 'Graphite', type: 'solid', value: '#2C2C2E' },
];

export const ALL_PALETTES: CardPalette[] = [...GRADIENT_PALETTES, ...SOLID_PALETTES];

/** Muted dark gradients automatically assigned to L1 replies */
export const REPLY_GRADIENTS: GradientPalette[] = [
  { id: 'reply_maroon', label: 'Maroon', type: 'gradient', value: ['#221418', '#130C0E'], angle: 0 },
  { id: 'reply_teal', label: 'Teal', type: 'gradient', value: ['#102026', '#0A1214'], angle: 0 },
  { id: 'reply_purple', label: 'Purple', type: 'gradient', value: ['#1D1628', '#0E0A14'], angle: 0 },
  { id: 'reply_amber', label: 'Amber', type: 'gradient', value: ['#221B14', '#140E0A'], angle: 0 },
  { id: 'reply_green', label: 'Green', type: 'gradient', value: ['#122017', '#0A120E'], angle: 0 },
  { id: 'reply_slate', label: 'Slate', type: 'gradient', value: ['#141923', '#0A0E14'], angle: 0 },
];

export function pickRandomReplyGradient(): GradientPalette {
  return REPLY_GRADIENTS[Math.floor(Math.random() * REPLY_GRADIENTS.length)];
}

export function serializeBackground(palette: CardPalette): {
  background_type: BackgroundType;
  background_value: string;
} {
  if (palette.type === 'gradient') {
    return {
      background_type: 'gradient',
      background_value: JSON.stringify(palette.value),
    };
  }
  return {
    background_type: 'solid',
    background_value: palette.value,
  };
}

export function parseGradientColors(
  value: string,
  fallback: [string, string] = ['#1C1C1E', '#2C2C2E'],
): [string, string, ...string[]] {
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed) && parsed.length >= 2) {
      return parsed as [string, string, ...string[]];
    }
  } catch {
    // Fall back gracefully
  }
  return fallback;
}

export function getSwatchColor(type: BackgroundType, value: string): string {
  if (type === 'gradient') {
    return parseGradientColors(value)[0];
  }
  return value || '#2C2C2E';
}

export function angleToGradientPoints(angle = 135): {
  start: { x: number; y: number };
  end: { x: number; y: number };
} {
  const rad = ((angle - 90) * Math.PI) / 180;
  const x = Math.cos(rad);
  const y = Math.sin(rad);
  return {
    start: { x: 0.5 - x / 2, y: 0.5 - y / 2 },
    end: { x: 0.5 + x / 2, y: 0.5 + y / 2 },
  };
}

// ---------------------------------------------------------------------------
// Perceptual Luminance Engine (Option C: auto dark ink on bright yellow/cream,
// automatically flips back to crisp white ink when dimmed to Deep or Noir)
// ---------------------------------------------------------------------------

function hexToLuminance(hex: string): number {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return 0.15;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function shouldUseDarkInk(
  backgroundType: BackgroundType,
  backgroundValue: string,
  shade: CardShade = 'vivid',
): boolean {
  const colors =
    backgroundType === 'gradient'
      ? parseGradientColors(backgroundValue)
      : [backgroundValue || '#1C1C1E'];

  const avgLum = colors.reduce((acc, c) => acc + hexToLuminance(c), 0) / colors.length;
  const shadeDim = getShadeOpacity(shade);
  // Darkening glaze reduces perceived luminance proportionally
  const effectiveLum = avgLum * (1 - shadeDim);
  return effectiveLum > 0.46;
}
