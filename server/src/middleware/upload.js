import multer from 'multer';
import { AppError } from '../utils/AppError.js';

const acceptedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!acceptedTypes.has(file.mimetype)) {
      return callback(new AppError('Only JPEG, PNG, and WebP images are accepted', 400));
    }
    callback(null, true);
  },
}).single('image');

export function validateImageContent(req, _res, next) {
  if (!req.file) return next(new AppError('An image file is required', 400));
  const bytes = req.file.buffer;
  const jpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  const webp = bytes.length >= 12 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP';
  if (!jpeg && !png && !webp) {
    return next(new AppError('The uploaded file is not a valid JPEG, PNG, or WebP image', 400));
  }
  next();
}
