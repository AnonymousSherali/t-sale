import { v2 as cloudinary } from 'cloudinary';
import { adminRoute, HttpError } from '@/lib/apiHelpers';
import { withUploadedFile } from '@/lib/uploads';

export const config = {
  api: { bodyParser: false },
};

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

async function upload(req, res) {
  if (!process.env.CLOUDINARY_CLOUD_NAME) {
    throw new HttpError(
      503,
      'Rasm yuklash sozlanmagan. Serverda CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY va CLOUDINARY_API_SECRET ni kiriting.'
    );
  }

  await withUploadedFile(req, async (file) => {
    if (!ALLOWED_TYPES.includes(file.mimetype)) {
      throw new HttpError(400, 'Faqat JPG, PNG, GIF yoki WEBP rasmlar qabul qilinadi');
    }
    const result = await cloudinary.uploader.upload(file.filepath, {
      folder: 'ecommerce-products',
      resource_type: 'image',
      // Cloudinary reads the actual content, so a renamed file is refused here.
      allowed_formats: ['jpg', 'png', 'gif', 'webp'],
    });
    res.status(200).json({ success: true, url: result.secure_url });
  });
}

export default adminRoute({ POST: upload }, { db: false });
