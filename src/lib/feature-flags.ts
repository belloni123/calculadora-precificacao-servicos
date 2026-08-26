export type FeatureFlags = {
  showTutorialButton: boolean;
  showMarketplaceCalculator: boolean;
};

export const featureFlags: FeatureFlags = {
  showTutorialButton: false,
  showMarketplaceCalculator: true
};

export function resolveFeatureFlags(overrides: Partial<FeatureFlags> = {}): FeatureFlags {
  return { ...featureFlags, ...overrides };
}
