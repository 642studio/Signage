import { describe, expect, it } from "vitest";
import { frequencyFromSov, occupancy, playsPerDay, quote, sovFromFrequency } from "./pricing";

describe("sovFromFrequency", () => {
  it("Elite: spot 10s cada 60s", () => {
    expect(sovFromFrequency(10, 60)).toBeCloseTo(0.1667, 4);
  });
  it("Business: spot 10s cada 120s", () => {
    expect(sovFromFrequency(10, 120)).toBeCloseTo(0.0833, 4);
  });
  it("Standard: spot 10s cada 300s", () => {
    expect(sovFromFrequency(10, 300)).toBeCloseTo(0.0333, 4);
  });
});

describe("frequencyFromSov", () => {
  it("SOV 10% con spot 10s => ~cada 100s", () => {
    expect(frequencyFromSov(10, 0.1)).toBe(100);
  });
});

describe("playsPerDay", () => {
  it("cada 60s en 54000s operativos", () => {
    expect(playsPerDay(60, 54000)).toBe(900);
  });
  it("cada 120s en 54000s operativos", () => {
    expect(playsPerDay(120, 54000)).toBe(450);
  });
  it("cada 300s en 54000s operativos", () => {
    expect(playsPerDay(300, 54000)).toBe(180);
  });
});

describe("occupancy", () => {
  it("Elite + Business + Standard: sold/sellable/available/soldOut", () => {
    const campaigns = [
      { sovPct: sovFromFrequency(10, 60) }, // Elite
      { sovPct: sovFromFrequency(10, 120) }, // Business
      { sovPct: sovFromFrequency(10, 300) }, // Standard
    ];
    const result = occupancy(campaigns, 0.15);
    expect(result.soldSov).toBeCloseTo(0.2833, 4);
    expect(result.sellableSov).toBeCloseTo(0.85, 4);
    expect(result.availableSov).toBeCloseTo(0.5667, 4);
    expect(result.isSoldOut).toBe(false);
  });

  it("sold out cuando availableSov <= 0", () => {
    const result = occupancy([{ sovPct: 0.9 }], 0.15);
    expect(result.isSoldOut).toBe(true);
  });
});

describe("quote", () => {
  it("Business a 15s (~+40% por duración)", () => {
    expect(quote({ planBasePrice: 5500, spotSeconds: 15 })).toBeCloseTo(7763, 0);
  });

  it("Elite 10s con exclusividad (+50%)", () => {
    expect(quote({ planBasePrice: 9900, spotSeconds: 10, exclusive: true })).toBe(14850);
  });

  it("spot al baseSpotSeconds no aplica factor de duración", () => {
    expect(quote({ planBasePrice: 2800, spotSeconds: 10 })).toBe(2800);
  });
});
