const assert = require('node:assert/strict');
const { mkdtemp, mkdir, readFile, rm, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { createReadStream } = require('node:fs');
const { randomBytes } = require('node:crypto');
const { PassThrough, Readable } = require('node:stream');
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

test('Expo finishes a multi-chunk npm pipeline when all entries are filtered', {
  timeout: 10000,
}, async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'expo-stream-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const file = join(cwd, 'stream.tgz');
  await writeFile(join(cwd, 'payload'), randomBytes(512 * 1024));
  await tar.create({ cwd, file, gzip: true }, ['payload']);
  await rm(join(cwd, 'payload'));
  let entries = 0;
  await pipeline(createReadStream(file), new PassThrough(), extract({
    cwd,
    filter() {
      entries++;
      return false;
    },
  }, []), { signal: t.signal });
  assert.equal(entries, 1);
  await assert.rejects(readFile(join(cwd, 'payload')), { code: 'ENOENT' });
});

test('Expo CLI uses the reviewed extraction adapter', () => {
  const { createRequire } = require('node:module');
  const mobile = createRequire(join(__dirname, '../../apps/mobile/package.json'));
  const expo = createRequire(mobile.resolve('expo/package.json'));
  const cli = createRequire(expo.resolve('@expo/cli'));
  assert.equal(expo('@expo/cli/package.json').version, '54.0.23');
  assert.equal(cli('tar').extract, extract);
  assert.equal(require('tar8/package.json').version, '8.1.8');
});
