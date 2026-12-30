import { Platform } from 'react-native';
import * as Location from 'expo-location';

/**
 * Returns ONLY a coarse city/region label like "Phoenix, AZ" or "London, UK".
 * Raw coordinates are NEVER stored in the database or sent to other users.
 */
export async function getCoarseLocationLabel(): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Low,
    });

    const [place] = await Location.reverseGeocodeAsync({
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    });

    if (!place) return null;

    const city = place.city ?? place.subregion;
    if (!city) return null;

    if (place.isoCountryCode === 'US' && place.region) {
      return `${city}, ${place.region}`;
    }
    if (place.isoCountryCode) {
      return `${city}, ${place.isoCountryCode}`;
    }
    return city;
  } catch {
    return null;
  }
}
