import { createRequire } from 'node:module';

// pngjs ships CommonJS without TypeScript declarations.
interface Bitmap { width: number; height: number; data: Buffer }
export const PNG: {
  new(size: { width: number; height: number }): Bitmap;
  sync: { read(bytes: Buffer): Bitmap; write(image: Bitmap): Buffer };
} = createRequire(import.meta.url)('pngjs').PNG;
