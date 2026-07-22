import { Badge } from "@/components/ui/badge";
import type { RiskRating } from "@/lib/types/domain";
import { cn } from "@/lib/utils";

const LABELS: Record<RiskRating, string> = { low: "Low", medium: "Medium", high: "High", critical: "Critical" };

export function RiskBadge({ rating, className }: { rating: RiskRating; className?: string }) {
  return (
    <Badge variant={rating} className={cn("font-semibold", className)}>
      {LABELS[rating]}
    </Badge>
  );
}
