import type { CriticalityLevel, FrequencyLevel, ImpactLevel, RiskRating } from "@/lib/types/domain";

// Transparent, rules-based knowledge risk calculation. Deliberately not
// machine-learned: every input and weight below is visible and auditable,
// per the product requirement that risk ratings must be explainable to
// operations and compliance stakeholders.
//
// Score is out of 100, split across seven factors. See RISK_WEIGHTS for the
// max contribution of each factor.

export const RISK_WEIGHTS = {
  operationalCriticality: 20,
  safetyImpact: 20,
  regulatoryImpact: 10,
  expertAvailability: 15,
  captureProgress: 10,
  validationStatus: 10,
  departureUrgency: 5,
  frequencyOfUse: 10,
} as const;

export interface RiskScoringInput {
  operationalCriticality: CriticalityLevel;
  safetyImpact: ImpactLevel;
  regulatoryImpact: ImpactLevel;
  expertCount: number;
  captureProgress: number; // 0-100
  validationStatus: "not_started" | "in_progress" | "partially_validated" | "validated";
  expectedDepartureDate: string | null;
  frequencyOfUse: FrequencyLevel;
  now?: Date;
}

export interface RiskScoreBreakdown {
  operationalCriticality: number;
  safetyImpact: number;
  regulatoryImpact: number;
  expertAvailability: number;
  captureProgress: number;
  validationStatus: number;
  departureUrgency: number;
  frequencyOfUse: number;
}

export interface RiskScoreResult {
  score: number;
  rating: RiskRating;
  breakdown: RiskScoreBreakdown;
}

const CRITICALITY_POINTS: Record<CriticalityLevel, number> = { low: 4, medium: 9, high: 15, critical: 20 };
const IMPACT_POINTS_20: Record<ImpactLevel, number> = { none: 0, low: 6, medium: 13, high: 20 };
const IMPACT_POINTS_10: Record<ImpactLevel, number> = { none: 0, low: 3, medium: 6, high: 10 };
const VALIDATION_POINTS: Record<RiskScoringInput["validationStatus"], number> = {
  not_started: 10,
  in_progress: 6,
  partially_validated: 3,
  validated: 0,
};
const FREQUENCY_POINTS: Record<FrequencyLevel, number> = { rare: 0, occasional: 3, frequent: 7, constant: 10 };

function expertAvailabilityPoints(expertCount: number): number {
  if (expertCount <= 1) return 15;
  if (expertCount === 2) return 10;
  if (expertCount === 3) return 5;
  return 0;
}

function departureUrgencyPoints(expectedDepartureDate: string | null, now: Date): number {
  if (!expectedDepartureDate) return 0;
  const target = new Date(expectedDepartureDate);
  const monthsRemaining = (target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 30.44);
  if (monthsRemaining <= 6) return 5;
  if (monthsRemaining <= 12) return 3;
  if (monthsRemaining <= 24) return 1;
  return 0;
}

export function ratingForScore(score: number): RiskRating {
  if (score >= 75) return "critical";
  if (score >= 50) return "high";
  if (score >= 25) return "medium";
  return "low";
}

export function calculateKnowledgeRisk(input: RiskScoringInput): RiskScoreResult {
  const now = input.now ?? new Date();
  const captureProgress = Math.min(100, Math.max(0, input.captureProgress));

  const breakdown: RiskScoreBreakdown = {
    operationalCriticality: CRITICALITY_POINTS[input.operationalCriticality],
    safetyImpact: IMPACT_POINTS_20[input.safetyImpact],
    regulatoryImpact: IMPACT_POINTS_10[input.regulatoryImpact],
    expertAvailability: expertAvailabilityPoints(input.expertCount),
    captureProgress: Math.round(((100 - captureProgress) / 100) * RISK_WEIGHTS.captureProgress),
    validationStatus: VALIDATION_POINTS[input.validationStatus],
    departureUrgency: departureUrgencyPoints(input.expectedDepartureDate, now),
    frequencyOfUse: FREQUENCY_POINTS[input.frequencyOfUse],
  };

  const score = Object.values(breakdown).reduce((sum, v) => sum + v, 0);

  return { score, rating: ratingForScore(score), breakdown };
}
