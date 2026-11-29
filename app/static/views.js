import {
  badge,
  esc,
  fmt,
  icon,
  money,
  orderNo,
  productLabel,
  status,
  timestamp,
} from "./ui.js";

export const pages = {
  overview: [
    "Overview",
    "overview",
    "Inventory overview",
    "Stock levels, order activity, and the items that need your attention.",
  ],
  products: [
    "Products",
    "box",
    "Product directory",
    "Manage your catalog, prices, and stock balances.",
  ],
  orders: [
    "Orders",
    "orders",
    "Orders",
    "Reserve stock and process pending orders in arrival order.",
  ],
  alerts: [
    "Reorder watch",
    "alert",
    "Reorder watch",
    "Products at or below their reorder level, lowest stock first.",
  ],
};

function button(action, label, symbol = "plus", style = "primary") {
  return (
    '<button class="btn ' +
    style +
    '" data-action="' +
    action +
    '">' +
    icon(symbol, 16) +
    label +
    "</button>"
  );
}
export function heading(page) {
  const [, , title, subtitle] = pages[page];
  const cta =
    page === "orders"
      ? button("new-order", "New order")
      : page === "alerts"
        ? ""
        : button("new-product", "Add product");
  return (
    '<div class="page-head"><div><h1>' +
    title +
    "</h1><p>" +
    subtitle +
    "</p></div>" +
    cta +
    "</div>"
  );
}
function metric(label, val, detail, symbol, page, featured = false) {
  return (
    '<a class="metric ' +
    (featured ? "featured" : "") +
    '" href="#' +
    page +
    '"><span class="metric-title">' +
    icon(symbol, 17) +
    label +
    "</span><strong>" +
    val +
    "</strong><small>" +
    detail +
    "</small></a>"
  );
}
function dailyUnits(orders, days) {
  const now = new Date();
  const dayKey = (d) =>
    d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate();
  const bins = new Map();
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    bins.set(dayKey(date), { date, units: 0 });
  }
  for (const order of orders) {
    const bin = bins.get(dayKey(timestamp(order.created_at)));
    if (bin)
      bin.units += order.items.reduce((sum, item) => sum + item.quantity, 0);
  }
  return [...bins.values()];
}
function activity(orders, days) {
  const rows = dailyUnits(orders, days);
  const total = rows.reduce((sum, r) => sum + r.units, 0);
  const high = Math.max(4, ...rows.map((r) => r.units));
  const step = Math.max(
    1,
    Math.ceil(high / 4 / (high > 50 ? 5 : 1)) * (high > 50 ? 5 : 1),
  );
  const h = 126,
    w = 560,
    left = 30,
    right = w - 18,
    top = 12,
    bottom = h - 7;
  const points = rows.map((r, i) => ({
    x: left + (i * (right - left)) / (rows.length - 1),
    y: bottom - ((bottom - top) * r.units) / (step * 4),
  }));
  const line = points
    .map((p, i) => (i ? "L" : "M") + p.x.toFixed(1) + " " + p.y.toFixed(1))
    .join(" ");
  const grid = Array.from({ length: 5 }, (_, i) => {
    const y = bottom - (i * (bottom - top)) / 4;
    return (
      '<path d="M' +
      left +
      " " +
      y +
      "H" +
      right +
      '" stroke="#dbe4db" stroke-dasharray="3 4"/><text x="0" y="' +
      (y + 3) +
      '">' +
      i * step +
      "</text>"
    );
  }).join("");
  const label = (r) =>
    r.date.toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  const dots = points
    .map(
      (p, i) =>
        '<g class="point" tabindex="0" role="img" aria-label="' +
        label(rows[i]) +
        ", " +
        rows[i].units +
        ' units" data-point="' +
        i +
        '"><circle cx="' +
        p.x +
        '" cy="' +
        p.y +
        '" r="10" fill="transparent"/><circle cx="' +
        p.x +
        '" cy="' +
        p.y +
        '" r="3.6" fill="white" stroke="#387752" stroke-width="2.3"/></g>',
    )
    .join("");
  const labels = rows
    .map(
      (r, i) =>
        "<span>" +
        (days === 7
          ? r.date.toLocaleDateString("en-GB", { weekday: "short" })
          : i % 2 === 0 || i === 13
            ? r.date.getDate()
            : "") +
        "</span>",
    )
    .join("");
  return (
    '<section class="panel activity"><div class="panel-head"><div><h2>Order activity</h2><p>Units reserved by day</p></div><div class="segments" aria-label="Chart range">' +
    [7, 14]
      .map(
        (n) =>
          '<button data-days="' +
          n +
          '" aria-pressed="' +
          (days === n) +
          '">' +
          n +
          "D</button>",
      )
      .join("") +
    '</div></div><div class="chart-summary"><strong>' +
    fmt(total) +
    '</strong><span>units ordered</span></div><div class="chart"><div class="chart-readout" role="status"></div><svg viewBox="0 0 ' +
    w +
    " " +
    h +
    '" preserveAspectRatio="none" aria-label="Daily units ordered"><defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#86bc8e" stop-opacity=".43"/><stop offset="1" stop-color="#c3dfbc" stop-opacity=".12"/></linearGradient></defs>' +
    grid +
    '<path d="' +
    line +
    " L" +
    right +
    " " +
    bottom +
    " L" +
    left +
    " " +
    bottom +
    'Z" fill="url(#area)"/><path d="' +
    line +
    '" fill="none" stroke="#387752" stroke-width="2.8" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>' +
    dots +
    '</svg><div class="chart-axis">' +
    labels +
    "</div></div></section>"
  );
}
function watch(state) {
  const items = state.alerts.slice(0, 3);
  return (
    '<section class="panel watch"><div class="panel-head"><div><h2>Reorder watch <span class="count">' +
    fmt(state.alerts.length) +
    '</span></h2><p>Lowest stock first</p></div><span class="watch-icon">' +
    icon("alert", 19) +
    '</span></div><div class="watch-list">' +
    (items
      .map(
        (p) =>
          '<button class="watch-row" data-action="stock" data-id="' +
          p.product_id +
          '">' +
          productLabel(p) +
          '<span class="units-left ' +
          (p.quantity === 0 ? "red" : "amber") +
          '">' +
          p.quantity +
          " left</span></button>",
      )
      .join("") ||
      '<p class="empty">All products are above their reorder levels.</p>') +
    '</div><a class="panel-link" href="#alerts">View reorder list ' +
    icon("arrow", 15) +
    "</a></section>"
  );
}
function table(rows, cols, empty) {
  return (
    '<div class="table-scroll"><table><thead><tr>' +
    cols.map((c) => '<th scope="col">' + c + "</th>").join("") +
    "</tr></thead><tbody>" +
    (rows.length
      ? rows.join("")
      : '<tr><td colspan="' +
        cols.length +
        '" class="empty">' +
        empty +
        "</td></tr>") +
    "</tbody></table></div>"
  );
}
function productTable(products, empty) {
  return table(
    products.map(
      (p) =>
        '<tr><td><button class="row-link" data-action="details" data-id="' +
        p.id +
        '">' +
        productLabel(p) +
        "</button></td><td>" +
        money(p.price) +
        '</td><td class="num">' +
        fmt(p.quantity) +
        "</td><td>" +
        badge(status(p)) +
        '</td><td><button class="icon-btn" title="Adjust stock" aria-label="Adjust stock for ' +
        esc(p.name) +
        '" data-action="stock" data-id="' +
        p.id +
        '">' +
        icon("adjust", 17) +
        "</button></td></tr>",
    ),
    [
      "Product",
      "Unit price",
      "On hand",
      "Status",
      '<span class="sr">Actions</span>',
    ],
    empty,
  );
}
export function overview(state, days) {
  const s = state.summary;
  return (
    '<div class="metrics">' +
    metric(
      "Inventory value",
      money(s.inventory_value),
      "Value of stock on hand",
      "wallet",
      "products",
      true,
    ) +
    metric(
      "Total products",
      fmt(s.product_count),
      "Unique catalog items",
      "box",
      "products",
    ) +
    metric(
      "Units on hand",
      fmt(s.total_units),
      "Available across catalog",
      "layers",
      "products",
    ) +
    metric(
      "Pending orders",
      fmt(s.pending_orders_count),
      "Awaiting processing",
      "orders",
      "orders",
    ) +
    '</div><div class="insights">' +
    activity(state.orders, days) +
    watch(state) +
    '</div><section class="panel"><div class="panel-head"><div><h2>Product directory</h2><p>First ' +
    Math.min(5, state.products.length) +
    " of " +
    fmt(s.product_count) +
    ' products</p></div><a class="text-link" href="#products">View all products ' +
    icon("arrow", 15) +
    "</a></div>" +
    productTable(
      state.products.slice(0, 5),
      "Your catalog is empty. Add your first product above.",
    ) +
    "</section>"
  );
}
function tabs(choices, active) {
  return (
    '<div class="tabs" aria-label="Filter results">' +
    choices
      .map(
        (c) =>
          '<button data-filter="' +
          c +
          '" aria-pressed="' +
          (active === c) +
          '">' +
          c +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}
export function productsPage(state, filter, search) {
  return (
    '<section class="panel"><div class="toolbar">' +
    tabs(["All", "In stock", "Low stock", "Out of stock"], filter) +
    '<label class="search">' +
    icon("search", 16) +
    '<input id="search" aria-label="Search products by name or SKU" type="search" placeholder="Search name or SKU" value="' +
    esc(search) +
    '"></label></div><div id="product-table">' +
    filteredProducts(state, filter, search) +
    "</div></section>"
  );
}
export function filteredProducts(state, filter, search) {
  const q = search.trim().toLowerCase();
  const products = state.products.filter(
    (p) =>
      (filter === "All" || status(p) === filter) &&
      (p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)),
  );
  return (
    productTable(
      products,
      state.products.length
        ? "No products match your filters."
        : "Your catalog is empty. Add your first product above.",
    ) +
    '<div class="table-foot">' +
    fmt(products.length) +
    " of " +
    fmt(state.products.length) +
    " products</div>"
  );
}
export function alertsPage(state) {
  return (
    '<section class="panel"><div class="panel-head"><h2>Reorder list <span class="count">' +
    state.alerts.length +
    "</span></h2></div>" +
    table(
      state.alerts.map(
        (p) =>
          "<tr><td>" +
          productLabel(p) +
          "</td><td>" +
          fmt(p.quantity) +
          "</td><td>" +
          fmt(p.reorder_level) +
          "</td><td>" +
          badge(status(p)) +
          '</td><td><button class="small-btn" data-action="stock" data-id="' +
          p.product_id +
          '">' +
          icon("plus", 14) +
          " Restock</button></td></tr>",
      ),
      ["Product", "On hand", "Reorder level", "Status", "Action"],
      "All products are above their reorder levels.",
    ) +
    "</section>"
  );
}
export function ordersPage(state, filter) {
  const orders = [...state.orders]
    .reverse()
    .filter((o) => filter === "All" || o.status === filter.toUpperCase());
  const queue = state.summary.pending_orders_count;
  return (
    '<section class="panel"><div class="toolbar">' +
    tabs(["All", "Pending", "Completed"], filter) +
    '<button class="btn secondary" data-action="process" ' +
    (!queue ? "disabled" : "") +
    ">" +
    icon("check", 16) +
    "Process next order</button></div>" +
    table(
      orders.map(
        (o) =>
          '<tr><td><button class="order-link" data-action="order-details" data-id="' +
          o.id +
          '">' +
          orderNo(o.id) +
          "</button></td><td>" +
          timestamp(o.created_at).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric",
          }) +
          "</td><td>" +
          fmt(o.items.reduce((sum, i) => sum + i.quantity, 0)) +
          "</td><td>" +
          money(o.total_amount) +
          "</td><td>" +
          badge(o.status === "PENDING" ? "Pending" : "Completed") +
          "</td></tr>",
      ),
      ["Order", "Created", "Units", "Total", "Status"],
      "No orders in this view.",
    ) +
    "</section>"
  );
}
