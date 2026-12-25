import os from 'node:os';
import path from 'node:path';
import multer from 'multer';
import { MAX_VIDEO_UPLOAD_BYTES } from '../config/constants.js';
import { badRequest, tooLarge } from '../utils/httpError.js';

// Receives one multipart file (field `file`) into a temporary folder; req.file describes it and
// the media service deletes it when done. Requests that are not multipart pass through untouched.
// Anything over the largest allowed size is cut off while it streams in: 413 FILE_TOO_LARGE.

const TMP_DIR = path.join(os.tmpdir(), 'phoenix-upload-tmp');

export function uploadFile(field = 'file') {
  const single = multer({
    dest: TMP_DIR,
    limits: { fileSize: MAX_VIDEO_UPLOAD_BYTES, files: 1, fields: 10, fieldSize: 10 * 1024 },
  }).single(field);

  return (req, res, next) =>
    single(req, res, (err) => {
      if (!err) return next();
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(tooLarge('FILE_TOO_LARGE', `Files can be up to ${MAX_VIDEO_UPLOAD_BYTES / 1024 / 1024} MB.`));
      }
      if (err instanceof multer.MulterError) {
        return next(badRequest('UPLOAD_FAILED', `The upload was not accepted (${err.code}). Send one file in the "${field}" field.`));
      }
      return next(err);
    });
}
