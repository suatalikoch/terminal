import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.terminal.app',
  appName: 'Terminal',
  webDir: 'dist',
  android: {
    adjustMarginsForEdgeToEdge: 'force',
  },
};

export default config;
