// Using Firebase modular SDK (v12). This file is loaded as a module from index.html.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  where
} from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";

console.log('TimeWise (module) starting...');

// 🔥 Your Firebase config (kept from previous file)
const firebaseConfig = {
  apiKey: "AIzaSyD-KvGzNC5Be1UWSh9xMptN3MAOUJ0Zlks",
  authDomain: "timewise-1c93a.firebaseapp.com",
  projectId: "timewise-1c93a",
  storageBucket: "timewise-1c93a.firebasestorage.app",
  messagingSenderId: "374679367241",
  appId: "1:374679367241:web:60317f5f483dc4a9579998",
  measurementId: "G-JQ8X5XK8C9"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const form = document.getElementById("scheduleForm");
const activityInput = document.getElementById("activityInput");
const timeInput = document.getElementById("timeInput");
const itemDateInput = document.getElementById("itemDateInput");
const dateInput = document.getElementById("dateInput");
const prevBtn = document.getElementById("prevDay");
const nextBtn = document.getElementById("nextDay");
const todayBtn = document.getElementById("todayBtn");
const list = document.getElementById("scheduleList");

let unsubscribe = null; // current listener unsubscribe function
let selectedDate = null; // YYYY-MM-DD

function todayISO() {
  return new Date().toISOString().slice(0,10);
}

// Initialize date inputs
if (dateInput) dateInput.value = todayISO();
if (itemDateInput) itemDateInput.value = todayISO();
selectedDate = dateInput ? dateInput.value : todayISO();

function minutesFromTime(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

async function addSchedule(activity, time, date) {
  try {
    await addDoc(collection(db, "schedules"), {
      activity,
      time,
      date,
      minutes: minutesFromTime(time),
      done: false,
      createdAt: serverTimestamp()
    });
  } catch (err) {
    console.error('Error adding schedule:', err);
    alert('Failed to add schedule. Check console for details.');
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const activity = activityInput.value.trim();
  const time = timeInput.value;
  const date = itemDateInput.value || selectedDate;

  if (!activity || !time || !date) return;

  await addSchedule(activity, time, date);

  activityInput.value = "";
  timeInput.value = "";
  itemDateInput.value = selectedDate || todayISO();
});

function renderList(snapshot) {
  list.innerHTML = "";
  if (snapshot.empty) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = 'No tasks for the selected date.';
    list.appendChild(empty);
    return;
  }

  snapshot.forEach(docSnap => {
    const data = docSnap.data();
    const li = document.createElement("li");
    li.className = data.done ? "done" : "";
    li.dataset.id = docSnap.id;
    const dateBadge = data.date ? `<span class="date-badge">${escapeHtml(data.date)}</span>` : '';
    li.innerHTML = `
      <div class="item-left"><span class="time">${escapeHtml(data.time || '')}</span><span class="activity">${escapeHtml(data.activity || '')}</span>${dateBadge}</div>
      <div class="item-actions">
        <button class="editBtn" data-id="${docSnap.id}">✏️ Edit</button>
        <button class="doneBtn" data-id="${docSnap.id}">${data.done ? "Undo" : "Done"}</button>
        <button class="deleteBtn" data-id="${docSnap.id}">❌</button>
      </div>
    `;
    list.appendChild(li);
  });
}

// ---------------- Reminders / Alarms ----------------
const timers = new Map(); // docId -> timeoutId
const modal = document.getElementById('reminderModal');
const modalTitle = document.getElementById('modalTitle');
const modalMessage = document.getElementById('modalMessage');
const snoozeBtn = document.getElementById('snoozeBtn');
const dismissBtn = document.getElementById('dismissBtn');

function requestNotificationPermission() {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'default') {
    Notification.requestPermission().then(permission => {
      console.log('Notification permission:', permission);
    });
  }
}

function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = 880;
    g.gain.value = 0.0015;
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.6, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2.2);
    setTimeout(() => { o.stop(); ctx.close(); }, 2300);
  } catch (err) {
    console.warn('AudioContext error:', err);
  }
}

