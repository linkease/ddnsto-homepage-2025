import type { AstroIntegration } from 'astro';
import { mkdir, writeFile } from 'node:fs/promises';
import { buildSnapshot } from '../src/features/docs/snapshot';
import { contentRoot } from '../src/features/docs/urls.mjs';
import softwarePhotos from '../src/content/softwarePhotos.json';

const pinnedImages = new Set(
  Object.values(softwarePhotos).map((photo) => '/images/' + photo.original),
);

export function docsIntegration(): AstroIntegration {
  return {
    name: 'ddnsto-docs',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const files = await buildSnapshot();
        for (const { file, body } of files.values()) {
          const destination = new URL(contentRoot.slice(1) + file, dir);
          await mkdir(new URL('.', destination), { recursive: true });
          await writeFile(destination, body);
        }
      },
      'astro:server:setup': ({ server }) => {
        let snapshot: ReturnType<typeof buildSnapshot> | undefined;
        server.middlewares.use(contentRoot, async (request, response, next) => {
          const path = new URL(request.url || '/', 'http://localhost').pathname;
          // Vite can serve the pinned tutorial originals immediately from public/.
          if (pinnedImages.has(path)) return next();
          try {
            snapshot ??= buildSnapshot().catch((error) => {
              snapshot = undefined;
              throw error;
            });
            const file = (await snapshot).get(
              decodeURIComponent(path.slice(1)),
            );
            if (!file) return next();
            response.setHeader('Content-Type', file.type);
            response.end(file.body);
          } catch (error) {
            next(error);
          }
        });
      },
    },
  };
}
