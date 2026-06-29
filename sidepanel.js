let bookmarks = [];
let currentMode = "date-domain";
let currentQuery = "";
let currentRange = "all";

const app = document.getElementById("app");
const summary = document.getElementById("summary");
const dateDomainBtn = document.getElementById("dateDomainBtn");
const domainDateBtn = document.getElementById("domainDateBtn");
const searchInput = document.getElementById("searchInput");
const rangeSelect = document.getElementById("rangeSelect");
const reloadBtn = document.getElementById("reloadBtn");

document.addEventListener("DOMContentLoaded", async () => {
  bindEvents();
  await refreshBookmarks();
});

function bindEvents() {
  dateDomainBtn.addEventListener("click", () => {
    currentMode = "date-domain";
    dateDomainBtn.classList.add("active");
    domainDateBtn.classList.remove("active");
    render();
  });

  domainDateBtn.addEventListener("click", () => {
    currentMode = "domain-date";
    domainDateBtn.classList.add("active");
    dateDomainBtn.classList.remove("active");
    render();
  });

  searchInput.addEventListener("input", (event) => {
    currentQuery = event.target.value.trim().toLowerCase();
    render();
  });

  rangeSelect.addEventListener("change", (event) => {
    currentRange = event.target.value;
    render();
  });

  reloadBtn.addEventListener("click", async () => {
    await refreshBookmarks();
  });
}

async function refreshBookmarks() {
  app.innerHTML = '<div class="loading">読み込み中...</div>';
  bookmarks = await loadBookmarks();
  render();
}

async function loadBookmarks() {
  const tree = await chrome.bookmarks.getTree();
  const items = [];

  function walk(nodes, path = []) {
    for (const node of nodes) {
      const nextPath = node.title ? [...path, node.title] : path;

      if (node.url) {
        const parsed = parseBookmark(node, path);
        if (parsed) items.push(parsed);
      }

      if (node.children) {
        walk(node.children, nextPath);
      }
    }
  }

  walk(tree);
  return items.sort((a, b) => b.dateAdded - a.dateAdded);
}

function parseBookmark(node, path) {
  try {
    const url = new URL(node.url);
    const dateAdded = node.dateAdded || 0;

    return {
      id: node.id,
      title: node.title || node.url,
      url: node.url,
      domain: normalizeDomain(url.hostname),
      date: formatDate(dateAdded),
      dateAdded,
      path: path.filter(Boolean).join(" / ")
    };
  } catch {
    return null;
  }
}

function normalizeDomain(hostname) {
  return hostname.replace(/^www\./, "") || "unknown";
}

function formatDate(timestamp) {
  if (!timestamp) return "unknown";
  const date = new Date(timestamp);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function render() {
  app.innerHTML = "";

  const filtered = applyFilters(bookmarks);
  summary.textContent = `${filtered.length.toLocaleString()} / ${bookmarks.length.toLocaleString()} 件`;

  if (filtered.length === 0) {
    app.appendChild(document.getElementById("emptyTemplate").content.cloneNode(true));
    return;
  }

  if (currentMode === "date-domain") {
    renderGrouped(app, filtered, "date", "domain");
  } else {
    renderGrouped(app, filtered, "domain", "date");
  }
}

function applyFilters(items) {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  return items.filter((bookmark) => {
    if (currentRange !== "all") {
      const age = now - bookmark.dateAdded;
      if (currentRange === "today") {
        const today = formatDate(now);
        if (bookmark.date !== today) return false;
      } else {
        const days = Number(currentRange);
        if (age > days * day) return false;
      }
    }

    if (!currentQuery) return true;

    return [bookmark.title, bookmark.url, bookmark.domain, bookmark.path]
      .join(" ")
      .toLowerCase()
      .includes(currentQuery);
  });
}

function renderGrouped(container, items, primaryKey, secondaryKey) {
  const grouped = groupByTwoKeys(items, primaryKey, secondaryKey);

  for (const [primary, secondaryMap] of Object.entries(grouped)) {
    const section = document.createElement("section");
    section.className = "primary-section";

    const h2 = document.createElement("h2");
    h2.textContent = primary;
    section.appendChild(h2);

    for (const [secondary, groupItems] of Object.entries(secondaryMap)) {
      const details = document.createElement("details");
      details.className = "secondary-group";
      details.open = true;

      const summaryEl = document.createElement("summary");
      summaryEl.textContent = `${secondary} (${groupItems.length})`;
      details.appendChild(summaryEl);

      for (const bookmark of groupItems) {
        details.appendChild(createBookmarkItem(bookmark));
      }

      section.appendChild(details);
    }

    container.appendChild(section);
  }
}

function groupByTwoKeys(items, primaryKey, secondaryKey) {
  const result = {};

  for (const item of items) {
    const primary = item[primaryKey] || "unknown";
    const secondary = item[secondaryKey] || "unknown";

    result[primary] ??= {};
    result[primary][secondary] ??= [];
    result[primary][secondary].push(item);
  }

  return result;
}

function createBookmarkItem(bookmark) {
  const item = document.createElement("article");
  item.className = "bookmark-item";

  const top = document.createElement("div");
  top.className = "bookmark-top";

  const favicon = document.createElement("img");
  favicon.className = "favicon";
  favicon.alt = "";
  favicon.src = `chrome-extension://${chrome.runtime.id}/_favicon/?pageUrl=${encodeURIComponent(bookmark.url)}&size=16`;

  const link = document.createElement("a");
  link.href = bookmark.url;
  link.textContent = bookmark.title;
  link.title = bookmark.url;

  link.addEventListener("click", (event) => {
    event.preventDefault();
    chrome.tabs.create({ url: bookmark.url });
  });

  top.appendChild(favicon);
  top.appendChild(link);

  const meta = document.createElement("div");
  meta.className = "bookmark-meta";
  meta.textContent = `${bookmark.domain} · ${bookmark.date}`;

  const path = document.createElement("div");
  path.className = "bookmark-path";
  path.textContent = bookmark.path || "元フォルダなし";

  item.appendChild(top);
  item.appendChild(meta);
  item.appendChild(path);

  return item;
}
