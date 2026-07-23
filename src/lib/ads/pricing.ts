/**
 * Motor de cálculo comercial del inventario de pantallas. Funciones puras, sin I/O —
 * SOV (share of voice) = duración_del_spot / frecuencia. Se le vende frecuencia al cliente
 * ("cada cuánto sale tu spot"), se cobra/limita por SOV internamente (% del tiempo de pantalla).
 */

export const DEFAULT_BASE_SPOT_SECONDS = 10;
/** Precio por segundo decreciente: premia spots largos. 15s/10s ≈ 1.41x, no 1.5x lineal. */
export const DURATION_PRICE_EXPONENT = 0.85;
export const EXCLUSIVITY_MULTIPLIER = 1.5;

export function sovFromFrequency(spotSeconds: number, frequencySeconds: number): number {
  if (frequencySeconds <= 0) throw new Error("frequencySeconds debe ser > 0");
  return spotSeconds / frequencySeconds;
}

/** Frecuencia necesaria para alcanzar un SOV objetivo con un spot de esta duración. */
export function frequencyFromSov(spotSeconds: number, sov: number): number {
  if (sov <= 0) throw new Error("sov debe ser > 0");
  return spotSeconds / sov;
}

export function playsPerDay(frequencySeconds: number, operatingSecondsPerDay: number): number {
  if (frequencySeconds <= 0) throw new Error("frequencySeconds debe ser > 0");
  return operatingSecondsPerDay / frequencySeconds;
}

export type OccupancyCampaign = { sovPct: number };

export type OccupancyResult = {
  soldSov: number;
  sellableSov: number;
  availableSov: number;
  isSoldOut: boolean;
};

/** sellableSov excluye la reserva de casa (hora, clima, promos propias). */
export function occupancy(campaigns: OccupancyCampaign[], houseReservePct: number): OccupancyResult {
  const soldSov = campaigns.reduce((sum, c) => sum + c.sovPct, 0);
  const sellableSov = 1 - houseReservePct;
  const availableSov = sellableSov - soldSov;
  return { soldSov, sellableSov, availableSov, isSoldOut: availableSov <= 0 };
}

export type QuoteInput = {
  planBasePrice: number;
  spotSeconds: number;
  baseSpotSeconds?: number;
  exclusive?: boolean;
};

export function quote(input: QuoteInput): number {
  const baseSpotSeconds = input.baseSpotSeconds ?? DEFAULT_BASE_SPOT_SECONDS;
  const durationFactor = Math.pow(input.spotSeconds / baseSpotSeconds, DURATION_PRICE_EXPONENT);
  const exclusivityFactor = input.exclusive ? EXCLUSIVITY_MULTIPLIER : 1;
  return input.planBasePrice * durationFactor * exclusivityFactor;
}
