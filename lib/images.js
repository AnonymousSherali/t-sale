export function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

/**
 * A resized version of a Cloudinary image, in the best format the browser
 * accepts. Table thumbnails were downloading the full-size original (up to 5MB).
 * Other URLs are returned unchanged.
 */
export function thumbnailUrl(url, size) {
  if (!/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url || '')) return url;
  // Twice the display size, for high-density screens.
  const px = size * 2;
  return url.replace('/image/upload/', `/image/upload/c_fill,w_${px},h_${px},f_auto,q_auto/`);
}