function showModalFor(docId, data) {
  modalTitle.textContent = data.activity || 'Reminder';
  modalMessage.textContent = `Scheduled at ${data.time} on ${data.date}`;
  modal.setAttribute('aria-hidden', 'false');
  modal.dataset.id = docId;
}

function hideModal() {
  modal.setAttribute('aria-hidden', 'true');
  delete modal.dataset.id;
}

async function triggerReminder(docId, data) {
  // Play sound and show in-app modal + system notification
  playBeep();
  showModalFor(docId, data);

  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      const n = new Notification(data.activity || 'Reminder', {
        body: `${data.time} • ${data.date}`,
        tag: `timewise-${docId}`,
        renotify: true
      });
      n.onclick = () => window.focus();
    } catch (err) {
      console.warn('Notification failed:', err);
    }
  }
}

function clearAllTimers() {
  for (const [id, t] of timers.entries()) {
    clearTimeout(t);
  }
  timers.clear();
}

function scheduleRemindersFromSnapshot(snapshot) {
  clearAllTimers();
  const now = Date.now();
  snapshot.forEach(docSnap => {
    const data = docSnap.data();
    const id = docSnap.id;
    // Schedule reminders for all items that are not done and have a valid date/time
    if (data.done) return;
    if (!data.date || !data.time) return;
    const when = new Date(`${data.date}T${data.time}`);
    const delay = when.getTime() - now;
    if (delay <= 0) {
      // if within past minute, trigger immediately; else skip
      if (Math.abs(delay) < 60_000) {
        timers.set(id, setTimeout(() => triggerReminder(id, data), 50));
      }
      return;
    }
    // Cap long timers to avoid reliability issues (e.g., > 7 days)
    const MAX_DELAY = 1000 * 60 * 60 * 24 * 7; // 7 days
    if (delay > MAX_DELAY) return;
    const timeoutId = setTimeout(() => triggerReminder(id, data), delay);
    timers.set(id, timeoutId);
  });
}

// Attach snapshot-based scheduling: replace previous onSnapshot callback to also schedule reminders
function attachListener(dateStr) {
  // detach previous
  if (unsubscribe) unsubscribe();

  let q;
  if (dateStr) {
    q = query(collection(db, "schedules"), where("date", "==", dateStr), orderBy("minutes"));
  } else {
    // No date filter (show all) - order by date then minutes
    q = query(collection(db, "schedules"), orderBy("date"), orderBy("minutes"));
  }

  unsubscribe = onSnapshot(q, snapshot => {
    renderList(snapshot);
    scheduleRemindersFromSnapshot(snapshot);
  }, err => {
    console.error('Firestore listener error:', err);
    alert('Realtime listener failed. Check console for details.');
  });
}

// initial request for Notification permission
requestNotificationPermission();
// Modal button handlers
if (snoozeBtn) {
  snoozeBtn.addEventListener('click', () => {
    const id = modal.dataset.id;
    if (!id) return hideModal();
    // snooze 5 minutes locally
    const FIVE_MIN = 1000 * 60 * 5;
    if (timers.has(id)) {
      clearTimeout(timers.get(id));
      timers.delete(id);
    }
    timers.set(id, setTimeout(async () => {
      // fetch latest data and trigger
      const docSnap = await getDoc(doc(db, 'schedules', id));
      if (docSnap.exists()) triggerReminder(id, docSnap.data());
    }, FIVE_MIN));
    hideModal();
  });
}

if (dismissBtn) {
  dismissBtn.addEventListener('click', () => {
    const id = modal.dataset.id;
    if (id && timers.has(id)) {
      clearTimeout(timers.get(id));
      timers.delete(id);
    }
    hideModal();
  });
}

if (modal) {
  modal.addEventListener('click', (e) => {
    if (e.target === modal) hideModal();
  });
}

