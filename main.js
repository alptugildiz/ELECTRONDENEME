const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const TelegramBot = require("node-telegram-bot-api");
const cron = require("node-cron");
require("dotenv").config();

let mainWindow;
let bot;
let botToken = process.env.TELEGRAM_BOT_TOKEN;
let chatId = process.env.TELEGRAM_CHAT_ID;
let bossTimes = []; // Boss time'ları saklayacak

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 200,
    height: 240,
    frame: false,
    transparent: false,
    backgroundColor: "#1a1a1a",
    alwaysOnTop: false,
    borderRadius: 20,
    roundedCorners: true,
    backgroundMaterial: "acrylic",
    webPreferences: {
      preload: path.join(__dirname, "src/preload.js"),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  mainWindow.loadFile("src/index.html");
  //   mainWindow.webContents.openDevTools(); // Geliştirme sırasında DevTools

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.on("ready", () => {
  createWindow();
  loadBossSchedule();
  initBotAndStartSchedule();
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// Telegram botunu başlat
ipcMain.handle("init-bot", async (event, token, chatID) => {
  try {
    botToken = token;
    chatId = chatID;
    bot = new TelegramBot(botToken, { polling: true });
    return { success: true, message: "Bot başlatıldı" };
  } catch (error) {
    return { success: false, message: error.message };
  }
});

// Boss time'ları kaydet ve zamanlayıcı kur
ipcMain.handle("save-boss-times", async (event, times) => {
  try {
    bossTimes = times;
    setupSchedules();
    return { success: true, message: "Boss zamanları kaydedildi" };
  } catch (error) {
    return { success: false, message: error.message };
  }
});

// Zamanlayıcıları kur
function setupSchedules() {
  bossTimes.forEach((bossTime) => {
    const [hours, minutes] = bossTime.time.split(":");

    // 10 dakika öncesinde çalışacak cron job
    const cronTime = `${minutes - 10} ${hours} * * *`;

    cron.schedule(cronTime, () => {
      sendNotification(bossTime.name);
    });
  });
}

// Telegram mesajı gönder
async function sendNotification(bossName) {
  if (!bot || !chatId) {
    console.log("Bot başlatılmamış");
    return;
  }

  const message = `⚠️ ${bossName} 10 dakika içinde gelecek!`;
  try {
    await bot.sendMessage(chatId, message);
    console.log("Mesaj gönderildi:", message);
  } catch (error) {
    console.error("Mesaj gönderilemedi:", error);
  }
}

// Test mesajı gönder
ipcMain.handle("send-test-message", async () => {
  if (!bot || !chatId) {
    return { success: false, message: "Bot başlatılmamış" };
  }

  try {
    await bot.sendMessage(
      chatId,
      "✅ Test mesajı - Telegram bağlantısı çalışıyor!"
    );
    return { success: true, message: "Test mesajı gönderildi" };
  } catch (error) {
    return { success: false, message: error.message };
  }
});

// Boss schedule'ı JSON'dan yükle
function loadBossSchedule() {
  try {
    const bossesPath = path.join(__dirname, "bosses.json");
    const bossesData = JSON.parse(fs.readFileSync(bossesPath, "utf-8"));
    bossTimes = bossesData;
    console.log("✅ Boss schedule yüklendi");
    return { success: true, bosses: bossesData };
  } catch (error) {
    console.error("❌ Boss schedule yüklenemedi:", error);
    return { success: false, message: error.message };
  }
}

// Bot'u başlat ve schedule'ı kur
function initBotAndStartSchedule() {
  if (botToken && chatId) {
    try {
      bot = new TelegramBot(botToken, { polling: true });
      console.log("✅ Telegram bot başlatıldı");

      // Schedule'ı başlat
      if (bossTimes && Object.keys(bossTimes).length > 0) {
        startScheduleFromJSON(bossTimes);
      }
    } catch (error) {
      console.error("❌ Bot başlatılamadı:", error);
    }
  }
}

// JSON'dan schedule başlat
function startScheduleFromJSON(bossesData) {
  const dayNumbers = {
    Sunday: 0,
    Monday: 1,
    Tuesday: 2,
    Wednesday: 3,
    Thursday: 4,
    Friday: 5,
    Saturday: 6,
  };

  Object.keys(bossesData).forEach((day) => {
    Object.keys(bossesData[day]).forEach((time) => {
      const bosses = bossesData[day][time];
      const [hours, minutes] = time.split(":");
      const notificationMinutes = parseInt(minutes) - 10;
      const notificationHours =
        notificationMinutes < 0
          ? (parseInt(hours) - 1 + 24) % 24
          : parseInt(hours);
      const adjustedMinutes =
        notificationMinutes < 0
          ? notificationMinutes + 60
          : notificationMinutes;
      const dayNum = dayNumbers[day];

      const cronTime = `${adjustedMinutes} ${notificationHours} * * ${dayNum}`;

      cron.schedule(cronTime, () => {
        bosses.forEach((boss) => sendNotification(boss));
      });
    });
  });

  console.log("✅ Boss schedule zamanlayıcıları kuruldu");
}

// Window kontrol
ipcMain.handle("minimize-window", async () => {
  if (mainWindow) {
    mainWindow.minimize();
  }
});

ipcMain.handle("close-window", async () => {
  if (mainWindow) {
    mainWindow.close();
  }
});

// Boss schedule'ı renderer'dan yükle
ipcMain.handle("load-boss-schedule", async () => {
  return loadBossSchedule();
});

// Always on top toggle
ipcMain.handle("toggle-always-on-top", async (event, enable) => {
  if (mainWindow) {
    mainWindow.setAlwaysOnTop(enable);
  }
});

// Bildirim gönder (Telegram)
ipcMain.handle("send-notification", async (event, message) => {
  if (!bot || !chatId) {
    return { success: false, message: "Bot başlatılmamış" };
  }

  try {
    await bot.sendMessage(chatId, message);
    console.log("📢 Bildirim gönderildi:", message);
    return { success: true, message: "Bildirim gönderildi" };
  } catch (error) {
    console.error("❌ Bildirim gönderilemedi:", error);
    return { success: false, message: error.message };
  }
});
