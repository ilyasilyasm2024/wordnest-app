import fs from 'fs';
import path from 'path';

import { appRoutes } from '@/test-utils/appRoutes';

const APP_DIR = path.resolve(__dirname, '..');

function routeFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === '__tests__') return [];
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return routeFiles(full);
    return /\.tsx$/.test(entry.name) ? [path.relative(APP_DIR, full).replace(/\.tsx$/, '')] : [];
  });
}

describe('test route map', () => {
  it('contains every route file in src/app', () => {
    expect(Object.keys(appRoutes).sort()).toEqual(routeFiles(APP_DIR).sort());
  });
});
