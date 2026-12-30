import { useFonts } from 'expo-font';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque';
import { Nunito_700Bold } from '@expo-google-fonts/nunito';
import { Lora_600SemiBold } from '@expo-google-fonts/lora';
import { JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono';
import { PlaypenSans_700Bold } from '@expo-google-fonts/playpen-sans';

export function useAppFonts() {
  const [fontsLoaded] = useFonts({
    // App UI chrome + "Clean" card font
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,

    // Curated card voices
    BricolageGrotesque_700Bold,
    Nunito_700Bold,
    Lora_600SemiBold,
    JetBrainsMono_700Bold,
    PlaypenSans_700Bold,
  });

  return { fontsLoaded };
}
