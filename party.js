const STORAGE_KEY = "store-price-list-v1";
const BUDGET_KEY = "store-party-budget-v1";
const EVENTS_KEY = "store-saved-events-v1";

const demoItems = [
  { id: crypto.randomUUID(), name: "Basmati Rice", category: "Groceries", unit: "kg", rate: 95, stock: 40, roq: 15 },
  { id: crypto.randomUUID(), name: "Toor Dal", category: "Groceries", unit: "kg", rate: 145, stock: 10, roq: 12 },
  { id: crypto.randomUUID(), name: "Chicken", category: "Non-Veg", unit: "kg", rate: 240, stock: 8, roq: 5 },
  { id: crypto.randomUUID(), name: "Paneer", category: "Dairy Products", unit: "kg", rate: 360, stock: 4, roq: 6 },
  { id: crypto.randomUUID(), name: "Turmeric Powder", category: "Masala Items", unit: "kg", rate: 220, stock: 3, roq: 2 },
  { id: crypto.randomUUID(), name: "Tomato", category: "Vegetables", unit: "kg", rate: 35, stock: 18, roq: 10 }
];

let items = load(STORAGE_KEY, demoItems);
let budget = load(BUDGET_KEY, []);
let events = load(EVENTS_KEY, []);

const partyForm = document.querySelector("#partyForm");
const partyItemSearch = document.querySelector("#partyItemSearch");
const partyItemOptions = document.querySelector("#partyItemOptions");
const partyRows = document.querySelector("#partyRows");
const categorySummary = document.querySelector("#categorySummary");
const eventsList = document.querySelector("#eventsList");
const eventNameInput = document.querySelector("#eventName");
const guestNameInput = document.querySelector("#guestName");
const eventDateInput = document.querySelector("#eventDate");
const eventTimeInput = document.querySelector("#eventTime");

const today = new Date();
const localDate = [
  today.getFullYear(),
  String(today.getMonth() + 1).padStart(2, "0"),
  String(today.getDate()).padStart(2, "0")
].join("-");
eventDateInput.value = localDate;

function load(key, fallback) {
  const saved = localStorage.getItem(key);
  return saved ? JSON.parse(saved) : fallback;
}

function save() {
  localStorage.setItem(BUDGET_KEY, JSON.stringify(budget));
  localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
}

function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function backupData() {
  downloadJson("store-price-list-backup.json", {
    version: 1,
    exportedAt: new Date().toISOString(),
    items,
    budget,
    events
  });
}

function importData(file) {
  const reader = new FileReader();
  reader.addEventListener("load", () => {
    try {
      const data = JSON.parse(reader.result);
      if (!Array.isArray(data.items)) {
        alert("This backup file does not contain a valid item list.");
        return;
      }
      items = data.items;
      budget = Array.isArray(data.budget) ? data.budget : [];
      events = Array.isArray(data.events) ? data.events : [];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      save();
      render();
      alert("Backup imported successfully.");
    } catch (error) {
      alert("Could not import this backup file.");
    }
  });
  reader.readAsText(file);
}

function money(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR"
  }).format(Number(value) || 0);
}

function formatDate(value) {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
}