// date navigation handlers
if (dateInput) {
  dateInput.addEventListener('change', () => {
    selectedDate = dateInput.value || null;
    attachListener(selectedDate);
  });
}

function changeDateBy(days) {
  const current = new Date(selectedDate || todayISO());
  current.setDate(current.getDate() + days);
  const next = current.toISOString().slice(0,10);
  if (dateInput) dateInput.value = next;
  selectedDate = next;
  attachListener(selectedDate);
}

if (prevBtn) prevBtn.addEventListener('click', () => changeDateBy(-1));
if (nextBtn) nextBtn.addEventListener('click', () => changeDateBy(1));
if (todayBtn) todayBtn.addEventListener('click', () => {
  const t = todayISO();
  if (dateInput) dateInput.value = t;
  selectedDate = t;
  attachListener(selectedDate);
});

// initial attach
attachListener(selectedDate);

// Handle buttons (delete / done toggle)
list.addEventListener("click", async (e) => {
  const target = e.target;

  // Delete
  if (target.classList.contains("deleteBtn")) {
    const id = target.dataset.id;
    try {
      await deleteDoc(doc(db, "schedules", id));
    } catch (err) {
      console.error('Delete failed:', err);
      alert('Failed to delete. See console for details.');
    }
    return;
  }

  // Toggle done
  if (target.classList.contains("doneBtn")) {
    const id = target.dataset.id;
    try {
      const docRef = doc(db, "schedules", id);
      const docSnap = await getDoc(docRef);
      const current = docSnap.exists() ? docSnap.data().done : false;
      await updateDoc(docRef, { done: !current });
    } catch (err) {
      console.error('Toggle done failed:', err);
      alert('Failed to update. See console for details.');
    }
    return;
  }

  // Toggle reminder
  

  // Edit - open inline editor
  if (target.classList.contains('editBtn')) {
    const id = target.dataset.id;
    const li = target.closest('li');
    if (!li) return;

    // preserve original HTML to allow cancel
    li.dataset.orig = li.innerHTML;

    const timeText = li.querySelector('.time') ? li.querySelector('.time').textContent.trim() : '';
    const activityText = li.querySelector('.activity') ? li.querySelector('.activity').textContent.trim() : '';
    const dateText = li.querySelector('.date-badge') ? li.querySelector('.date-badge').textContent.trim() : (selectedDate || todayISO());

    li.innerHTML = `
      <div class="edit-row">
        <input class="editActivity" type="text" value="${escapeHtml(activityText)}" />
        <input class="editTime" type="time" value="${escapeHtml(timeText)}" />
        <input class="editDate" type="date" value="${escapeHtml(dateText)}" />
      </div>
      <div class="item-actions">
        <button class="saveEditBtn" data-id="${id}">Save</button>
        <button class="cancelEditBtn">Cancel</button>
      </div>
    `;
    return;
  }

  // Save edited item
  if (target.classList.contains('saveEditBtn')) {
    const id = target.dataset.id;
    const li = target.closest('li');
    if (!li) return;
    const activity = li.querySelector('.editActivity').value.trim();
    const time = li.querySelector('.editTime').value;
    const date = li.querySelector('.editDate').value || selectedDate;
    if (!activity || !time || !date) {
      alert('Activity, time, and date are required.');
      return;
    }

    try {
      const docRef = doc(db, 'schedules', id);
      await updateDoc(docRef, { activity, time, date, minutes: minutesFromTime(time) });
    } catch (err) {
      console.error('Save edit failed:', err);
      alert('Failed to save changes. See console for details.');
    }
    return;
  }

  // Cancel edit - restore original HTML
  if (target.classList.contains('cancelEditBtn')) {
    const li = target.closest('li');
    if (!li) return;
    if (li.dataset.orig) {
      li.innerHTML = li.dataset.orig;
      delete li.dataset.orig;
      return;
    }
    // fallback: reattach listener to refresh
    attachListener(selectedDate);
    return;
  }

});
