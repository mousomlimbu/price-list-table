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
let editingId = null;

const itemForm = document.querySelector("#itemForm");
const itemsTable = document.querySelector("#itemsTable");
const categoryFilter = document.querySelector("#categoryFilter");
const searchInput = document.querySelector("#searchInput");
const roqList = document.querySelector("#roqList");

function load(key, fallback) {
  const saved = localStorage.getItem(key);
  return saved ? JSON.parse(saved) : fallback;
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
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
    budget: load(BUDGET_KEY, []),
    events: load(EVENTS_KEY, [])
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
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data.items));
      localStorage.setItem(BUDGET_KEY, JSON.stringify(Array.isArray(data.budget) ? data.budget : []));
      localStorage.setItem(EVENTS_KEY, JSON.stringify(Array.isArray(data.events) ? data.events : []));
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

function numberValue(selector) {
  return Number(document.querySelector(selector).value) || 0;
}

function render() {
  renderItems();
  renderRoq();
  document.querySelector("#totalItems").textContent = items.length;
  document.querySelector("#lowStockCount").textContent = items.filter((item) => item.stock <= item.roq).length;
}

function renderItems() {
  const selectedCategory = categoryFilter.value;
  const query = searchInput.value.trim().toLowerCase();
  const visibleItems = items.filter((item) => {
    const categoryMatch = selectedCategory === "All" || item.category === selectedCategory;
    const searchMatch = item.name.toLowerCase().includes(query);
    return categoryMatch && searchMatch;
  });

  if (!visibleItems.length) {
    itemsTable.innerHTML = `<tr><td colspan="8" class="empty">No items found. Add your first stock item above.</td></tr>`;
    return;
  }

  itemsTable.innerHTML = visibleItems.map((item) => {
    const isLow = item.stock <= item.roq;
    return `
      <tr>
        <td><strong>${escapeHtml(item.name)}</strong></td>
        <td>${escapeHtml(item.category)}</td>
        <td>${escapeHtml(item.unit)}</td>
        <td>${money(item.rate)}</td>
        <td>${item.stock}</td>
        <td>${item.roq}</td>
        <td><span class="badge ${isLow ? "low" : "ok"}">${isLow ? "Reorder" : "OK"}</span></td>
        <td>
          <div class="row-actions">
            <button class="icon-btn" type="button" onclick="editItem('${item.id}')">Edit</button>
            <button class="icon-btn delete" type="button" onclick="deleteItem('${item.id}')">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

function renderRoq() {
  const lowItems = items.filter((item) => item.stock <= item.roq);
  if (!lowItems.length) {
    roqList.innerHTML = `<div class="empty">All stock is above reorder quantity.</div>`;
    return;
  }

  roqList.innerHTML = lowItems.map((item) => `
    <div class="roq-row">
      <div>
        <strong>${escapeHtml(item.name)}</strong>
        <small>Stock ${item.stock} ${escapeHtml(item.unit)} / ROQ ${item.roq}</small>
      </div>
      <span class="badge low">Buy</span>
    </div>
  `).join("");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

itemForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const item = {
    id: editingId || crypto.randomUUID(),
    name: document.querySelector("#itemName").value.trim(),
    category: document.querySelector("#itemCategory").value,
    unit: document.querySelector("#itemUnit").value.trim(),
    rate: numberValue("#itemRate"),
    stock: numberValue("#itemStock"),
    roq: numberValue("#itemRoq")
  };

  if (editingId) {
    items = items.map((existing) => existing.id === editingId ? item : existing);
  } else {
    items.push(item);
  }

  editingId = null;
  document.querySelector("#saveItemBtn").textContent = "Add Item";
  itemForm.reset();
  save();
  render();
});

categoryFilter.addEventListener("change", renderItems);
searchInput.addEventListener("input", renderItems);

document.querySelector("#resetDemoBtn").addEventListener("click", () => {
  if (!confirm("Reset all stock items to demo data?")) return;
  items = demoItems.map((item) => ({ ...item, id: crypto.randomUUID() }));
  editingId = null;
  itemForm.reset();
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

document.querySelector("#exportBtn").addEventListener("click", () => {
  const header = ["Item", "Category", "Unit", "Rate", "Stock", "ROQ", "Status"];
  const rows = items.map((item) => [
    item.name,
    item.category,
    item.unit,
    item.rate,
    item.stock,
    item.roq,
    item.stock <= item.roq ? "Reorder" : "OK"
  ]);
  const csv = [header, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "store-price-list.csv";
  link.click();
  URL.revokeObjectURL(url);
});

window.editItem = function editItem(id) {
  const item = items.find((stockItem) => stockItem.id === id);
  if (!item) return;

  editingId = id;
  document.querySelector("#itemName").value = item.name;
  document.querySelector("#itemCategory").value = item.category;
  document.querySelector("#itemUnit").value = item.unit;
  document.querySelector("#itemRate").value = item.rate;
  document.querySelector("#itemStock").value = item.stock;
  document.querySelector("#itemRoq").value = item.roq;
  document.querySelector("#saveItemBtn").textContent = "Update Item";
  document.querySelector("#itemName").focus();
};

window.deleteItem = function deleteItem(id) {
  const item = items.find((stockItem) => stockItem.id === id);
  if (!item || !confirm(`Delete ${item.name}?`)) return;

  items = items.filter((stockItem) => stockItem.id !== id);
  save();
  render();
};

render();
