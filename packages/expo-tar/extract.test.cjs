const assert = require('node:assert/strict');
const { mkdtemp, mkdir, readFile, rm, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const test = require('node:test');
const tar = require('tar8');
const { extract } = require('./index.cjs');

test('Expo file and npm stream extraction preserve content and entry renaming', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'expo-tar-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const file = join(cwd, 'fixture.tgz');
  await mkdir(join(cwd, 'package'));
  await writeFile(join(cwd, 'package/gitignore'), 'test');
  await tar.create({ cwd, file, gzip: true }, ['package/gitignore']);
  await rm(join(cwd, 'package'), { recursive: true });
  await extract({ cwd, file });
  assert.equal(await readFile(join(cwd, 'package/gitignore'), 'utf8'), 'test');
  await pipeline(Readable.from([await readFile(file)]), extract({
    cwd,
    strip: 1,
    onentry(entry) {
      entry.path = entry.path.replace(/gitignore$/, '.gitignore');
    },
  }, ['package/gitignore']));
  assert.equal(await readFile(join(cwd, '.gitignore'), 'utf8'), 'test');
  await assert.rejects(pipeline(Readable.from([Buffer.from('invalid')]), extract({ cwd }, [])));
});
