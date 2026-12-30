import type { Enums, Tables } from '@/types/database';

export type GenderType = Enums<'gender_type'>;
export type AgeRangeType = Enums<'age_range_type'>;
export type ZodiacType = Enums<'zodiac_type'>;
export type MbtiType = Enums<'mbti_type'>;
export type Profile = Tables<'profiles'>;

export const GENDER_OPTIONS: { value: GenderType; label: string }[] = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'other', label: 'Non-binary / Other' },
];

export const AGE_RANGE_OPTIONS: { value: AgeRangeType; label: string }[] = [
  { value: '18-20', label: '18–20' },
  { value: '21-25', label: '21–25' },
  { value: '26-29', label: '26–29' },
  { value: '30-35', label: '30–35' },
  { value: '36-44', label: '36–44' },
  { value: '45+', label: '45+' },
];

export const ZODIAC_OPTIONS: { value: ZodiacType; label: string }[] = [
  { value: 'aries', label: 'Aries' },
  { value: 'taurus', label: 'Taurus' },
  { value: 'gemini', label: 'Gemini' },
  { value: 'cancer', label: 'Cancer' },
  { value: 'leo', label: 'Leo' },
  { value: 'virgo', label: 'Virgo' },
  { value: 'libra', label: 'Libra' },
  { value: 'scorpio', label: 'Scorpio' },
  { value: 'sagittarius', label: 'Sagittarius' },
  { value: 'capricorn', label: 'Capricorn' },
  { value: 'aquarius', label: 'Aquarius' },
  { value: 'pisces', label: 'Pisces' },
];

export const MBTI_OPTIONS: MbtiType[] = [
  'INTJ', 'INTP', 'ENTJ', 'ENTP',
  'INFJ', 'INFP', 'ENFJ', 'ENFP',
  'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ',
  'ISTP', 'ISFP', 'ESTP', 'ESFP',
];

export function formatProfilePills(profile: Pick<Profile, 'age_range' | 'gender' | 'zodiac' | 'myers_briggs'> | null | undefined): string[] {
  if (!profile) return [];
  const pills: string[] = [];
  if (profile.age_range) {
    const match = AGE_RANGE_OPTIONS.find((o) => o.value === profile.age_range);
    pills.push(match?.label ?? profile.age_range);
  }
  if (profile.gender) {
    const match = GENDER_OPTIONS.find((o) => o.value === profile.gender);
    pills.push(match ? (profile.gender === 'other' ? 'Other' : match.label) : profile.gender);
  }
  if (profile.zodiac) {
    const match = ZODIAC_OPTIONS.find((o) => o.value === profile.zodiac);
    pills.push(match?.label ?? profile.zodiac);
  }
  if (profile.myers_briggs) {
    pills.push(profile.myers_briggs);
  }
  return pills;
}

const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

export function cooldownDaysRemaining(updatedAt: string | null): number {
  if (!updatedAt) return 0;
  const elapsed = Date.now() - new Date(updatedAt).getTime();
  if (elapsed >= COOLDOWN_MS) return 0;
  return Math.ceil((COOLDOWN_MS - elapsed) / (24 * 60 * 60 * 1000));
}
