import fs from 'fs';
import formidable from 'formidable';
import { HttpError } from '@/lib/apiHelpers';

export const MAX_FILE_SIZE = 5 * 1024 * 1024;

/**
 * Parses a multipart request holding one `file`, passes it to `onFile`, and always
 * removes the temporary file afterwards.
 */
export async function withUploadedFile(req, onFile) {
  const form = formidable({ maxFileSize: MAX_FILE_SIZE, maxFiles: 1 });
  const [fields, files] = await form.parse(req);
  const uploaded = Object.values(files).flat();
  try {
    const file = files.file?.[0];
    if (!file) throw new HttpError(400, 'Fayl topilmadi');
    return await onFile(file, fields);
  } finally {
    await Promise.all(uploaded.map((f) => fs.promises.unlink(f.filepath).catch(() => {})));
  }
}