function formatTime(value) {
  if (!value) return "";
  const [hour, minute] = value.split(":");
  if (!hour || !minute) return value;
  const date = new Date();
  date.setHours(Number(hour), Number(minute), 0, 0);
  return date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

function eventDateTimeText(dateValue = eventDateInput.value, timeValue = eventTimeInput.value) {
  const dateText = formatDate(dateValue);
  const timeText = formatTime(timeValue);
  if (dateText && timeText) return `${dateText} at ${timeText}`;
  if (dateText) return dateText;
  if (timeText) return timeText;
  return "Date and time not set";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function currentLines() {
  return budget
    .map((line, index) => {
      const item = items.find((stockItem) => stockItem.id === line.itemId);
      if (!item) return null;
      return {
        index,
        itemId: item.id,
        name: item.name,
        category: item.category,
        unit: item.unit,
        rate: Number(item.rate) || 0,
        qty: Number(line.qty) || 0,
        amount: (Number(item.rate) || 0) * (Number(line.qty) || 0)
      };
    })
    .filter(Boolean);
}

function categoryTotals(lines) {
  return lines.reduce((totals, line) => {
    if (!totals[line.category]) {
      totals[line.category] = { category: line.category, items: 0, amount: 0 };
    }
    totals[line.category].items += 1;
    totals[line.category].amount += line.amount;
    return totals;
  }, {});
}

function render() {
  const lines = currentLines();
  const total = lines.reduce((sum, line) => sum + line.amount, 0);
  const totals = Object.values(categoryTotals(lines)).sort((a, b) => b.amount - a.amount);

  renderItemOptions();
  renderRows(lines);
  renderCategorySummary(totals, total);
  renderEvents();

  document.querySelector("#budgetTotal").textContent = money(total);
  document.querySelector("#partyItemCount").textContent = lines.length;
  document.querySelector("#partyCategoryCount").textContent = totals.length;
  document.querySelector("#summaryEventName").textContent = eventNameInput.value.trim() || "Party Estimate";
  document.querySelector("#summaryGuestName").textContent = guestNameInput.value.trim() || "Guest name not set";
  document.querySelector("#summaryEventDateTime").textContent = eventDateTimeText();
}

function renderItemOptions() {
  partyItemOptions.innerHTML = items
    .slice()
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
    .map((item) => `<option value="${escapeHtml(item.name)}">${escapeHtml(item.category)} - ${money(item.rate)} / ${escapeHtml(item.unit)}</option>`)
    .join("");
}

function findItemFromSearch() {
  const query = partyItemSearch.value.trim().toLowerCase();
  if (!query) return null;
  return items.find((item) => item.name.toLowerCase() === query)
    || items.find((item) => `${item.category} ${item.name}`.toLowerCase().includes(query));
}

function renderRows(lines) {
  if (!lines.length) {
    partyRows.innerHTML = `<tr><td colspan="6" class="empty">No party items added yet.</td></tr>`;
    return;
  }

  partyRows.innerHTML = lines.map((line) => `
    <tr>
      <td><strong>${escapeHtml(line.name)}</strong></td>
      <td>${escapeHtml(line.category)}</td>
      <td>${line.qty} ${escapeHtml(line.unit)}</td>
      <td>${money(line.rate)}</td>
      <td><strong>${money(line.amount)}</strong></td>
      <td><button class="icon-btn delete" type="button" onclick="deleteBudgetLine(${line.index})">Delete</button></td>
    </tr>
  `).join("");
}

function renderCategorySummary(totals, grandTotal) {
  if (!totals.length) {
    categorySummary.innerHTML = `<div class="empty">Category costing will appear after adding party items.</div>`;
    return;
  }

  categorySummary.innerHTML = totals.map((total) => {
    const percent = grandTotal > 0 ? Math.round((total.amount / grandTotal) * 100) : 0;
    return `
      <div class="category-card">
        <div>
          <strong>${escapeHtml(total.category)}</strong>
          <small>${total.items} item${total.items === 1 ? "" : "s"} used</small>
        </div>
        <div class="category-amount">
          <strong>${money(total.amount)}</strong>
          <span>${percent}%</span>
        </div>
      </div>
    `;
  }).join("");
}

function renderEvents() {
  if (!events.length) {
    eventsList.innerHTML = `<div class="empty">No saved event estimates yet.</div>`;
    return;
  }

  eventsList.innerHTML = events.map((event) => `
    <div class="budget-row">
      <div>
        <strong>${escapeHtml(event.name)}</strong>
        <small>${escapeHtml(event.guestName || "Guest name not set")} - ${escapeHtml(event.dateTimeText || event.date)} - ${event.lines.length} items - ${event.categories.length} categories</small>
      </div>
      <div class="event-actions">
        <strong>${money(event.total)}</strong>
        <button class="icon-btn delete" type="button" onclick="deleteEvent('${event.id}')">Delete</button>
      </div>
    </div>
  `).join("");
}

partyForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const qty = Number(document.querySelector("#partyQty").value) || 0;
  const selectedItem = findItemFromSearch();
  if (!selectedItem) {
    alert("Please choose a valid stock item from the search suggestions.");
    partyItemSearch.focus();
    return;
  }
  if (qty <= 0) return;

  budget.push({ itemId: selectedItem.id, qty });
  partyItemSearch.value = "";
  document.querySelector("#partyQty").value = "";
  save();
  render();
});

eventNameInput.addEventListener("input", render);
guestNameInput.addEventListener("input", render);
eventDateInput.addEventListener("input", render);
eventTimeInput.addEventListener("input", render);

document.querySelector("#clearBudgetBtn").addEventListener("click", () => {
  budget = [];
  save();
  render();
});

document.querySelector("#backupBtn").addEventListener("click", backupData);

document.querySelector("#importBtn").addEventListener("click", () => {
  document.querySelector("#importFile").click();
});

document.querySelector("#importFile").addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (file) importData(file);
  event.target.value = "";
});

document.querySelector("#saveEventBtn").addEventListener("click", () => {
  const lines = currentLines();
  if (!lines.length) {
    alert("Add party items before saving an event.");
    return;
  }

  const total = lines.reduce((sum, line) => sum + line.amount, 0);
  const categories = Object.values(categoryTotals(lines));
  events.unshift({
    id: crypto.randomUUID(),
    name: eventNameInput.value.trim() || "Party Estimate",
    guestName: guestNameInput.value.trim(),
    date: eventDateInput.value,
    time: eventTimeInput.value,
    dateTimeText: eventDateTimeText(),
    savedOn: new Date().toLocaleDateString("en-IN"),
    total,
    categories,
    lines
  });

  save();
  render();
});

document.querySelector("#printBtn").addEventListener("click", () => {
  window.print();
});

window.deleteBudgetLine = function deleteBudgetLine(index) {
  budget.splice(index, 1);
  save();
  render();
};

window.deleteEvent = function deleteEvent(id) {
  events = events.filter((event) => event.id !== id);
  save();
  render();
};

render();
