import react from '@vitejs/plugin-react';
import type {Plugin} from 'vite';
import {defineConfig} from 'vitest/config';
import {progressData} from './server/dataPlugin.ts';
import {worksOffline} from './server/offlinePlugin.ts';

// Everything you track is saved in this folder.
const dataFolder = process.env.PROGRESS_DATA_DIR ?? 'data';

// Only this computer can open the site, and its address never changes.
const address = {host: 'localhost', port: 5210, strictPort: true};

/** Vite opens the browser through PowerShell, which leaves its own name on the tracker's window. This puts ours back. */
const windowName: Plugin = {
  name: 'window-name',
  configurePreviewServer(server) {
    server.httpServer.on('request', () => {
      process.title = 'Progress Tracker';
    });
  },
};

// `--mode online` makes the version for the internet, in a folder of its own.
export default defineConfig(({mode}) => ({
  plugins: [react(), ...(mode === 'online' ? [worksOffline()] : [progressData(dataFolder), windowName])],
  server: address,
  preview: address,
  // Devices load the files once and then keep them, so their size is no concern.
  build: {chunkSizeWarningLimit: 5000, outDir: mode === 'online' ? 'dist-online' : 'dist'},
  test: {include: ['src/**/*.test.ts', 'server/**/*.test.ts', 'worker/**/*.test.ts']},
}));
