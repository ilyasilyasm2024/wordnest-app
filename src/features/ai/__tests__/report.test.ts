import type { SupabaseClient } from '@supabase/supabase-js';

import { aiReportMailto, sendAiReport, type AiReport } from '../report';

const report: AiReport = {
  reason: 'offensive',
  action: 'suggestTranslation',
  input: 'apple',
  output: 'something bad',
  appVersion: '1.1.0',
};

function client(result: { error: unknown } | Error) {
  const insert = jest.fn(async () => {
    if (result instanceof Error) throw result;
    return result;
  });
  return { insert, client: { from: jest.fn(() => ({ insert })) } as unknown as SupabaseClient };
}

describe('AI reports', () => {
  it('sends the report to ai_reports', async () => {
    const fake = client({ error: null });
    expect(await sendAiReport(fake.client, report)).toBe(true);
    expect(fake.client.from).toHaveBeenCalledWith('ai_reports');
    expect(fake.insert).toHaveBeenCalledWith({
      reason: 'offensive',
      action: 'suggestTranslation',
      input: 'apple',
      output: 'something bad',
      app_version: '1.1.0',
    });
  });

  it('reports failure without cloud, on server errors and offline', async () => {
    expect(await sendAiReport(null, report)).toBe(false);
    expect(await sendAiReport(client({ error: { message: 'x' } }).client, report)).toBe(false);
    expect(await sendAiReport(client(new TypeError('Network request failed')).client, report)).toBe(
      false,
    );
  });

  it('long texts are cut to the table limits', async () => {
    const fake = client({ error: null });
    await sendAiReport(fake.client, {
      ...report,
      output: 'x'.repeat(5000),
      input: 'y'.repeat(900),
    });
    const [row] = fake.insert.mock.calls[0] as unknown as [{ output: string; input: string }];
    expect(row.output).toHaveLength(2000);
    expect(row.input).toHaveLength(500);
  });

  it('fallback email carries the content', () => {
    const url = aiReportMailto(report);
    expect(url).toMatch(/^mailto:ilyas\.qb\.dev@gmail\.com\?subject=WordNest%20AI%20report/);
    expect(decodeURIComponent(url)).toContain('AI answer: something bad');
  });
});
