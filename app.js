// ================== CONFIG ==================
const LCD = "https://terra-classic-lcd.publicnode.com"; // Terra Classic LCD
const MICRO = 1_000_000;

// 3rd‑party burn istatistiği için CORS’a açık bir proxy kullan.
// Beklenen şema: { burn_24h:number, burn_7d:number, total_burn:number }
const BURN_API = null; // örn: "https://your-worker.example.com/burn"

// ================== HELPERS ==================
const fmt = (n) => Number(n).toLocaleString(undefined);
async function fetchJSON(url, { timeout = 15000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    return await res.json();
  } finally { clearTimeout(timer); }
}

// ================== SUPPLY ==================
async function getTotalSupplySafe() {
  // uluna -> ulunc fallback (ağda hangisi aktifse onu bul)
  const denoms = ["uluna", "ulunc"];
  for (const denom of denoms) {
    try {
      const data = await fetchJSON(
        `${LCD}/cosmos/bank/v1beta1/supply/by_denom?denom=${denom}`
      );
      // Beklenen: { amount: { denom, amount } }
      const micro = data?.amount?.amount;
      if (micro) {
        // micro -> LUNC (1e6), LUNC -> trilyon (1e12)
        const trillions = Number(micro) / (MICRO * 1e6);
        return { denom, display: `${trillions.toFixed(2)}T LUNC` };
      }
    } catch (e) {
      console.warn(`Supply fetch failed for ${denom}:`, e.message);
    }
  }
  throw new Error("Total supply yanıtı beklenenden farklı.");
}

// ================== STAKING ==================
async function getStakeInfo() {
  const data = await fetchJSON(`${LCD}/cosmos/staking/v1beta1/pool`);
  const bonded = Number(data?.pool?.bonded_tokens || 0) / MICRO;
  const notBonded = Number(data?.pool?.not_bonded_tokens || 0) / MICRO;
  const ratio = bonded + notBonded > 0 ? (bonded / (bonded + notBonded)) * 100 : 0;
  return { bonded, ratio };
}

// ================== BURN STATS (optional) ==================
async function getBurnStats() {
  if (!BURN_API) {
    // Proxy ayarlanana kadar N/A göster
    return { burn24h: null, burn7d: null, total: null };
  }
  try {
    const data = await fetchJSON(BURN_API);
    return {
      burn24h: data?.burn_24h ?? null,
      burn7d:  data?.burn_7d  ?? null,
      total:   data?.total_burn ?? null
    };
  } catch (e) {
    console.warn("Burn stats fetch failed:", e.message);
    return { burn24h: null, burn7d: null, total: null };
  }
}

// ================== RENDER ==================
async function render() {
  // Total Supply
  try {
    const t = await getTotalSupplySafe();
    document.getElementById("totalSupply").textContent = t.display;
  } catch (e) {
    console.error("Total supply hatası:", e.message);
    document.getElementById("totalSupply").textContent = "Failed to load";
  }

  // Stake
  try {
    const { bonded, ratio } = await getStakeInfo();
    document.getElementById("stakeRatio").textContent = `${ratio.toFixed(2)}%`;
    document.getElementById("stakedTotal").textContent = `${fmt(bonded)} LUNC`;
  } catch (e) {
    document.getElementById("stakeRatio").textContent = "Failed to load";
    document.getElementById("stakedTotal").textContent = "Failed to load";
  }

  // Burn
  const burn = await getBurnStats();
  document.getElementById("burn24h").textContent =
    burn.burn24h != null ? `${fmt(burn.burn24h)} LUNC` : "N/A";
  document.getElementById("burn7d").textContent =
    burn.burn7d  != null ? `${fmt(burn.burn7d)} LUNC`  : "N/A";
  document.getElementById("burnTotal").textContent =
    burn.total    != null ? `${fmt(burn.total)} LUNC`   : "N/A";
}

// ================== WALLET BUTTONS (placeholder) ==================
document.getElementById("connectWallet").addEventListener("click", () => {
  // Buraya Keplr + CosmJS entegrasyonu eklenecek
  alert("Keplr connection flow burada olacak (CosmJS).");
  document.getElementById("burnNow").disabled = false;
});

document.getElementById("burnNow").addEventListener("click", () => {
  // Buraya sendTokens ile burn adresine gönderim eklenecek
  alert("Burn tx sent (sendTokens entegrasyonu eklenecek).");
});

// İlk yükleme + periyodik yenileme
render();
setInterval(render, 60_000);

