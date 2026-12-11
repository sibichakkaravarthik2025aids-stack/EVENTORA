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
