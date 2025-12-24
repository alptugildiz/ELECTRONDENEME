let bossesData = {};
let lastNotifiedBoss = null; // Tekrar bildirim göndermeyi engelle

// DOM Elementleri
const notificationSelect = document.getElementById("notificationMinutes");
const bossTimeElement = document.getElementById("bossTime");
const bossNamesElement = document.getElementById("bossNames");
const currentTimeElement = document.getElementById("currentTime");

// Sayfa yüklendiğinde boss schedule'ı otomatik yükle
window.addEventListener("DOMContentLoaded", async () => {
  const result = await window.electron.loadBossSchedule();
  if (result.success) {
    bossesData = result.bosses;
    updateNextBoss();
    // Her 30 saniye güncelle
    setInterval(updateNextBoss, 30000);
  }
});

// Select değiştiğinde notification counter'ı sıfırla
notificationSelect.addEventListener("change", () => {
  lastNotifiedBoss = null; // Sıfırla, yeni dakika değerine göre tekrar bildirim atılabilsin
});

// Bir sonraki boss'u hesapla ve göster
function updateNextBoss() {
  const now = new Date();
  const currentDay = getDayName(now.getDay());
  const currentHour = String(now.getHours()).padStart(2, "0");
  const currentMinute = String(now.getMinutes()).padStart(2, "0");
  const currentTime = `${currentHour}:${currentMinute}`;

  // Saat ve dakika göster
  currentTimeElement.textContent = `Şu an: ${currentTime}`;

  let nextBoss = null;
  let nextBossDay = null;
  let nextBossTime = null;

  // Bugün kalan boss'ları kontrol et
  if (bossesData[currentDay]) {
    const times = Object.keys(bossesData[currentDay]).sort();
    for (let time of times) {
      if (time > currentTime) {
        nextBoss = bossesData[currentDay][time];
        nextBossDay = currentDay;
        nextBossTime = time;
        break;
      }
    }
  }

  // Eğer bugünün geri kalanında boss yoksa, gelecek günü kontrol et
  if (!nextBoss) {
    const daysOrder = [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ];
    const currentDayIndex = daysOrder.indexOf(currentDay);

    for (let i = 1; i <= 7; i++) {
      const checkDayIndex = (currentDayIndex + i) % 7;
      const checkDay = daysOrder[checkDayIndex];

      if (bossesData[checkDay]) {
        const times = Object.keys(bossesData[checkDay]).sort();
        if (times.length > 0) {
          nextBoss = bossesData[checkDay][times[0]];
          nextBossDay = checkDay;
          nextBossTime = times[0];
          break;
        }
      }
    }
  }

  // Göster
  if (nextBoss) {
    bossTimeElement.textContent = nextBossTime;
    bossNamesElement.textContent = nextBoss.join(", ");

    // Sonraki boss'a kaç dakika kaldığını hesapla
    if (nextBossDay === currentDay) {
      const [bossHour, bossMinute] = nextBossTime.split(":");
      const bossDate = new Date();
      bossDate.setHours(parseInt(bossHour), parseInt(bossMinute), 0);

      const timeDiffMs = bossDate - now;
      const timeDiffMinutes = Math.floor(timeDiffMs / 1000 / 60);

      // Select'ten dakika değerini oku
      const notificationMinutes = parseInt(notificationSelect.value) || 10;

      // Eğer belirlenen dakika veya daha az kaldı ise bildirim gönder
      if (timeDiffMinutes <= notificationMinutes && timeDiffMinutes >= 0) {
        const bossKey = `${nextBossDay}-${nextBossTime}`;

        // Eğer bu boss için daha önce bildirim göndermediyse
        if (lastNotifiedBoss !== bossKey) {
          window.electron.sendNotification(
            `⏰ ${nextBoss.join(
              ", "
            )} - ${timeDiffMinutes} dakika içinde geliyor!`
          );
          lastNotifiedBoss = bossKey;
        }
      }
    }
  } else {
    bossTimeElement.textContent = "--:--";
    bossNamesElement.textContent = "Boss bulunamadı";
  }
}

// Gün adını ingilizce'ye çevir
function getDayName(dayIndex) {
  const days = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  return days[dayIndex];
}

// Test mesajı gönder
// testBtn.addEventListener("click", async () => {
//   const result = await window.electron.sendTestMessage();
//   if (result.success) {
//     console.log("✅ Test mesajı gönderildi!");
//   } else {
//     console.log("❌ " + result.message);
//   }
// });

// Window kontrol butonları
const minimizeBtn = document.getElementById("minimizeBtn");
const closeBtn = document.getElementById("closeBtn");
const pinBtn = document.getElementById("pinBtn");

let isAlwaysOnTop = false;

pinBtn.addEventListener("click", () => {
  isAlwaysOnTop = !isAlwaysOnTop;
  window.electron.toggleAlwaysOnTop(isAlwaysOnTop);
  pinBtn.classList.toggle("active");
});

minimizeBtn.addEventListener("click", () => {
  window.electron.minimizeWindow();
});

closeBtn.addEventListener("click", () => {
  window.electron.closeWindow();
});
