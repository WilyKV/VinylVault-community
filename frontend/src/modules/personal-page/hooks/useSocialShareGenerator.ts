import { useState, useCallback } from 'react';
import type { VinylRecord } from '@/shared/types/vinyl';

export type TemplateType = 'grid-2x2' | 'grid-3x3' | 'top-5' | 'carousel';
export type FormatType = 'instagram-story' | 'instagram-post' | 'tiktok';

interface ShareOptions {
  template: TemplateType;
  format: FormatType;
  backgroundColor: string;
  title: string;
  username: string;
}

const FORMAT_DIMENSIONS: Record<FormatType, { width: number; height: number }> = {
  'instagram-story': { width: 1080, height: 1920 },
  'instagram-post': { width: 1080, height: 1080 },
  'tiktok': { width: 1080, height: 1920 },
};

export function useSocialShareGenerator() {
  const [isGenerating, setIsGenerating] = useState(false);

  const loadImage = useCallback((url: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new Image();

      // Check if it's an external URL (Discogs, Spotify, etc.)
      const isExternal = url.includes('discogs.com') || url.includes('scdn.co') || url.includes('coverartarchive.org');

      // Use proxy for external images to avoid CORS
      const imageUrl = isExternal
        ? `${import.meta.env.VITE_API_URL}/api/image-proxy?url=${encodeURIComponent(url)}`
        : url;

      // Only set crossOrigin for non-proxied images
      if (!isExternal) {
        img.crossOrigin = 'anonymous';
      }

      const successHandler = () => {
        resolve(img);
      };

      const errorHandler = () => {
        console.warn(`Failed to load image via ${isExternal ? 'proxy' : 'direct'}: ${url}`);
        reject(new Error(`Failed to load image: ${url}`));
      };

      img.onload = successHandler;
      img.onerror = errorHandler;
      img.src = imageUrl;
    });
  }, []);

  const generateImage = useCallback(
    async (vinyls: VinylRecord[], options: ShareOptions): Promise<Blob> => {
      setIsGenerating(true);

      try {
        const { width, height } = FORMAT_DIMENSIONS[options.format];
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');

        if (!ctx) throw new Error('Canvas context not available');

        // Background
        ctx.fillStyle = options.backgroundColor;
        ctx.fillRect(0, 0, width, height);

        // Draw based on template
        switch (options.template) {
          case 'grid-2x2':
            await drawGrid(ctx, vinyls.slice(0, 4), 2, 2, width, height, loadImage);
            break;
          case 'grid-3x3':
            await drawGrid(ctx, vinyls.slice(0, 9), 3, 3, width, height, loadImage);
            break;
          case 'top-5':
            await drawTopList(ctx, vinyls.slice(0, 5), width, height, loadImage);
            break;
          case 'carousel':
            await drawCarousel(ctx, vinyls, width, height, loadImage);
            break;
        }

        // Title
        if (options.title) {
          ctx.fillStyle = 'white';
          ctx.font = 'bold 60px Arial';
          ctx.textAlign = 'center';
          ctx.fillText(options.title, width / 2, 80);
        }

        // Username
        if (options.username) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
          ctx.font = '40px Arial';
          ctx.textAlign = 'center';
          ctx.fillText(`@${options.username}`, width / 2, height - 60);
        }

        return new Promise((resolve, reject) => {
          canvas.toBlob((blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error('Failed to generate image'));
            }
          }, 'image/png');
        });
      } finally {
        setIsGenerating(false);
      }
    },
    [loadImage]
  );

  const drawGrid = async (
    ctx: CanvasRenderingContext2D,
    vinyls: VinylRecord[],
    cols: number,
    rows: number,
    canvasWidth: number,
    canvasHeight: number,
    loadImage: (url: string) => Promise<HTMLImageElement>
  ) => {
    const padding = 40;
    const gap = 20;
    const availableWidth = canvasWidth - padding * 2 - gap * (cols - 1);
    const availableHeight = canvasHeight - padding * 2 - gap * (rows - 1) - 200; // space for title/username
    const cellSize = Math.min(availableWidth / cols, availableHeight / rows);

    const startX = (canvasWidth - (cellSize * cols + gap * (cols - 1))) / 2;
    const startY = (canvasHeight - (cellSize * rows + gap * (rows - 1))) / 2;

    for (let i = 0; i < vinyls.length && i < cols * rows; i++) {
      const row = Math.floor(i / cols);
      const col = i % cols;
      const x = startX + col * (cellSize + gap);
      const y = startY + row * (cellSize + gap);

      const vinyl = vinyls[i];
      if (vinyl.coverUrl) {
        try {
          const img = await loadImage(vinyl.coverUrl);
          ctx.drawImage(img, x, y, cellSize, cellSize);
        } catch (err) {
          // Draw fallback
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(x, y, cellSize, cellSize);
        }
      }

      // Border
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 4;
      ctx.strokeRect(x, y, cellSize, cellSize);
    }
  };

  const drawTopList = async (
    ctx: CanvasRenderingContext2D,
    vinyls: VinylRecord[],
    _canvasWidth: number,
    canvasHeight: number,
    loadImage: (url: string) => Promise<HTMLImageElement>
  ) => {
    const padding = 40;
    const itemHeight = (canvasHeight - padding * 2 - 200) / 5;
    const coverSize = itemHeight - 20;

    for (let i = 0; i < vinyls.length && i < 5; i++) {
      const vinyl = vinyls[i];
      const y = padding + 100 + i * itemHeight;

      // Rank circle
      ctx.fillStyle = '#8b5cf6';
      ctx.beginPath();
      ctx.arc(padding + 50, y + coverSize / 2, 40, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'white';
      ctx.font = 'bold 48px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((i + 1).toString(), padding + 50, y + coverSize / 2);

      // Cover
      if (vinyl.coverUrl) {
        try {
          const img = await loadImage(vinyl.coverUrl);
          ctx.drawImage(img, padding + 120, y, coverSize, coverSize);
        } catch (err) {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(padding + 120, y, coverSize, coverSize);
        }
      }

      // Text
      ctx.fillStyle = 'white';
      ctx.font = 'bold 36px Arial';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const textX = padding + 140 + coverSize;
      ctx.fillText(vinyl.title, textX, y + 10);

      ctx.font = '28px Arial';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.fillText(vinyl.artist, textX, y + 60);
    }
  };

  const drawCarousel = async (
    ctx: CanvasRenderingContext2D,
    vinyls: VinylRecord[],
    canvasWidth: number,
    canvasHeight: number,
    loadImage: (url: string) => Promise<HTMLImageElement>
  ) => {
    const centerIndex = Math.floor(vinyls.length / 2);
    const centerSize = 600;
    const sideSize = 400;
    const gap = 20;

    const centerX = (canvasWidth - centerSize) / 2;
    const centerY = (canvasHeight - centerSize) / 2;

    // Side vinyls
    if (vinyls[centerIndex - 1]) {
      const vinyl = vinyls[centerIndex - 1];
      if (vinyl.coverUrl) {
        try {
          const img = await loadImage(vinyl.coverUrl);
          ctx.globalAlpha = 0.5;
          ctx.drawImage(img, centerX - sideSize - gap, centerY + (centerSize - sideSize) / 2, sideSize, sideSize);
          ctx.globalAlpha = 1;
        } catch (err) {
          // Skip
        }
      }
    }

    if (vinyls[centerIndex + 1]) {
      const vinyl = vinyls[centerIndex + 1];
      if (vinyl.coverUrl) {
        try {
          const img = await loadImage(vinyl.coverUrl);
          ctx.globalAlpha = 0.5;
          ctx.drawImage(img, centerX + centerSize + gap, centerY + (centerSize - sideSize) / 2, sideSize, sideSize);
          ctx.globalAlpha = 1;
        } catch (err) {
          // Skip
        }
      }
    }

    // Center vinyl
    const centerVinyl = vinyls[centerIndex];
    if (centerVinyl && centerVinyl.coverUrl) {
      try {
        const img = await loadImage(centerVinyl.coverUrl);
        ctx.drawImage(img, centerX, centerY, centerSize, centerSize);
      } catch (err) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(centerX, centerY, centerSize, centerSize);
      }
    }

    // Border
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 6;
    ctx.strokeRect(centerX, centerY, centerSize, centerSize);
  };

  return {
    generateImage,
    isGenerating,
  };
}
