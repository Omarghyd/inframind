import { describe, expect, it } from "vitest";
import { calculateKnowledgeRisk, ratingForScore, type RiskScoringInput } from "./risk-scoring";

const baseInput: RiskScoringInput = {
  operationalCriticality: "medium",
  safetyImpact: "none",
  regulatoryImpact: "none",
  expertCount: 3,
  captureProgress: 50,
  validationStatus: "in_progress",
  expectedDepartureDate: null,
  frequencyOfUse: "occasional",
};

describe("ratingForScore", () => {
  it("buckets scores into the documented thresholds", () => {
    expect(ratingForScore(0)).toBe("low");
    expect(ratingForScore(24)).toBe("low");
    expect(ratingForScore(25)).toBe("medium");
    expect(ratingForScore(49)).toBe("medium");
    expect(ratingForScore(50)).toBe("high");
    expect(ratingForScore(74)).toBe("high");
    expect(ratingForScore(75)).toBe("critical");
    expect(ratingForScore(100)).toBe("critical");
  });
});

describe("calculateKnowledgeRisk", () => {
  it("scores the worst-case combination as critical", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    const result = calculateKnowledgeRisk({
      operationalCriticality: "critical",
      safetyImpact: "high",
      regulatoryImpact: "high",
      expertCount: 1,
      captureProgress: 0,
      validationStatus: "not_started",
      expectedDepartureDate: "2026-03-01",
      frequencyOfUse: "constant",
      now,
    });
    expect(result.rating).toBe("critical");
    expect(result.score).toBe(100);
  });

  it("scores the best-case combination as low", () => {
    const result = calculateKnowledgeRisk({
      operationalCriticality: "low",
      safetyImpact: "none",
      regulatoryImpact: "none",
      expertCount: 5,
      captureProgress: 100,
      validationStatus: "validated",
      expectedDepartureDate: null,
      frequencyOfUse: "rare",
    });
    expect(result.rating).toBe("low");
    expect(result.score).toBe(4);
  });

  it("clamps out-of-range capture progress rather than throwing", () => {
    const over = calculateKnowledgeRisk({ ...baseInput, captureProgress: 150 });
    const under = calculateKnowledgeRisk({ ...baseInput, captureProgress: -20 });
    expect(over.breakdown.captureProgress).toBe(0);
    expect(under.breakdown.captureProgress).toBe(10);
  });

  it("increases departure urgency points as the departure date approaches", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    const in3Months = calculateKnowledgeRisk({ ...baseInput, now, expectedDepartureDate: "2026-04-01" });
    const in9Months = calculateKnowledgeRisk({ ...baseInput, now, expectedDepartureDate: "2026-10-01" });
    const in20Months = calculateKnowledgeRisk({ ...baseInput, now, expectedDepartureDate: "2027-09-01" });
    const noDate = calculateKnowledgeRisk({ ...baseInput, now, expectedDepartureDate: null });

    expect(in3Months.breakdown.departureUrgency).toBe(5);
    expect(in9Months.breakdown.departureUrgency).toBe(3);
    expect(in20Months.breakdown.departureUrgency).toBe(1);
    expect(noDate.breakdown.departureUrgency).toBe(0);
  });

  it("reduces expert-availability risk as more experts hold the knowledge", () => {
    const solo = calculateKnowledgeRisk({ ...baseInput, expertCount: 1 });
    const pair = calculateKnowledgeRisk({ ...baseInput, expertCount: 2 });
    const trio = calculateKnowledgeRisk({ ...baseInput, expertCount: 3 });
    const many = calculateKnowledgeRisk({ ...baseInput, expertCount: 6 });

    expect(solo.breakdown.expertAvailability).toBeGreaterThan(pair.breakdown.expertAvailability);
    expect(pair.breakdown.expertAvailability).toBeGreaterThan(trio.breakdown.expertAvailability);
    expect(trio.breakdown.expertAvailability).toBeGreaterThan(many.breakdown.expertAvailability);
    expect(many.breakdown.expertAvailability).toBe(0);
  });

  it("sums the breakdown to the total score", () => {
    const result = calculateKnowledgeRisk(baseInput);
    const sum = Object.values(result.breakdown).reduce((acc, v) => acc + v, 0);
    expect(result.score).toBe(sum);
  });
});
