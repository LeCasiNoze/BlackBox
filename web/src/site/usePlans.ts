import * as React from "react";

import { requestJson } from "./api";
import type { PlansResponse } from "./api";

export function usePlans() {
  const [data, setData] = React.useState<PlansResponse | null>(null);
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    requestJson<PlansResponse>("/api/subscriptions/plans").then(setData, () => setFailed(true));
  }, []);
  return { data, failed };
}
