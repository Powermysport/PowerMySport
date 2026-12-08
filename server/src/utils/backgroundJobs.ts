/**
 * Master switch for every background job this process starts (reminders, nudges, the email
 * outbox, expiry, scrapers and the other schedulers).
 *
 * Set `BACKGROUND_JOBS=off` on a server copy that must serve requests but must not run jobs, for
 * example a new host being proven while the old one still runs the jobs against the same
 * database. Any other value, or no value, leaves the jobs on, so a typo cannot stop them.
 */
export const backgroundJobsEnabled = (
  env: Record<string, string | undefined> = process.env
): boolean => (env.BACKGROUND_JOBS ?? "").trim().toLowerCase() !== "off";
