import { SCHEMA_LIMITS } from '../types/marketplace';

const TARGET_DATA_URL_MAX = SCHEMA_LIMITS.IMAGE_DATA_URL_MAX - 5000;

export function isValidListingImageDataUrl(value: string): boolean {
  return (
    typeof value === 'string' &&
    value.length >= 20 &&
    value.length <= SCHEMA_LIMITS.IMAGE_DATA_URL_MAX &&
    value.startsWith('data:image/')
  );
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode selected image file.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  mime: 'image/webp' | 'image/jpeg',
  quality: number
): string {
  const result = canvas.toDataURL(mime, quality);
  // Fallback to JPEG if browser lacks WebP encoder and returned PNG
  if (mime === 'image/webp' && !result.startsWith('data:image/webp')) {
    return canvas.toDataURL('image/jpeg', quality);
  }
  return result;
}

export async function compressListingPhoto(
  file: File,
  maxDimension = 840
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPG, PNG, or WebP).');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  let currentMax = maxDimension;
  const qualities = [0.82, 0.72, 0.62, 0.5, 0.38];

  for (let pass = 0; pass < 3; pass++) {
    const scale = Math.min(1, currentMax / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round((img.width || 1) * scale));
    const height = Math.max(1, Math.round((img.height || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image compression is not supported in this browser.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of qualities) {
      const encoded = encodeCanvas(canvas, 'image/webp', quality);
      if (encoded.length <= TARGET_DATA_URL_MAX) {
        return encoded;
      }
    }

    currentMax = Math.round(currentMax * 0.72);
  }

  throw new Error('Image is still too large after compression. Try a smaller photo.');
}
