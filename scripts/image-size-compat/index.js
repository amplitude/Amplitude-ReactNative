'use strict';

const { readFileSync } = require('node:fs');
const { imageSize } = require('image-size');

// Metro 0.73 calls its image parser with a path or a Buffer.
module.exports = function getImageSize(input) {
  return imageSize(typeof input === 'string' ? readFileSync(input) : input);
};
