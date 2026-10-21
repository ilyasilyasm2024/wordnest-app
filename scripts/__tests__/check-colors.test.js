const fs = require('fs');
const os = require('os');
const path = require('path');

const { checkProject, findColorLiterals } = require('../check-colors');

describe('findColorLiterals', () => {
  it('finds hex colors of every valid length', () => {
    const hits = findColorLiterals("a = '#fff'; b = '#ffff'; c = '#1A2B3C'; d = '#1A2B3C80';");
    expect(hits.map((h) => h.match)).toEqual(['#fff', '#ffff', '#1A2B3C', '#1A2B3C80']);
  });

  it('finds rgb/rgba/hsl/hsla functions', () => {
    const hits = findColorLiterals('rgb(0,0,0) rgba(0,0,0,1) hsl(0,0%,0%) hsla(0,0%,0%,1)');
    expect(hits).toHaveLength(4);
  });

  it('reports line numbers', () => {
    expect(findColorLiterals("ok\nconst c = '#000000';")[0].line).toBe(2);
  });

  it('ignores things that are not colors', () => {
    expect(findColorLiterals("const id = '#12'; // issue #42; url#section")).toEqual([]);
  });
});

describe('checkProject', () => {
  const makeProject = (files) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'check-colors-'));
    for (const [file, content] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), content);
    }
    return root;
  };

  it('allows color literals only in src/theme/palette.ts and test files', () => {
    const root = makeProject({
      'src/theme/palette.ts': "export const palette = { white: '#FFFFFF' };",
      'src/components/Bad.tsx': "const style = { color: '#FF0000' };",
      'src/components/__tests__/Bad.test.tsx': "expect(color).toBe('#FF0000');",
    });
    expect(checkProject(root)).toEqual([
      { file: path.join('src', 'components', 'Bad.tsx'), line: 1, match: '#FF0000' },
    ]);
  });

  it('passes on the real project', () => {
    expect(checkProject(path.resolve(__dirname, '..', '..'))).toEqual([]);
  });
});
