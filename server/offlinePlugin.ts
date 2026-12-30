import {createHash} from 'node:crypto';
import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import type {Plugin} from 'vite';

/** The letters of the site's own words. Other alphabets load when something you wrote needs them. */
const isMainFont = (name: string): boolean => /-latin-(opsz|wght)-normal-.+\.woff2$/.test(name);

/**
 * Writes sw.js, the script with which a phone keeps the pages, so that the
 * tracker opens without internet. It gets the list of files to keep.
 */
export function worksOffline(): Plugin {
  let publicDir = '';
  return {
    name: 'works-offline',
    apply: 'build',
    // After Vite's own plugins, so that the page itself is ready too.
    enforce: 'post',
    configResolved(config) {
      publicDir = config.publicDir;
    },
    transformIndexHtml: {
      order: 'post',
      // Without this, the fonts would only start to load once everything else is there.
      handler: (_, {bundle = {}}) =>
        Object.keys(bundle)
          .filter(isMainFont)
          .map(name => ({tag: 'link', attrs: {rel: 'preload', as: 'font', type: 'font/woff2', href: `/${name}`, crossorigin: ''}})),
    },
    async generateBundle(_, bundle) {
      const own = await filesIn(publicDir);
      const built = Object.keys(bundle).filter(name => !/\.woff2?$/.test(name) || isMainFont(name));
      const files = ['/', ...[...built, ...own].filter(name => !/\.(md|html|map)$|^_/.test(name)).map(name => `/${name}`)].sort();

      // Another name for every change, so a phone notices that there is something new.
      const version = createHash('sha256');
      for (const name of files) version.update(name);
      for (const name of own) version.update(await readFile(path.join(publicDir, name)));
      const html = bundle['index.html'];
      if (html?.type !== 'asset') throw new Error('The page is not in the build.');
      version.update(html.source);

      const script = await readFile(new URL('../src/online/sw.js', import.meta.url), 'utf8');
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `const VERSION = '${version.digest('hex').slice(0, 12)}';\nconst FILES = ${JSON.stringify(files)};\n${script}`,
      });
    },
  };
}

async function filesIn(folder: string): Promise<string[]> {
  const entries = await readdir(folder, {recursive: true, withFileTypes: true});
  return entries
    .filter(entry => entry.isFile())
    .map(entry => path.relative(folder, path.join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
    .sort();
}
