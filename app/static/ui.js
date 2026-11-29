const paths = {
  overview:
    '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  box: '<path d="m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10m-5-17 9 5"/>',
  orders: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6m-6 4h6"/>',
  alert:
    '<path d="m10.3 4-8 14a1.8 1.8 0 0 0 1.6 2.7h16.2a1.8 1.8 0 0 0 1.6-2.7l-8-14a2 2 0 0 0-3.4 0zM12 9v4m0 3v.1"/>',
  layers: '<path d="m3 7 9-5 9 5-9 5zM3 12l9 5 9-5M3 17l9 5 9-5"/>',
  wallet:
    '<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 8h18m0 4h-5v4h5"/>',
  code: '<path d="m8 7-5 5 5 5m8-10 5 5-5 5m-3-13-2 16"/>',
  external:
    '<path d="M14 3h7v7m0-7-10 10M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  store:
    '<path d="m3 9 2-6h14l2 6M4 11v10h16V11M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9 21v-6h6v6"/>',
  adjust:
    '<path d="M4 7h16m-16 10h16"/><circle cx="9" cy="7" r="2" fill="currentColor"/><circle cx="15" cy="17" r="2" fill="currentColor"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>',
  edit: '<path d="m15 4 5 5M4 20l5-1L21 7l-4-4L5 15z"/>',
};
export function icon(name, size = 18) {
  return (
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
    (paths[name] || "") +
    "</svg>"
  );
}
export function esc(text) {
  return String(text ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
export const fmt = (n) => new Intl.NumberFormat("en-IN").format(n);
export const money = (n) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number(n) % 1 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(n);
export const orderNo = (id) => "ORD-" + String(id).padStart(4, "0");
export function timestamp(value) {
  return new Date(/(Z|[+-]\d\d:\d\d)$/i.test(value) ? value : value + "Z");
}
export function status(p) {
  if (p.quantity === 0) return "Out of stock";
  return p.quantity <= p.reorder_level ? "Low stock" : "In stock";
}
export function badge(label) {
  const tone = {
    "Out of stock": "red",
    "Low stock": "amber",
    Pending: "amber",
    "In stock": "green",
    Completed: "green",
  }[label];
  return '<span class="badge ' + tone + '"><b></b>' + esc(label) + "</span>";
}
const photos = {
  "MUG-001": "mug",
  "NOTE-001": "notebook",
  "PEN-001": "pen",
  "BAG-001": "tote",
  "BOT-001": "bottle",
  "LAMP-001": "lamp",
  "BOX-001": "box",
  "CLK-001": "clock",
  "POUCH-001": "pouch",
};
export function thumb(p) {
  const photo = Object.hasOwn(photos, p.sku) && photos[p.sku];
  return photo
    ? '<img class="thumb" alt="" src="/static/assets/' + photo + '.webp">'
    : '<span class="thumb generic">' + icon("box", 20) + "</span>";
}
export function productLabel(p) {
  return (
    '<span class="product-label">' +
    thumb(p) +
    "<span><strong>" +
    esc(p.name) +
    "</strong><small>" +
    esc(p.sku) +
    "</small></span></span>"
  );
}
export async function api(path, method = "GET", body) {
  const options = { method, headers: { Accept: "application/json" } };
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }
  const res = await fetch("/api/v1" + path, options);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const detail = Array.isArray(data.detail)
      ? data.detail
          .map((e) => e.loc.slice(1).join(".") + " — " + e.msg)
          .join(" · ")
      : data.detail;
    throw new Error(detail || "Request failed (" + res.status + ").");
  }
  return res.status === 204 ? null : res.json();
}
export async function allPages(path) {
  const result = [];
  for (let offset = 0; ; offset += 200) {
    const rows = await api(path + "?limit=200&offset=" + offset);
    result.push(...rows);
    if (rows.length < 200) return result;
  }
}
