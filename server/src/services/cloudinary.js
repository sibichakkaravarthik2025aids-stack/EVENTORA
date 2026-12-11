import { v2 as cloudinary } from 'cloudinary';

function configured() {
  return Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
}

export function configureCloudinary() {
  if (!configured()) return false;
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  return true;
}

export function uploadImage(buffer, folder) {
  if (!configureCloudinary()) throw new Error('Cloudinary is not configured');
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image', overwrite: false, use_filename: false },
      (error, result) => error ? reject(error) : resolve(result),
    );
    stream.end(buffer);
  });
}

export async function deleteImage(publicId) {
  if (!publicId) return;
  if (!configureCloudinary()) throw new Error('Cloudinary is not configured');
  await cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true });
}
