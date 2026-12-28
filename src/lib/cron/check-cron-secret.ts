import { secretMatches } from "@/lib/http/secret-matches";

/** True only for `Authorization: Bearer <CRON_SECRET>`. An unset secret never authorizes, not even an empty bearer. */
export const isCronAuthorized = (request: Request): boolean => {
  const expected = process.env.CRON_SECRET ?? "";
  const header = request.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
  return expected !== "" && given !== "" && secretMatches(given, expected);
};
