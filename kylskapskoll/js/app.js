import {
  getStoredHouseholdId,
  storeHouseholdId,
  clearStoredHouseholdId,
  generateHouseholdCode,
  subscribeToItems,
  addItem,
  updateItem,
  deleteItem
} from "./db.js";
import { startScanner, stopScanner, lookupProduct } from "./scanner.js";

const CATS = ["kylskap", "frys", "skafferi"];
const CAT_LABEL = { kylskap: "Kylskåp", frys: "Frys", skafferi: "Skafferi" };
const CAT_COLOR = {
  kylskap: { accent: "#4F7F63", tint: "#E4EEE6" },
  frys: { accent: "#3E6E8F", tint: "#E2EBF0" },
  skafferi: { accent: "#B07C2C", tint: "#F2E8D3" }
};

const state = {
  householdId: null,
  items: [],
  activeCat: "kylskap",
  search: "",
  editingItemId: null,
  scanMode: "add",
  unsubscribe: null
};

// ---------- DOM ----------
const el = (id) => document.getElementById(id);
const setupScreen = el("setup-screen");
const appRoot = el("app-root");
const listContainer = el("list-container");
const emptyState = el("empty-state");
const toastEl = el("toast");

// ---------- Init ----------
function init() {
  const stored = getStoredHouseholdId();
  if (stored) {
    startApp(stored);
  } else {
    setupScreen.hidden = false;
  }
  bindStaticEvents();
}

function startApp(householdId) {
  state.householdId = householdId;
  setupScreen.hidden = true;
  appRoot.hidden = false;

  if (state.unsubscribe) state.unsubscribe();
  state.unsubscribe = subscribeToItems(
    householdId,
    (items) => {
      state.items = items;
      renderList();
      renderCounts();
    },
    (err) => {
      showToast("Kunde inte hämta listan. Kontrollera internetanslutning och Firebase-inställningar.");
      console.error(err);
    }
  );
}

// ---------- Rendering ----------
function renderCounts() {
  CATS.forEach((cat) => {
    const count = state.items.filter((i) => i.category === cat).length;
    el(`count-${cat}`).textContent = count;
  });
}

function renderList() {
  const term = state.search.trim().toLowerCase();
  const filtered = state.items
    .filter((i) => i.category === state.activeCat)
    .filter((i) => !term || i.name.toLowerCase().includes(term))
    .sort((a, b) => a.name.localeCompare(b.name, "sv"));

  listContainer.innerHTML = "";
  emptyState.hidden = filtered.length > 0;

  filtered.forEach((item) => {
    listContainer.appendChild(renderItemCard(item));
  });
}

function renderItemCard(item) {
  const card = document.createElement("div");
  card.className = "item-card";
  const colors = CAT_COLOR[item.category];
  card.style.setProperty("--accent", colors.accent);
  card.style.setProperty("--accent-tint", colors.tint);

  const main = document.createElement("div");
  main.className = "item-main";
  main.style.cursor = "pointer";

  const name = document.createElement("p");
  name.className = "item-name";
  name.textContent = item.name;

  const meta = document.createElement("div");
  meta.className = "item-meta";
  const metaBits = [];
  if (item.barcode) metaBits.push(item.barcode);
  meta.textContent = metaBits.join(" · ");

  main.appendChild(name);
  if (metaBits.length) main.appendChild(meta);
  main.addEventListener("click", () => openItemSheet(item));

  const qtyControls = document.createElement("div");
  qtyControls.className = "qty-controls";

  const minusBtn = document.createElement("button");
  minusBtn.textContent = "−";
  minusBtn.setAttribute("aria-label", "Minska antal");
  minusBtn.addEventListener("click", () => changeQty(item, -1));

  const qtyValue = document.createElement("span");
  qtyValue.className = "qty-value";
  qtyValue.textContent = `${item.quantity} ${item.unit || ""}`.trim();

  const plusBtn = document.createElement("button");
  plusBtn.textContent = "+";
  plusBtn.setAttribute("aria-label", "Öka antal");
  plusBtn.addEventListener("click", () => changeQty(item, 1));

  qtyControls.append(minusBtn, qtyValue, plusBtn);

  const deleteBtn = document.createElement("button");
  deleteBtn.className = "icon-btn";
  deleteBtn.setAttribute("aria-label", "Ta bort vara");
  deleteBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>`;
  deleteBtn.addEventListener("click", () => {
    deleteItem(state.householdId, item.id);
    showToast(`${item.name} borttagen`);
  });

  card.append(main, qtyControls, deleteBtn);
  return card;
}

function changeQty(item, delta) {
  const newQty = (item.quantity || 0) + delta;
  if (newQty <= 0) {
    deleteItem(state.householdId, item.id);
    showToast(`${item.name} borttagen`);
  } else {
    updateItem(state.householdId, item.id, { quantity: newQty });
  }
}

// ---------- Toast ----------
let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastEl.hidden = true), 2600);
}

// ---------- Item-sheet (lägg till / redigera) ----------
const itemOverlay = el("item-overlay");
let itemSheetCat = "kylskap";

function openItemSheet(existingItem, prefill) {
  state.editingItemId = existingItem ? existingItem.id : null;
  el("item-sheet-title").textContent = existingItem ? "Redigera vara" : "Lägg till vara";
  el("item-name-input").value = existingItem?.name || prefill?.name || "";
  el("item-qty-input").value = existingItem?.quantity ?? 1;
  el("item-unit-input").value = existingItem?.unit || "st";
  itemSheetCat = existingItem?.category || state.activeCat;
  updateCatChoiceUI("item-cat-choice", itemSheetCat);
  el("btn-delete-item").style.display = existingItem ? "block" : "none";
  itemOverlay.dataset.barcode = existingItem?.barcode || prefill?.barcode || "";
  itemOverlay.hidden = false;
  el("item-name-input").focus();
}

function closeItemSheet() {
  itemOverlay.hidden = true;
  state.editingItemId = null;
}

function updateCatChoiceUI(containerId, selectedCat) {
  document.querySelectorAll(`#${containerId} button`).forEach((btn) => {
    btn.classList.toggle("selected", btn.dataset.cat === selectedCat);
  });
}

