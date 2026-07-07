import { firebaseConfig } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
export const dbInstance = getFirestore(app);

const STORAGE_KEY = "kylskapskoll_household_id";

export function getStoredHouseholdId() {
  return localStorage.getItem(STORAGE_KEY);
}

export function storeHouseholdId(id) {
  localStorage.setItem(STORAGE_KEY, id);
}

export function clearStoredHouseholdId() {
  localStorage.removeItem(STORAGE_KEY);
}

export function generateHouseholdCode() {
  // Läsbar kod, t.ex. "7K2M-9QRT", inte lätt att gissa av misstag
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const part = () =>
    Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  return `${part()}-${part()}`;
}

function itemsCollection(householdId) {
  return collection(dbInstance, "households", householdId, "items");
}

export function subscribeToItems(householdId, onChange, onError) {
  const q = query(itemsCollection(householdId));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      onChange(items);
    },
    onError
  );
}

export async function addItem(householdId, item) {
  return addDoc(itemsCollection(householdId), {
    name: item.name,
    barcode: item.barcode || null,
    category: item.category,
    quantity: item.quantity ?? 1,
    unit: item.unit || "st",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
}

export async function updateItem(householdId, itemId, fields) {
  return updateDoc(doc(dbInstance, "households", householdId, "items", itemId), {
    ...fields,
    updatedAt: serverTimestamp()
  });
}

export async function deleteItem(householdId, itemId) {
  return deleteDoc(doc(dbInstance, "households", householdId, "items", itemId));
}
