import type * as React from "react";

import { everyLabel } from "./api";
import type { Plan } from "./api";

const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

/** Douze néons, un par mois : ceux qui sont allumés sont les mois avec un soin. */
export function YearTubes({ plan }: { plan: Plan }) {
  return (
    <div aria-label={`${plan.washesPerYear} soins par an, un ${everyLabel(plan.intervalMonths)}`} className="tubes" role="img">
      {MONTHS.map((month, index) => (
        <span data-lit={index % plan.intervalMonths === 0 || undefined} key={index} style={{ "--i": index } as React.CSSProperties}>
          <i />{month}
        </span>
      ))}
    </div>
  );
}
