import type { SupabaseClient } from '@supabase/supabase-js';

import { SUPPORT_EMAIL } from '@/lib/links';

export type AiReportReason = 'offensive' | 'wrong';

export type AiReport = {
  reason: AiReportReason;
  /** Which AI feature produced it (e.g. "suggestTranslation"). */
  action: string;
  /** What the user asked (word or topic). */
  input: string;
  /** The reported AI text. */
  output: string;
  appVersion: string;
};

/** Sends a report to the `ai_reports` table; false if it couldn't be sent (no cloud / offline). */
export async function sendAiReport(
  client: SupabaseClient | null,
  report: AiReport,
): Promise<boolean> {
  if (!client) return false;
  try {
    const { error } = await client.from('ai_reports').insert({
      reason: report.reason,
      action: report.action.slice(0, 40),
      input: report.input.slice(0, 500),
      output: report.output.slice(0, 2000),
      app_version: report.appVersion.slice(0, 20),
    });
    return !error;
  } catch {
    return false;
  }
}

/** Fallback when the report can't be sent: an email to support with the content. */
export function aiReportMailto(report: AiReport): string {
  const body =
    `Reason: ${report.reason}\nFeature: ${report.action}\nAsked: ${report.input}\n` +
    `AI answer: ${report.output}\nWordNest ${report.appVersion}`;
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('WordNest AI report')}&body=${encodeURIComponent(body)}`;
}
