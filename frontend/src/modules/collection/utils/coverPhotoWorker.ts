import { detectCoverCorners, straightenCoverPixels } from './coverGeometry';
import type { CoverJob, CoverJobResult } from './coverPhoto';

const worker = self as unknown as {
  onmessage: (event: MessageEvent<CoverJob>) => void;
  postMessage: (result: CoverJobResult, transfer?: Transferable[]) => void;
};

worker.onmessage = ({ data: job }) => {
  if (job.type === 'detect') {
    worker.postMessage({ type: 'detect', corners: detectCoverCorners(job.pixels) });
  } else {
    const result = straightenCoverPixels(job.pixels, job.corners);
    worker.postMessage({ type: 'straighten', ...result }, [result.data.buffer]);
  }
};