function saveItemFromSheet() {
  const name = el("item-name-input").value.trim();
  if (!name) {
    showToast("Skriv ett namn på varan");
    return;
  }
  const quantity = Math.max(0, parseInt(el("item-qty-input").value, 10) || 0);
  const unit = el("item-unit-input").value.trim() || "st";
  const barcode = itemOverlay.dataset.barcode || null;

  if (state.editingItemId) {
    updateItem(state.householdId, state.editingItemId, {
      name, quantity, unit, category: itemSheetCat, barcode
    });
    showToast("Sparat");
  } else {
    addItem(state.householdId, { name, quantity, unit, category: itemSheetCat, barcode });
    showToast(`${name} tillagd`);
  }
  closeItemSheet();
}

// ---------- Skanning ----------
const scanOverlay = el("scan-overlay");
const scannerVideo = el("scanner-video");
const scanStatus = el("scan-status");

function openScanModal() {
  scanOverlay.hidden = false;
  scanStatus.textContent = "Startar kamera…";
  startScanner(
    scannerVideo,
    (code) => handleBarcodeDetected(code),
    (errMsg) => {
      scanStatus.textContent = errMsg;
    }
  );
  scanStatus.textContent = "";
}

function closeScanModal() {
  stopScanner();
  scanOverlay.hidden = true;
}

async function handleBarcodeDetected(barcode) {
  scanStatus.textContent = `Hittade kod: ${barcode}`;

  if (state.scanMode === "remove") {
    const match = state.items.find((i) => i.barcode === barcode);
    stopScanner();
    scanOverlay.hidden = true;
    if (match) {
      changeQty(match, -1);
    } else {
      showToast("Hittade ingen vara med den koden i listan");
    }
    return;
  }

  // Lägg till-läge: slå upp produkten, öppna ifyllt formulär
  scanStatus.textContent = "Slår upp produkt…";
  const existing = state.items.find((i) => i.barcode === barcode);
  const product = await lookupProduct(barcode);
  stopScanner();
  scanOverlay.hidden = true;

  if (existing) {
    changeQty(existing, 1);
    showToast(`${existing.name}: +1`);
    return;
  }

  openItemSheet(null, {
    name: product?.name || "",
    barcode
  });
}

// ---------- Hushåll ----------
const householdOverlay = el("household-overlay");

function showHouseholdModal() {
  el("household-code-display").textContent = state.householdId;
  householdOverlay.hidden = false;
}

// ---------- Statiska event-lyssnare ----------
function bindStaticEvents() {
  el("btn-create-household").addEventListener("click", () => {
    const code = generateHouseholdCode();
    storeHouseholdId(code);
    startApp(code);
    setTimeout(() => showHouseholdModal(), 300);
  });

  el("btn-join-household").addEventListener("click", () => {
    const code = el("join-code-input").value.trim().toUpperCase();
    if (!code) {
      showToast("Skriv in en kod");
      return;
    }
    storeHouseholdId(code);
    startApp(code);
  });

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      state.activeCat = tab.dataset.cat;
      renderList();
    });
  });

  el("search-input").addEventListener("input", (e) => {
    state.search = e.target.value;
    renderList();
  });

  el("btn-scan").addEventListener("click", openScanModal);
  el("btn-cancel-scan").addEventListener("click", closeScanModal);

  document.querySelectorAll("#scan-mode-choice button").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#scan-mode-choice button").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      state.scanMode = btn.dataset.mode;
    });
  });

  el("btn-manual-add").addEventListener("click", () => openItemSheet(null));
  el("btn-cancel-item").addEventListener("click", closeItemSheet);
  el("btn-save-item").addEventListener("click", saveItemFromSheet);
  el("btn-delete-item").addEventListener("click", () => {
    if (state.editingItemId) {
      deleteItem(state.householdId, state.editingItemId);
      showToast("Borttagen");
    }
    closeItemSheet();
  });

  document.querySelectorAll("#item-cat-choice button").forEach((btn) => {
    btn.addEventListener("click", () => {
      itemSheetCat = btn.dataset.cat;
      updateCatChoiceUI("item-cat-choice", itemSheetCat);
    });
  });

  el("household-pill").addEventListener("click", showHouseholdModal);
  el("btn-close-household").addEventListener("click", () => (householdOverlay.hidden = true));
  el("btn-copy-code").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(state.householdId);
      showToast("Kod kopierad");
    } catch (e) {
      showToast("Kunde inte kopiera. Markera koden manuellt.");
    }
  });
  el("btn-leave-household").addEventListener("click", () => {
    if (!confirm("Sluta se det här hushållets lista på den här enheten?")) return;
    clearStoredHouseholdId();
    if (state.unsubscribe) state.unsubscribe();
    appRoot.hidden = true;
    householdOverlay.hidden = true;
    setupScreen.hidden = false;
  });
}

init();
