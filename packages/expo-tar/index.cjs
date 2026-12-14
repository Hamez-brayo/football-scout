// Expo CLI 54 pipes npm archives into tar 7's writable extractor.
// tar 8 takes the input directly. Keep this adapter scoped to CLI 54.0.23.
const { Duplex } = require('node:stream');
const tar = require('tar8');

exports.extract = (options, files) => {
  if (options.file) return tar.extract(options, files);
  return Duplex.from(async (input) => {
    await tar.extract({ ...options, input }, files);
  });
};
