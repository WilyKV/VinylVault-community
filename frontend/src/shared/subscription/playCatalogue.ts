type PaidTier = 'standard' | 'premium';
type MonthlyPrices = Partial<Record<PaidTier, string>>;
type PlayCatalogueBridge = {
  monthlyPrices: (products: Record<PaidTier, string>) => Promise<MonthlyPrices>;
};

export async function getPlayMonthlyPrices(): Promise<MonthlyPrices> {
  const standard = import.meta.env.VITE_GOOGLE_PLAY_STANDARD_PRODUCT;
  const premium = import.meta.env.VITE_GOOGLE_PLAY_PREMIUM_PRODUCT;
  const nativeWindow = window as Window & { Capacitor?: { Plugins?: { PlayCatalogue?: PlayCatalogueBridge } } };
  const playCatalogue = nativeWindow.Capacitor?.Plugins?.PlayCatalogue;
  if (import.meta.env.VITE_BILLING_CHANNEL !== 'google-play' || !standard || !premium || !playCatalogue) {
    return {};
  }
  return playCatalogue.monthlyPrices({ standard, premium });
}
