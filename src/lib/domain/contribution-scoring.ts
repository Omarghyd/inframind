import type { ContributionEventType } from "@/lib/types/domain";

// Transparent contribution scoring. Rewards validated impact, not activity
// volume — there is deliberately no points-per-message or points-per-word.
export const CONTRIBUTION_POINTS: Record<ContributionEventType, number> = {
  interview_completed: 10,
  record_expert_approved: 5,
  record_peer_validated: 8,
  critical_gap_resolved: 15,
  helpful_feedback_received: 2,
  record_referenced_in_answer: 1,
  knowledge_updated_before_outdated: 5,
};

export function pointsForEvent(eventType: ContributionEventType): number {
  return CONTRIBUTION_POINTS[eventType];
}

export interface ScorableEvent {
  event_type: ContributionEventType;
  points: number;
}

export function calculateContributionScore(events: ScorableEvent[]): number {
  return events.reduce((sum, e) => sum + e.points, 0);
}

export function scoreBreakdownByType(events: ScorableEvent[]): Record<ContributionEventType, number> {
  const breakdown = Object.fromEntries(
    Object.keys(CONTRIBUTION_POINTS).map((k) => [k, 0])
  ) as Record<ContributionEventType, number>;
  for (const e of events) {
    breakdown[e.event_type] += e.points;
  }
  return breakdown;
}

export const CONTRIBUTION_SCORE_DISCLAIMER =
  "The Knowledge Contribution Score measures knowledge-sharing activity and impact. It must not be used as a standalone measure of employee performance or value.";
