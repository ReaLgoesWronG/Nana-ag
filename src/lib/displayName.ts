const ADJECTIVES = [
  'Amber', 'Arctic', 'Astral', 'Auburn', 'Azure',
  'Breezy', 'Bright', 'Bronze', 'Calm', 'Cerulean',
  'Cobalt', 'Coral', 'Crimson', 'Crystal', 'Dawn',
  'Deep', 'Dusk', 'Ember', 'Emerald', 'Ethereal',
  'Faded', 'Fleeting', 'Gilded', 'Glowing', 'Golden',
  'Hazy', 'Hidden', 'Indigo', 'Jade', 'Lavender',
  'Lunar', 'Mauve', 'Midnight', 'Misty', 'Moody',
  'Mystic', 'Neon', 'Noble', 'Obsidian', 'Onyx',
  'Pale', 'Phantom', 'Prism', 'Radiant', 'Raven',
  'Rosy', 'Ruby', 'Sage', 'Sable', 'Sapphire',
  'Scarlet', 'Serene', 'Shadow', 'Silky', 'Silver',
  'Solar', 'Starlight', 'Stormy', 'Subtle', 'Teal',
  'Tidal', 'Twilight', 'Velvet', 'Vivid', 'Wistful',
];

const NOUNS = [
  'Arch', 'Aurora', 'Bloom', 'Breeze', 'Brook',
  'Canyon', 'Cedar', 'Cloud', 'Comet', 'Coral',
  'Creek', 'Crown', 'Dawn', 'Delta', 'Drift',
  'Dune', 'Echo', 'Ember', 'Falcon', 'Flame',
  'Flare', 'Flora', 'Frost', 'Gale', 'Glade',
  'Gleam', 'Glow', 'Grove', 'Haven', 'Horizon',
  'Isle', 'Jade', 'Kite', 'Lake', 'Lark',
  'Leaf', 'Light', 'Lily', 'Mist', 'Moon',
  'Muse', 'Night', 'Ocean', 'Orbit', 'Petal',
  'Pine', 'Prism', 'Pulse', 'Rain', 'Raven',
  'Reef', 'Ridge', 'River', 'Rune', 'Sage',
  'Shore', 'Silk', 'Sky', 'Slate', 'Spark',
  'Star', 'Storm', 'Stream', 'Tide', 'Trail',
  'Vale', 'Vapor', 'Veil', 'Vista', 'Wave',
];

export function generateDisplayName(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  return `${adj}${noun}`;
}
