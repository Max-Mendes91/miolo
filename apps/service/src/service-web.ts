import { DOCK_PATH, NOTE_QUICK_PATH } from '@miolo/contracts';
import { fontFiles, fontStylesheet } from '@miolo/core';
import { mkdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { SERVICE_BUILT, SERVICE_ROOT } from './service.constants';
import type { ServiceWebBody, ServiceWebLoaded } from './types/service.types';

const SERVICE_WEB = join(SERVICE_ROOT, 'apps', 'web');

const SERVICE_BOARD_FONTS_SKIPPED = 'Xiaolai';

const SERVICE_BOARD_FONTS = join('excalidraw', 'fonts');

const SERVICE_ICONS = join(SERVICE_WEB, 'assets');

const SERVICE_WEB_HASHED = /-[a-z0-9]{8}\.[a-z0-9]+$/u;

const SERVICE_WEB_PACKED = /\.(?:html|js|css|webmanifest|json|svg)$/u;

const SERVICE_WEB_KEPT = 'public, max-age=31536000, immutable';

export const SERVICE_HOST_DIR = SERVICE_BUILT ? SERVICE_ROOT : SERVICE_WEB;

async function serviceWebBuild() {
  const built = await Bun.build({
    entrypoints: [join(SERVICE_WEB, 'index.html')],
    minify: true,
    splitting: true,
    conditions: ['production'],
    define: { __dirname: '"/"', __filename: '"/"', 'process.env.NODE_ENV': '"production"' },
  });

  if (!built.success) {
    throw new AggregateError(built.logs, 'The window page did not build');
  }

  return built.outputs.map((output) => ({
    name: relative(dirname(built.outputs[0]?.path ?? output.path), output.path).replaceAll(sep, '/'),
    output,
  }));
}

function serviceWebFiles(): { name: string; path: string }[] {
  const fonts = join(dirname(Bun.resolveSync('@excalidraw/excalidraw/package.json', SERVICE_WEB)), 'dist', 'prod', 'fonts');

  return [
    ...[...new Bun.Glob('**/*.woff2').scanSync({ cwd: fonts })]
      .filter((file) => !file.startsWith(SERVICE_BOARD_FONTS_SKIPPED))
      .map((file) => ({ name: join(SERVICE_BOARD_FONTS, file).replaceAll(sep, '/'), path: join(fonts, file) })),
    ...fontFiles(),
    { name: 'icon-192.png', path: join(SERVICE_ICONS, 'icon-192.png') },
    { name: 'icon-512.png', path: join(SERVICE_ICONS, 'icon-512.png') },
    { name: 'notification-badge.png', path: join(SERVICE_ICONS, 'notification-badge.png') },
    { name: 'notification-faces.png', path: join(SERVICE_ICONS, 'notification-faces.png') },
    { name: 'sw.js', path: join(SERVICE_ICONS, 'sw.js') },
  ];
}

function serviceWebRoutes(name: string): string[] {
  return name === 'index.html' ? ['/', DOCK_PATH, NOTE_QUICK_PATH] : [`/${name}`];
}

function serviceWebRoute(name: string, read: () => Promise<ServiceWebBody>): (request: Request) => Promise<Response> {
  let loading: Promise<ServiceWebLoaded> | null = null;

  const load = async (): Promise<ServiceWebLoaded> => {
    const { bytes, type } = await read();
    const packed = SERVICE_WEB_PACKED.test(name) ? Bun.gzipSync(bytes) : null;

    return { bytes, type, tag: `W/"${Bun.hash(bytes).toString(36)}"`, packed };
  };

  const isHashed = SERVICE_WEB_HASHED.test(name);

  return async (request) => {
    loading ??= load().catch((error: unknown) => {
      loading = null;
      throw error;
    });

    const { bytes, type, tag, packed } = await loading;

    const headers = {
      'content-type': type,
      'cache-control': isHashed ? SERVICE_WEB_KEPT : 'no-cache',
      etag: tag,
      vary: 'accept-encoding',
    };

    if (request.headers.get('if-none-match') === tag) {
      return new Response(null, { status: 304, headers });
    }

    if (packed && /\bgzip\b/u.test(request.headers.get('accept-encoding') ?? '')) {
      return new Response(packed, { headers: { ...headers, 'content-encoding': 'gzip' } });
    }

    return new Response(bytes, { headers });
  };
}

function serviceWebFileRoutes(name: string, path: string): [string, (request: Request) => Promise<Response>][] {
  const handler = serviceWebRoute(name, async () => ({ bytes: await Bun.file(path).bytes(), type: Bun.file(path).type }));

  return serviceWebRoutes(name).map((route) => [route, handler]);
}

export async function serviceWebWrite(dir: string): Promise<void> {
  const pages = (await serviceWebBuild()).map(({ name, output }) => ({ name, body: output }));
  const files = serviceWebFiles().map(({ name, path }) => ({ name, body: Bun.file(path) }));
  const fonts = fontStylesheet();

  await Promise.all([...pages, ...files, { name: fonts.name, body: fonts.text }].map(async ({ name, body }) => {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    await Bun.write(join(dir, name), body);
  }));
}

export async function serviceWeb(prebuilt: string | null): Promise<Record<string, (request: Request) => Promise<Response>>> {
  if (prebuilt) {
    return Object.fromEntries([...new Bun.Glob('**/*').scanSync({ cwd: prebuilt })].flatMap((file) => serviceWebFileRoutes(file.replaceAll(sep, '/'), join(prebuilt, file))));
  }

  const built = await Promise.all((await serviceWebBuild()).map(async ({ name, output }) => ({
    name,
    type: output.type,
    bytes: new Uint8Array(await output.arrayBuffer()),
  })));

  const fonts = fontStylesheet();

  const pages = [
    ...built,
    { name: fonts.name, type: 'text/css; charset=utf-8', bytes: new TextEncoder().encode(fonts.text) },
  ].flatMap(({ name, type, bytes }) => {
    const handler = serviceWebRoute(name, async () => ({ bytes, type }));

    return serviceWebRoutes(name).map((route) => [route, handler] as const);
  });

  return Object.fromEntries([...pages, ...serviceWebFiles().flatMap(({ name, path }) => serviceWebFileRoutes(name, path))]);
}
