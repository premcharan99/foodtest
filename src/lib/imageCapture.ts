const MAX_DIMENSION = 1280;
const JPEG_QUALITY = 0.85;

/**
 * Captures the current video frame onto an in-memory canvas and returns a JPEG Blob.
 * No files or storage APIs are touched.
 */
export async function captureVideoFrameToBlob(video: HTMLVideoElement): Promise<Blob> {
  const sourceWidth = video.videoWidth || 1280;
  const sourceHeight = video.videoHeight || 720;

  const scale = Math.min(1, MAX_DIMENSION / Math.max(sourceWidth, sourceHeight));
  const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
  const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize in-memory image canvas.');
  }

  ctx.drawImage(video, 0, 0, targetWidth, targetHeight);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/jpeg', JPEG_QUALITY);
  });

  // Clear canvas bitmap immediately
  ctx.clearRect(0, 0, targetWidth, targetHeight);
  canvas.width = 0;
  canvas.height = 0;

  if (!blob) {
    throw new Error('Failed to encode captured frame.');
  }

  return blob;
}

/**
 * Normalizes an image File from a native camera input into an in-memory JPEG Blob
 * sized safely for fast real-time Gemini upload.
 */
export async function normalizeImageFileToBlob(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please provide a valid image file.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Could not decode the selected image.'));
      element.src = objectUrl;
    });

    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Unable to initialize image canvas.');
    }

    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), 'image/jpeg', JPEG_QUALITY);
    });

    ctx.clearRect(0, 0, width, height);
    canvas.width = 0;
    canvas.height = 0;

    if (!blob) {
      throw new Error('Failed to process image.');
    }

    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
