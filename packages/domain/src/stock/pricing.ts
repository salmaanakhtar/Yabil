import { PRICE_TIER_KEYS, VAT_RATE } from "./constants.js";
import type { PriceBook, PriceTierKey } from "./types.js";

export function calculateExclusivePrice(inclusivePrice: number, vatRate = VAT_RATE): number {
  return roundCurrency(inclusivePrice / (1 + vatRate));
}

export function buildPriceBookFromInclusivePrices(
  inclusivePrices: Record<PriceTierKey, number>,
  vatRate = VAT_RATE
): PriceBook {
  return PRICE_TIER_KEYS.reduce<PriceBook>((priceBook, tier) => {
    const incl = roundCurrency(inclusivePrices[tier]);

    priceBook[tier] = {
      excl: calculateExclusivePrice(incl, vatRate),
      incl
    };

    return priceBook;
  }, createEmptyPriceBook());
}

export function createEmptyPriceBook(): PriceBook {
  return {
    p1: { excl: 0, incl: 0 },
    p2: { excl: 0, incl: 0 },
    p3: { excl: 0, incl: 0 },
    p4: { excl: 0, incl: 0 },
    p5: { excl: 0, incl: 0 }
  };
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
