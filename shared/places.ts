/**
 * Where people cash out. Short on purpose: each named place was checked against a public page before it was added.
 * To add one, add a line here with the page that shows it pays out for XLM or USDC held on Stellar.
 */
export const PLACES = {
  // https://stellar.org/stellar-ramps
  moneygram: "MoneyGram",
  // https://pintu.co.id/blog/tutorial/cara-jual-beli-xlm-dan-menukarnya-ke-rupiah
  pintu: "Pintu",
  // https://reku.id/en/trade/XLM-IDR
  reku: "Reku",
  // https://blog.kraken.com/product/new-features/usdc-deposits-and-withdrawals-now-available-on-stellar
  kraken: "Kraken",
  otherExchange: "Another exchange",
  otherAnchor: "Another anchor or wallet app",
  person: "A person (P2P)",
} as const;

export type PlaceId = keyof typeof PLACES;
export const PLACE_IDS = Object.keys(PLACES) as [PlaceId, ...PlaceId[]];
