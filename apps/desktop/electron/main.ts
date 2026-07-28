import { app, BrowserWindow, dialog } from "electron";
import electronUpdater from "electron-updater";
import { appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const { autoUpdater } = electronUpdater;

function writeUpdaterLog(event: string, detail?: unknown) {
  const timestamp = new Date().toISOString();
  const message = detail instanceof Error ? detail.stack ?? detail.message : detail == null ? "" : ` ${String(detail)}`;

  try {
    const userDataPath = app.getPath("userData");
    mkdirSync(userDataPath, { recursive: true });
    appendFileSync(path.join(userDataPath, "updater.log"), `${timestamp} ${event}${message}\n`);
  } catch {
    // Update diagnostics must never prevent the desktop app from opening.
  }
}

function configureAutoUpdates(window: BrowserWindow) {
  writeUpdaterLog("updater-config", `packaged=${app.isPackaged}`);
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on("checking-for-update", () => writeUpdaterLog("checking-for-update"));
  autoUpdater.on("update-available", (update) => writeUpdaterLog("update-available", update.version));
  autoUpdater.on("update-not-available", (update) => writeUpdaterLog("update-not-available", update.version));
  autoUpdater.on("download-progress", (progress) => writeUpdaterLog("download-progress", `${Math.round(progress.percent)}%`));
  autoUpdater.on("update-downloaded", (update) => {
    writeUpdaterLog("update-downloaded", update.version);
    void dialog.showMessageBox(window, {
      type: "info",
      title: "Update ready",
      message: `Yabil ${update.version} has downloaded. It will install the next time you close the app.`,
      buttons: ["OK"]
    });
  });
  autoUpdater.on("error", (error) => {
    writeUpdaterLog("update-error", error);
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

  // Keep desktop updates independent from renderer/API availability. A failed page
  // load must not prevent users from receiving the next corrected release.
  configureAutoUpdates(window);

  if (process.env.VITE_DEV_SERVER_URL) {
    await window.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    await window.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  return window;
}

app.whenReady().then(() => {
  writeUpdaterLog("app-ready", `packaged=${app.isPackaged} userData=${app.getPath("userData")}`);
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
