'use strict';

const { Buffer } = require('node:buffer');
const { EventEmitter } = require('node:events');
const { PassThrough, Readable, Writable } = require('node:stream');
const tar = require('tar-v8');

// npm and pacote still pipe Node streams. tar 8 reads and writes Web streams.
function create(options, files) {
  const archive = tar.create(options, files);
  if (options.file) return archive;

  const stream = Readable.fromWeb(archive);
  stream.concat = async () => Buffer.concat(await stream.toArray());
  return stream;
}

function extract(options, files) {
  if (options.file || options.input) return tar.extract(options, files);

  const input = new PassThrough();
  const extraction = tar.extract({ ...options, input }, files);
  const stream = new Writable({
    write(chunk, encoding, callback) {
      input.write(chunk, encoding, callback);
    },
    final(callback) {
      input.end();
      extraction.then(() => callback(), callback);
    },
    destroy(error, callback) {
      input.destroy();
      callback(error);
    },
  });
  extraction.catch((error) => {
    if (!stream.writableEnded) stream.destroy(error);
  });
  stream.once('finish', () => stream.emit('end'));
  return stream;
}

function createListEntry(entry) {
  let contents;
  function readContents() {
    contents ??= Buffer.from(entry.bytes());
    return contents;
  }

  const legacyEntry = Object.assign(new EventEmitter(), entry);
  legacyEntry.resume = () => {};
  legacyEntry.concat = async () => readContents();
  return { legacyEntry, readContents };
}

function list(options, files) {
  if (options.file || options.input) return tar.list(options, files);

  const { filter, onentry, ...entryOptions } = options;
  const stream = new EventEmitter();
  // npm and libnpmdiff inspect the entries synchronously when given a Buffer.
  stream.end = (archive) => {
    try {
      for (const entry of tar.entriesSync(archive, entryOptions)) {
        const { legacyEntry, readContents } = createListEntry(entry);
        if (filter && !filter(entry.path, legacyEntry)) continue;
        onentry?.(legacyEntry);
        if (legacyEntry.listenerCount('data')) {
          legacyEntry.emit('data', readContents());
        }
        legacyEntry.emit('end');
      }
    } catch (error) {
      stream.emit('error', error);
    }
    return stream;
  };
  return stream;
}

module.exports = {
  ...tar,
  c: create,
  create,
  t: list,
  list,
  x: extract,
  extract,
};
