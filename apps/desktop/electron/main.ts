import { app, BrowserWindow, dialog } from "electron";
import { autoUpdater } from "electron-updater";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function configureAutoUpdates(window: BrowserWindow) {
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on("update-downloaded", (update) => {
    void dialog.showMessageBox(window, {
      type: "info",
      title: "Update ready",
      message: `Yabil ${update.version} has downloaded. It will install the next time you close the app.`,
      buttons: ["OK"]
    });
  });
  autoUpdater.on("error", (error) => {
    console.warn("Unable to check for a Yabil update", error);
  });
  void autoUpdater.checkForUpdates();
}

async function createWindow(): Promise<BrowserWindow> {
  const window = new BrowserWindow({
    height: 900,
    minHeight: 768,
    minWidth: 1280,
    show: false,
    width: 1440,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "preload.js"),
      sandbox: true,
      webSecurity: true
    }
  });

  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, url) => {
    const devServerUrl = process.env.VITE_DEV_SERVER_URL;
    if (!url.startsWith("file:") && !(devServerUrl && url.startsWith(devServerUrl))) event.preventDefault();
  });

  window.once("ready-to-show", () => {
    window.maximize();
    window.show();
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    await window.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    await window.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  configureAutoUpdates(window);
  return window;
}

app.whenReady().then(() => {
  void createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
