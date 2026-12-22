import { useState } from 'react';
import Icon from '@/components/icons';
import { thumbnailUrl } from '@/lib/images';

export default function ProductThumbnail({ src, size = 44 }) {
  const [failed, setFailed] = useState(false);
  const box = { width: size, height: size };

  if (src && !failed) {
    return (
      // The product name is always next to it, so the picture itself is decorative.
      <img
        src={thumbnailUrl(src, size)}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        style={box}
        className="shrink-0 rounded-md bg-slate-100 object-cover"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <span style={box} className="flex shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-400">
      <Icon name="image" />
    </span>
  );
}
