import { operationalReportQuerySchema, operationalReportSchema } from "@yabil/contracts";
import { requestAuthenticatedJson } from "./api-client";

export async function getOperationalReport(period: unknown = {}) {
  const parsed = operationalReportQuerySchema.parse(period);
  const query = new URLSearchParams();
  if (parsed.from) query.set("from", parsed.from);
  if (parsed.to) query.set("to", parsed.to);
  return requestAuthenticatedJson(`/reports/operational${query.size ? `?${query.toString()}` : ""}`, { method: "GET" }, operationalReportSchema);
}
