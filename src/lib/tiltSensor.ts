import { Platform } from 'react-native';
import { Accelerometer } from 'expo-sensors';

export type TiltSample = {
  /** Normalized horizontal tilt in [-1, 1] (left/right wrist roll) */
  x: number;
  /** Normalized vertical tilt in [-1, 1] (forward/back pitch) */
  y: number;
};

type Listener = (sample: TiltSample) => void;

const listeners = new Set<Listener>();
let subscription: { remove: () => void } | null = null;
let sensorActive = false;

// Auto-calibrating neutral posture baseline so it works sitting up or lying down
let initialized = false;
let baseX = 0;
let baseY = -0.65;
let smoothX = 0;
let smoothY = 0;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function startSensorIfNeeded() {
  if (Platform.OS === 'web' || subscription || listeners.size === 0) return;

  Accelerometer.isAvailableAsync()
    .then((available) => {
      if (!available || listeners.size === 0 || subscription) return;
      sensorActive = true;
      Accelerometer.setUpdateInterval(33); // ~30Hz smooth updates

      subscription = Accelerometer.addListener(({ x, y }) => {
        if (!initialized) {
          baseX = x;
          baseY = y;
          initialized = true;
        } else {
          // Very slow baseline drift adapts if the user shifts posture
          baseX = baseX * 0.992 + x * 0.008;
          baseY = baseY * 0.992 + y * 0.008;
        }

        // Delta from natural holding angle, amplified so a ~18° tilt reaches full throw
        const rawX = clamp((x - baseX) * 3.4, -1, 1);
        const rawY = clamp((y - baseY) * 3.4, -1, 1);

        // Low-pass filter to eliminate hand jitter while staying super responsive
        smoothX = smoothX * 0.55 + rawX * 0.45;
        smoothY = smoothY * 0.55 + rawY * 0.45;

        const sample = { x: smoothX, y: smoothY };
        listeners.forEach((fn) => fn(sample));
      });
    })
    .catch(() => {
      sensorActive = false;
    });
}

function stopSensorIfUnused() {
  if (listeners.size === 0 && subscription) {
    subscription.remove();
    subscription = null;
    initialized = false;
    sensorActive = false;
  }
}

export function isTiltSensorActive(): boolean {
  return sensorActive;
}

/**
 * Subscribe to the single shared app-wide Accelerometer tilt stream.
 * Zero React re-renders when piped straight into Reanimated SharedValues.
 */
export function subscribeTilt(listener: Listener): () => void {
  listeners.add(listener);
  startSensorIfNeeded();
  return () => {
    listeners.delete(listener);
    stopSensorIfUnused();
  };
}
