import { describe, expect, it } from "vitest";
import { calculateContributionScore, CONTRIBUTION_POINTS, pointsForEvent, scoreBreakdownByType } from "./contribution-scoring";
import type { ContributionEventType } from "@/lib/types/domain";

describe("pointsForEvent", () => {
  it("returns the documented point value for every event type", () => {
    for (const type of Object.keys(CONTRIBUTION_POINTS) as ContributionEventType[]) {
      expect(pointsForEvent(type)).toBe(CONTRIBUTION_POINTS[type]);
    }
  });

  it("rewards validated impact more than passive engagement", () => {
    expect(pointsForEvent("critical_gap_resolved")).toBeGreaterThan(pointsForEvent("record_peer_validated"));
    expect(pointsForEvent("record_peer_validated")).toBeGreaterThan(pointsForEvent("record_expert_approved"));
    expect(pointsForEvent("record_expert_approved")).toBeGreaterThan(pointsForEvent("helpful_feedback_received"));
    expect(pointsForEvent("helpful_feedback_received")).toBeGreaterThan(pointsForEvent("record_referenced_in_answer"));
  });
});

describe("calculateContributionScore", () => {
  it("sums zero events to zero", () => {
    expect(calculateContributionScore([])).toBe(0);
  });

  it("sums the points of all given events", () => {
    const events = [
      { event_type: "interview_completed" as const, points: 10 },
      { event_type: "record_expert_approved" as const, points: 5 },
      { event_type: "helpful_feedback_received" as const, points: 2 },
    ];
    expect(calculateContributionScore(events)).toBe(17);
  });
});

describe("scoreBreakdownByType", () => {
  it("initialises every event type to zero even when absent", () => {
    const breakdown = scoreBreakdownByType([]);
    for (const type of Object.keys(CONTRIBUTION_POINTS) as ContributionEventType[]) {
      expect(breakdown[type]).toBe(0);
    }
  });

  it("aggregates points per event type, ignoring other types", () => {
    const breakdown = scoreBreakdownByType([
      { event_type: "interview_completed", points: 10 },
      { event_type: "interview_completed", points: 10 },
      { event_type: "record_peer_validated", points: 8 },
    ]);
    expect(breakdown.interview_completed).toBe(20);
    expect(breakdown.record_peer_validated).toBe(8);
    expect(breakdown.record_expert_approved).toBe(0);
  });
});
