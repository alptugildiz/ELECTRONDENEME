const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electron", {
  initBot: (token, chatId) => ipcRenderer.invoke("init-bot", token, chatId),
  saveBossTimes: (times) => ipcRenderer.invoke("save-boss-times", times),
  sendTestMessage: () => ipcRenderer.invoke("send-test-message"),
  loadBossSchedule: () => ipcRenderer.invoke("load-boss-schedule"),
  minimizeWindow: () => ipcRenderer.invoke("minimize-window"),
  closeWindow: () => ipcRenderer.invoke("close-window"),
  toggleAlwaysOnTop: (enable) =>
    ipcRenderer.invoke("toggle-always-on-top", enable),
  sendNotification: (message) =>
    ipcRenderer.invoke("send-notification", message),
});
