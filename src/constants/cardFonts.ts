export type CardFontId =
  | 'bricolage'
  | 'dm_sans'
  | 'nunito'
  | 'lora'
  | 'jetbrains_mono'
  | 'playpen';

export type CardFontSpec = {
  id: CardFontId;
  label: string;
  fontFamily: string;
  /** Optical size multiplier relative to DM Sans so all 6 voices feel visually balanced */
  scale: number;
  lineHeightMult: number;
  letterSpacing: number;
};

export const DEFAULT_CARD_FONT: CardFontId = 'bricolage';

export const CARD_FONTS: CardFontSpec[] = [
  {
    id: 'bricolage',
    label: 'Bricolage',
    fontFamily: 'BricolageGrotesque_700Bold',
    scale: 1.0,
    lineHeightMult: 1.3,
    letterSpacing: -0.25,
  },
  {
    id: 'dm_sans',
    label: 'Clean',
    fontFamily: 'DMSans_700Bold',
    scale: 1.0,
    lineHeightMult: 1.3,
    letterSpacing: -0.2,
  },
  {
    id: 'nunito',
    label: 'Soft',
    fontFamily: 'Nunito_700Bold',
    scale: 1.0,
    lineHeightMult: 1.32,
    letterSpacing: 0,
  },
  {
    id: 'lora',
    label: 'Editorial',
    fontFamily: 'Lora_600SemiBold',
    scale: 1.0,
    lineHeightMult: 1.34,
    letterSpacing: -0.1,
  },
  {
    id: 'jetbrains_mono',
    label: 'Mono',
    fontFamily: 'JetBrainsMono_700Bold',
    scale: 0.86,
    lineHeightMult: 1.36,
    letterSpacing: -0.35,
  },
  {
    id: 'playpen',
    label: 'Note',
    fontFamily: 'PlaypenSans_700Bold',
    scale: 0.96,
    lineHeightMult: 1.34,
    letterSpacing: 0,
  },
];

const FONT_MAP: Record<CardFontId, CardFontSpec> = CARD_FONTS.reduce(
  (acc, f) => {
    acc[f.id] = f;
    return acc;
  },
  {} as Record<CardFontId, CardFontSpec>,
);

export function getCardFontSpec(id?: string | null): CardFontSpec {
  if (id && id in FONT_MAP) {
    return FONT_MAP[id as CardFontId];
  }
  return FONT_MAP[DEFAULT_CARD_FONT];
}
