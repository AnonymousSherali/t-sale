import { useState } from 'react';
import toast from 'react-hot-toast';
import FileDrop from '@/components/FileDrop';
import Icon from '@/components/icons';
import ProductThumbnail from '@/components/ProductThumbnail';
import { api } from '@/lib/api';

const REJECTIONS = {
  'file-too-large': 'hajmi 5MB dan katta',
  'file-invalid-type': 'JPG, PNG, GIF yoki WEBP emas',
};

export default function ImageUpload({ images, setImages, onBusyChange }) {
  const [isUploading, setIsUploading] = useState(false);

  function setBusy(busy) {
    setIsUploading(busy);
    onBusyChange(busy);
  }

  async function onDrop(accepted, rejected) {
    for (const { file, errors } of rejected) {
      toast.error(`${file.name}: ${REJECTIONS[errors[0].code] || "qabul qilib bo'lmadi"}`);
    }
    if (accepted.length === 0) return;

    setBusy(true);
    for (const file of accepted) {
      const body = new FormData();
      body.append('file', file);
      try {
        const { url } = await api('/api/upload', { method: 'POST', body });
        setImages((current) => [...current, url]);
      } catch (error) {
        toast.error(`${file.name}: ${error.message}`);
      }
    }
    setBusy(false);
  }

  return (
    <>
      {images.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-3">
          {images.map((url, index) => (
            <li key={url} className="relative">
              <ProductThumbnail src={url} size={96} />
              <button
                type="button"
                onClick={() => setImages((current) => current.filter((_, i) => i !== index))}
                aria-label={`${index + 1}-rasmni olib tashlash`}
                className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full bg-ink text-white hover:bg-red-700"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <FileDrop
        label="Rasm tanlash"
        busyLabel="Yuklanmoqda"
        hint="Yoki rasmni shu yerga tashlang. JPG, PNG, GIF yoki WEBP, 5MB gacha. Birinchi rasm ro'yxatda ko'rinadi."
        busy={isUploading}
        onDrop={onDrop}
        accept={{ 'image/jpeg': [], 'image/png': [], 'image/gif': [], 'image/webp': [] }}
        maxSize={5 * 1024 * 1024}
      />
    </>
  );
}
