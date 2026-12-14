// Expo CLI 54 pipes npm archives into tar 7's writable extractor.
// tar 8 takes the input directly. Keep this adapter scoped to CLI 54.0.23.
const tar = require('tar8');

exports.extract = (options, files) => {
  if (options.file) return tar.extract(options, files);
  return async (input) => tar.extract({ ...options, input }, files);
};
