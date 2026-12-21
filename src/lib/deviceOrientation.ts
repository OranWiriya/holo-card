export type OrientationInput = {
  beta: number;
  gamma: number;
};

export type OrientationCalibration = OrientationInput;

export type CardOrientation = {
  rx: number;
  ry: number;
  px: number;
  py: number;
  pc: number;
};

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function createOrientationCalibration(
  beta: number,
  gamma: number,
): OrientationCalibration {
  return { beta, gamma };
}

export function mapOrientationToCard(
  input: OrientationInput,
  calibration: OrientationCalibration = { beta: 0, gamma: 0 },
  maxTilt = 14,
): CardOrientation {
  const beta = clamp(input.beta - calibration.beta, -45, 45);
  const gamma = clamp(input.gamma - calibration.gamma, -45, 45);
  const rx = clamp(-beta / 45 * maxTilt, -maxTilt, maxTilt);
  const ry = clamp(gamma / 45 * maxTilt, -maxTilt, maxTilt);
  const px = clamp(50 + gamma / 45 * 50, 0, 100);
  const py = clamp(50 + beta / 45 * 50, 0, 100);
  const pc = clamp(Math.hypot(px - 50, py - 50) / 70.7, 0, 1);

  return { rx, ry, px, py, pc };
}

export function supportsDeviceOrientation() {
  return typeof window !== "undefined" && "DeviceOrientationEvent" in window;
}

export async function requestDeviceOrientationPermission(): Promise<
  "granted" | "denied" | "unsupported"
> {
  if (!supportsDeviceOrientation()) return "unsupported";

  const orientationEvent = window.DeviceOrientationEvent as typeof window.DeviceOrientationEvent & {
    requestPermission?: () => Promise<"granted" | "denied">;
  };

  if (typeof orientationEvent.requestPermission !== "function") {
    return "granted";
  }

  return orientationEvent.requestPermission();
}
