/* Static checks of the Supabase SQL: every synced table is protected by Row Level Security. */
const fs = require('fs');
const path = require('path');

const dir = path.resolve(__dirname, '../../supabase/migrations');
const sql = fs
  .readdirSync(dir)
  .filter((file) => file.endsWith('.sql'))
  .sort()
  .map((file) => fs.readFileSync(path.join(dir, file), 'utf8'))
  .join('\n');

const created = [...sql.matchAll(/create table (?:if not exists )?public\.(\w+)/g)].map(
  (m) => m[1],
);
const loop = sql.match(/foreach t in array array\[([^\]]+)\]/);
const protectedTables = loop ? [...loop[1].matchAll(/'(\w+)'/g)].map((m) => m[1]) : [];
const explicitlyProtected = [
  ...sql.matchAll(/alter table public\.(\w+) enable row level security/g),
].map((m) => m[1]);

describe('supabase schema', () => {
  it('creates the synced tables', () => {
    expect(created).toEqual(
      expect.arrayContaining([
        'decks',
        'cards',
        'card_progress',
        'review_logs',
        'tags',
        'card_tags',
      ]),
    );
  });

  it('enables RLS with an own-rows policy on every table it creates', () => {
    for (const table of created) {
      expect([...protectedTables, ...explicitlyProtected]).toContain(table);
    }
    expect(sql).toMatch(
      /using \(\(select auth\.uid\(\)\) = user_id\) with check \(\(select auth\.uid\(\)\) = user_id\)/,
    );
  });

  it('ties every row to its owner and deletes it with the account', () => {
    const tables = sql.split(/create table /).slice(1);
    for (const body of tables.filter((b) => b.startsWith('public.'))) {
      if (/^public\.(ai_usage|shared_decks|ai_reports|app_config)/.test(body)) continue;
      expect(body).toMatch(
        /user_id uuid not null default auth\.uid\(\) references auth\.users \(id\) on delete cascade/,
      );
    }
  });

  it('account deletion is only callable by the signed-in user, for themselves', () => {
    expect(sql).toMatch(/delete from auth\.users where id = auth\.uid\(\)/);
    expect(sql).toMatch(/revoke all on function public\.delete_my_account\(\) from public, anon/);
  });

  it('never contains a secret key', () => {
    expect(sql).not.toMatch(/service_role|sk-ant-|sb_secret_/i);
  });
});
