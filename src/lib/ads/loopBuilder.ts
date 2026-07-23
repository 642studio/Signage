import { occupancy, sovFromFrequency } from "./pricing";

/**
 * Genera la secuencia de reproducción (loop) de una pantalla a partir de sus campañas
 * activas. La frecuencia que se le vendió al cliente se logra por INTERLEAVING uniforme,
 * no metiendo sus apariciones en bloque — por eso este módulo, y no solo repetir N veces
 * seguidas cada spot.
 */

export const DEFAULT_HOUSE_SLOT_SECONDS = 10;
const HOUSE_KEY = "__house__";

export type LoopCampaign = {
  id: string;
  mediaId: string;
  spotDurationSeconds: number;
  targetFrequencySeconds: number;
};

export type LoopInventory = {
  baseLoopSeconds: number;
  houseReservePct: number;
};

export type LoopSlot = {
  /** null = slot de casa (hora, clima, promo propia), no una campaña vendida. */
  campaignId: string | null;
  mediaId: string | null;
  durationSeconds: number;
};

export type LoopResolvedCampaign = {
  campaignId: string;
  slotsPerLoop: number;
  /** La frecuencia real (baseLoopSeconds / slotsPerLoop) — el "~cada X" que se le promete al cliente. */
  resolvedFrequencySeconds: number;
};

export type LoopBuildResult = {
  sequence: LoopSlot[];
  resolved: LoopResolvedCampaign[];
};

type Participant = {
  key: string;
  slots: number;
  mediaIds: string[];
  durationSeconds: number;
};

/**
 * Reparto por mayor-déficit acumulado (equivalente a weighted round-robin / Bresenham):
 * en cada tick se elige al participante que más "atrasado" está respecto a su cuota
 * proporcional. Determinista: mismo input (mismo orden) → mismo output siempre.
 */
function interleave(participants: Participant[]): string[] {
  const total = participants.reduce((sum, p) => sum + p.slots, 0);
  if (total === 0) return [];

  const counts = new Map(participants.map((p) => [p.key, 0]));
  const sequence: string[] = [];

  for (let position = 1; position <= total; position++) {
    let bestKey = "";
    let bestDeficit = -Infinity;
    for (const p of participants) {
      if (p.slots === 0) continue;
      const share = p.slots / total;
      const deficit = position * share - counts.get(p.key)!;
      if (deficit > bestDeficit) {
        bestDeficit = deficit;
        bestKey = p.key;
      }
    }
    counts.set(bestKey, counts.get(bestKey)! + 1);
    sequence.push(bestKey);
  }

  return sequence;
}

export function buildLoop(
  campaigns: LoopCampaign[],
  inventory: LoopInventory,
  options?: { houseMediaIds?: string[]; houseSlotSeconds?: number },
): LoopBuildResult {
  const houseSlotSeconds = options?.houseSlotSeconds ?? DEFAULT_HOUSE_SLOT_SECONDS;
  const houseMediaIds = options?.houseMediaIds ?? [];

  const occ = occupancy(
    campaigns.map((c) => ({ sovPct: sovFromFrequency(c.spotDurationSeconds, c.targetFrequencySeconds) })),
    inventory.houseReservePct,
  );
  if (occ.availableSov < 0) {
    throw new Error(
      `Inventario excedido: SOV vendido (${occ.soldSov.toFixed(4)}) supera el vendible (${occ.sellableSov.toFixed(4)})`,
    );
  }

  const resolved: LoopResolvedCampaign[] = campaigns.map((c) => {
    const slotsPerLoop = Math.max(1, Math.round(inventory.baseLoopSeconds / c.targetFrequencySeconds));
    return {
      campaignId: c.id,
      slotsPerLoop,
      resolvedFrequencySeconds: inventory.baseLoopSeconds / slotsPerLoop,
    };
  });

  const houseReserveSeconds = inventory.houseReservePct * inventory.baseLoopSeconds;
  const houseSlots = Math.max(0, Math.round(houseReserveSeconds / houseSlotSeconds));

  const participants: Participant[] = [
    ...campaigns.map((c, i) => ({
      key: c.id,
      slots: resolved[i].slotsPerLoop,
      mediaIds: [c.mediaId],
      durationSeconds: c.spotDurationSeconds,
    })),
    ...(houseSlots > 0
      ? [{ key: HOUSE_KEY, slots: houseSlots, mediaIds: houseMediaIds, durationSeconds: houseSlotSeconds }]
      : []),
  ];

  const order = interleave(participants);
  const byKey = new Map(participants.map((p) => [p.key, p]));
  const cursor = new Map<string, number>();

  const sequence: LoopSlot[] = order.map((key) => {
    const participant = byKey.get(key)!;
    const idx = cursor.get(key) ?? 0;
    cursor.set(key, idx + 1);
    const mediaId = participant.mediaIds.length > 0 ? participant.mediaIds[idx % participant.mediaIds.length] : null;

    return key === HOUSE_KEY
      ? { campaignId: null, mediaId, durationSeconds: participant.durationSeconds }
      : { campaignId: key, mediaId, durationSeconds: participant.durationSeconds };
  });

  return { sequence, resolved };
}
