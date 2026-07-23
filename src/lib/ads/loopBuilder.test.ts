import { describe, expect, it } from "vitest";
import { buildLoop, type LoopCampaign, type LoopInventory, type LoopSlot } from "./loopBuilder";

/** Segundos entre el inicio de cada aparición consecutiva de una campaña, recorriendo el loop cíclicamente. */
function periodsSeconds(sequence: LoopSlot[], campaignId: string): number[] {
  const indices = sequence.reduce<number[]>((acc, slot, i) => {
    if (slot.campaignId === campaignId) acc.push(i);
    return acc;
  }, []);

  if (indices.length === 0) return [];
  if (indices.length === 1) {
    return [sequence.reduce((sum, s) => sum + s.durationSeconds, 0)];
  }

  return indices.map((start, i) => {
    const end = indices[(i + 1) % indices.length];
    let seconds = 0;
    let j = start;
    do {
      seconds += sequence[j].durationSeconds;
      j = (j + 1) % sequence.length;
    } while (j !== end);
    return seconds;
  });
}

const inventory300: LoopInventory = { baseLoopSeconds: 300, houseReservePct: 0.15 };

const fixtureCampaigns: LoopCampaign[] = [
  { id: "elite", mediaId: "m-elite", spotDurationSeconds: 10, targetFrequencySeconds: 60 },
  { id: "business", mediaId: "m-business", spotDurationSeconds: 10, targetFrequencySeconds: 120 },
  { id: "standard", mediaId: "m-standard", spotDurationSeconds: 10, targetFrequencySeconds: 300 },
];

describe("buildLoop — slots_per_loop resueltos (§10)", () => {
  const { resolved } = buildLoop(fixtureCampaigns, inventory300);

  it("Elite: round(300/60) = 5 slots, ~cada 60s", () => {
    const elite = resolved.find((r) => r.campaignId === "elite")!;
    expect(elite.slotsPerLoop).toBe(5);
    expect(elite.resolvedFrequencySeconds).toBe(60);
  });

  it("Business: round(300/120) = 3 slots, ~cada 100s", () => {
    const business = resolved.find((r) => r.campaignId === "business")!;
    expect(business.slotsPerLoop).toBe(3);
    expect(business.resolvedFrequencySeconds).toBeCloseTo(100, 4);
  });

  it("Standard: round(300/300) = 1 slot, cada 300s", () => {
    const standard = resolved.find((r) => r.campaignId === "standard")!;
    expect(standard.slotsPerLoop).toBe(1);
    expect(standard.resolvedFrequencySeconds).toBe(300);
  });
});

describe("buildLoop — espaciado uniforme", () => {
  it("el gap máximo de cada campaña no excede 1.5x su frecuencia objetivo", () => {
    const { sequence } = buildLoop(fixtureCampaigns, inventory300);

    for (const campaign of fixtureCampaigns) {
      const gaps = periodsSeconds(sequence, campaign.id);
      const maxGap = Math.max(...gaps);
      expect(maxGap).toBeLessThanOrEqual(campaign.targetFrequencySeconds * 1.5);
    }
  });

  it("no clusteriza: dos campañas con la misma frecuencia no quedan pegadas la mayoría de las veces", () => {
    const campaigns: LoopCampaign[] = [
      { id: "a", mediaId: "m-a", spotDurationSeconds: 10, targetFrequencySeconds: 30 },
      { id: "b", mediaId: "m-b", spotDurationSeconds: 10, targetFrequencySeconds: 30 },
    ];
    const { sequence } = buildLoop(campaigns, { baseLoopSeconds: 300, houseReservePct: 0 });

    let adjacent = 0;
    for (let i = 0; i < sequence.length; i++) {
      const next = sequence[(i + 1) % sequence.length];
      if (sequence[i].campaignId && sequence[i].campaignId === next.campaignId) adjacent++;
    }
    expect(adjacent).toBe(0);
  });

  it("es determinista: mismo input produce siempre el mismo loop", () => {
    const run1 = buildLoop(fixtureCampaigns, inventory300);
    const run2 = buildLoop(fixtureCampaigns, inventory300);
    expect(run1.sequence).toEqual(run2.sequence);
  });
});

describe("buildLoop — reserva de casa", () => {
  it("con houseReservePct > 0 aparecen slots de casa (campaignId null) en la secuencia", () => {
    const { sequence } = buildLoop(fixtureCampaigns, inventory300, { houseMediaIds: ["m-hora", "m-clima"] });
    const houseSlots = sequence.filter((s) => s.campaignId === null);
    expect(houseSlots.length).toBeGreaterThan(0);
    expect(houseSlots.every((s) => s.mediaId === "m-hora" || s.mediaId === "m-clima")).toBe(true);
  });

  it("con houseReservePct = 0 no hay slots de casa", () => {
    const { sequence } = buildLoop(fixtureCampaigns, { baseLoopSeconds: 300, houseReservePct: 0 });
    expect(sequence.some((s) => s.campaignId === null)).toBe(false);
  });
});

describe("buildLoop — validación de inventario", () => {
  it("lanza error si Σ SOV de campañas excede el SOV vendible", () => {
    const overSold: LoopCampaign[] = [
      { id: "a", mediaId: "m-a", spotDurationSeconds: 10, targetFrequencySeconds: 10 }, // sov 1.0
    ];
    expect(() => buildLoop(overSold, inventory300)).toThrow(/Inventario excedido/);
  });
});
