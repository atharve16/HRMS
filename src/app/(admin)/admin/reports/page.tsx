import ReportsClient from "./reports-client";

// Auth gating intentionally omits this segment until the session is known.
export const instant = false;

export default function ReportsPage() {
  return <ReportsClient />;
}
