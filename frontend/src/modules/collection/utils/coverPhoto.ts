import { detectCoverCorners, straightenCoverPixels, type CoverCorners } from './coverGeometry';

export type CoverJob =
  | { type: 'detect'; pixels: ImageData }
  | { type: 'straighten'; pixels: ImageData; corners: CoverCorners };

export type CoverJobResult =
  | { type: 'detect'; corners: CoverCorners | null }
  | ({ type: 'straighten' } & ReturnType<typeof straightenCoverPixels>);

async function runCoverJob(job: CoverJob, signal: AbortSignal): Promise<CoverJobResult> {
  signal.throwIfAborted();
  try {
    const worker = new Worker(new URL('./coverPhotoWorker.ts', import.meta.url), { type: 'module' });
    let abort: (() => void) | undefined;
    try {
      return await new Promise<CoverJobResult>((resolve, reject) => {
        abort = () => reject(signal.reason);
        signal.addEventListener('abort', abort, { once: true });
        worker.onmessage = (event: MessageEvent<CoverJobResult>) => resolve(event.data);
        worker.onerror = (event) => {
          event.preventDefault();
          reject(new Error('Cover worker unavailable'));
        };
        worker.onmessageerror = () => reject(new Error('Cover worker result could not be read'));
        worker.postMessage(job);
      });
    } finally {
      if (abort) signal.removeEventListener('abort', abort);
      worker.terminate();
    }
  } catch {
    signal.throwIfAborted();
    // Keep the photo flow available on browsers where module workers are restricted.
    return job.type === 'detect'
      ? { type: 'detect', corners: detectCoverCorners(job.pixels) }
      : { type: 'straighten', ...straightenCoverPixels(job.pixels, job.corners) };
  }
}

export async function openCoverPhoto(file: File): Promise<HTMLCanvasElement> {
  const picture = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1500 / Math.max(picture.width, picture.height));
    canvas.width = Math.max(2, Math.round(picture.width * scale));
    canvas.height = Math.max(2, Math.round(picture.height * scale));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Photo canvas unavailable');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    picture.close();
  }
}

export async function findPhotoCorners(source: HTMLCanvasElement, signal: AbortSignal): Promise<CoverCorners | null> {
  const thumbnail = document.createElement('canvas');
  const scale = Math.min(1, 300 / Math.max(source.width, source.height));
  thumbnail.width = Math.max(2, Math.round(source.width * scale));
  thumbnail.height = Math.max(2, Math.round(source.height * scale));
  const context = thumbnail.getContext('2d');
  if (!context) return null;
  context.drawImage(source, 0, 0, thumbnail.width, thumbnail.height);
  const result = await runCoverJob({ type: 'detect', pixels: context.getImageData(0, 0, thumbnail.width, thumbnail.height) }, signal);
  return result.type === 'detect' ? result.corners : null;
}

export async function makeCoverSquare(source: HTMLCanvasElement, corners: CoverCorners, signal: AbortSignal): Promise<File> {
  const context = source.getContext('2d');
  if (!context) throw new Error('Photo canvas unavailable');
  const result = await runCoverJob({ type: 'straighten', pixels: context.getImageData(0, 0, source.width, source.height), corners }, signal);
  signal.throwIfAborted();
  if (result.type !== 'straighten') throw new Error('No straightened photo');

  const output = document.createElement('canvas');
  output.width = output.height = result.size;
  const preview = output.getContext('2d');
  if (!preview) throw new Error('Photo canvas unavailable');
  preview.putImageData(new ImageData(result.data, result.size, result.size), 0, 0);
  for (const quality of [0.88, 0.76, 0.64]) {
    const jpeg = await new Promise<Blob | null>(resolve => output.toBlob(resolve, 'image/jpeg', quality));
    signal.throwIfAborted();
    if (jpeg && jpeg.size <= 1_048_576) return new File([jpeg], 'pochette.jpg', { type: 'image/jpeg' });
  }
  throw new Error('Could not encode the cover');
}
