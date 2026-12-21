import type { CapacitorConfig } from '@capacitor/cli';

const isDev = process.env.NODE_ENV === 'development';

const config: CapacitorConfig = {
  appId: 'com.vinylvault.app',
  appName: 'VinylVault',
  webDir: 'dist',
  server: {
    // Pour le développement, vous pouvez spécifier l'URL de votre API
    // En production, l'app utilisera les fichiers bundlés
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#0f172a',
      showSpinner: false,
    },
    StatusBar: {
      backgroundColor: '#1e293b',
      style: 'DARK',
    },
  },
  android: {
    allowMixedContent: isDev,
    captureInput: true,
    webContentsDebuggingEnabled: isDev,
  },
};

export default config;
