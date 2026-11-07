/* Jest mocks for native media/file modules (plain JS: kept loose on purpose). */
// Native media/file modules: inert defaults; tests override what they need.
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  launchCameraAsync: jest.fn(() => Promise.resolve({ canceled: true, assets: null })),
  launchImageLibraryAsync: jest.fn(() => Promise.resolve({ canceled: true, assets: null })),
}));

jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg', PNG: 'png' },
  ImageManipulator: {
    manipulate: jest.fn(() => {
      const context = {
        resize: jest.fn(() => context),
        renderAsync: jest.fn(() =>
          Promise.resolve({
            saveAsync: jest.fn((options) =>
              Promise.resolve({
                uri: 'file:///cache/manipulated.jpg',
                ...(options && options.base64 ? { base64: 'QUJD' } : {}),
              }),
            ),
          }),
        ),
      };
      return context;
    }),
  },
}));

jest.mock('expo-file-system', () => {
  // Tiny in-memory file system: existing file URIs (+ text contents when written).
  const files = new Set();
  const contents = new Map();
  class Directory {
    constructor(...parts) {
      this.uri = parts
        .map((p) => (typeof p === 'string' ? p : p.uri))
        .join('/')
        .replace(/\/+/g, '/')
        .replace('file:/', 'file:///');
    }
    create() {}
    list() {
      return [...files].filter((uri) => uri.startsWith(`${this.uri}/`)).map((uri) => new File(uri));
    }
    createFile(name) {
      const file = new File(this, name);
      file.create();
      return file;
    }
  }
  // The folder picker (Android): "Downloads" unless a test says otherwise.
  Directory.pickDirectoryAsync = jest.fn(() =>
    Promise.resolve(new Directory('content://downloads')),
  );
  class File {
    constructor(...parts) {
      this.uri = parts
        .map((p) => (typeof p === 'string' ? p : p.uri))
        .join('/')
        .replace(/\/+/g, '/')
        .replace('file:/', 'file:///');
    }
    get exists() {
      return files.has(this.uri);
    }
    get name() {
      return this.uri.slice(this.uri.lastIndexOf('/') + 1);
    }
    bytesSync() {
      return contents.get(this.uri) ?? '';
    }
    delete() {
      files.delete(this.uri);
      contents.delete(this.uri);
    }
    create() {
      files.add(this.uri);
    }
    writeSync(text) {
      files.add(this.uri);
      contents.set(this.uri, text);
    }
    // SDK 58: write() is async.
    write(text) {
      this.writeSync(text);
      return Promise.resolve();
    }
    text() {
      // Like the native module: content:// URIs (from other apps) can't be opened this way.
      if (this.uri.startsWith('content:')) return Promise.reject(new Error('Unsupported URI'));
      return Promise.resolve(contents.get(this.uri) ?? '');
    }
    copy(destination) {
      if (this.uri.startsWith('content:')) return Promise.reject(new Error('Unsupported URI'));
      files.add(destination.uri);
      if (contents.has(this.uri)) contents.set(destination.uri, contents.get(this.uri));
      return Promise.resolve();
    }
  }
  // Downloads "succeed": the file exists with the URL as its content.
  File.downloadFileAsync = jest.fn((url, destination) => {
    files.add(destination.uri);
    contents.set(destination.uri, `downloaded:${url}`);
    return Promise.resolve(destination);
  });
  return {
    Directory,
    File,
    Paths: { document: new Directory('file:///document'), cache: new Directory('file:///cache') },
    __files: files,
    __contents: contents,
  };
});

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(() => Promise.resolve({ canceled: true, assets: null })),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));

// Notifications (our local-only entry point): scheduling recorded on the jest.fn()s.
jest.mock('@/features/reminders/expoNotifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
  AndroidImportance: { DEFAULT: 3, HIGH: 4 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve(null)),
  deleteNotificationChannelAsync: jest.fn(() => Promise.resolve()),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ granted: false, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, canAskAgain: true })),
  getExactAlarmPermissionsAsync: jest.fn(() =>
    Promise.resolve({ granted: true, canAskAgain: true }),
  ),
  requestExactAlarmPermissionsAsync: jest.fn(() =>
    Promise.resolve({ granted: true, canAskAgain: true }),
  ),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('id')),
  cancelAllScheduledNotificationsAsync: jest.fn(() => Promise.resolve()),
}));

// Background refill: tasks are recorded, never run by the OS.
jest.mock('expo-task-manager', () => ({
  defineTask: jest.fn(),
  isTaskRegisteredAsync: jest.fn(() => Promise.resolve(false)),
}));
jest.mock('expo-background-task', () => ({
  BackgroundTaskStatus: { Restricted: 1, Available: 2 },
  BackgroundTaskResult: { Success: 1, Failed: 2 },
  getStatusAsync: jest.fn(() => Promise.resolve(2)),
  registerTaskAsync: jest.fn(() => Promise.resolve()),
  unregisterTaskAsync: jest.fn(() => Promise.resolve()),
}));

// Fresh test databases would open the first-launch intro on '/'; onboarding tests unmock this.
jest.mock('@/features/onboarding/launch', () => ({ useShouldOpenOnboarding: () => false }));

// Cloud is off by default in tests (no Supabase config); account/sync tests inject a fake client.
jest.mock('@/features/account/client', () => ({ getSupabase: jest.fn(() => null) }));

// Secure storage: an in-memory map.
jest.mock('expo-secure-store', () => {
  const store = new Map();
  return {
    __store: store,
    getItemAsync: jest.fn(async (key) => (store.has(key) ? store.get(key) : null)),
    setItemAsync: jest.fn(async (key, value) => {
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key) => {
      store.delete(key);
    }),
  };
});

// Legacy file reader (fallback for content:// files shared by other apps).
jest.mock('expo-file-system/legacy', () => ({
  readAsStringAsync: jest.fn(() => Promise.reject(new Error('legacy reader not mocked'))),
}));

// PDF printing: returns a cache file URI.
jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(() =>
    Promise.resolve({
      uri: 'file:///cache/Print/abc.pdf',
      numberOfPages: 1,
      base64: 'JVBERi0xLjQ=',
    }),
  ),
}));

// WebView: a plain View; tests call its onMessage prop to simulate a tapped picture.
jest.mock('react-native-webview', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const WebView = (props) => createElement(View, props);
  return { __esModule: true, WebView, default: WebView };
});
