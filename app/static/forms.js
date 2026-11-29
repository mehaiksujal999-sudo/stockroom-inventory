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

function field(label, input, wide = false) {
  return (
    '<label class="field ' +
    (wide ? "wide" : "") +
    '"><span>' +
    label +
    "</span>" +
    input +
    "</label>"
  );
}
function actions(submit, style = "primary") {
  return (
    '<div class="form-error" role="alert" hidden></div><div class="dialog-actions"><button type="button" class="btn secondary" data-action="close">Cancel</button><button type="submit" class="btn ' +
    style +
    '">' +
    submit +
    "</button></div>"
  );
}
function num(name, value, min, max, step = "1") {
  return (
    '<input type="number" required step="' +
    step +
    '" min="' +
    min +
    '" ' +
    (max == null ? "" : 'max="' + max + '" ') +
    'name="' +
    name +
    '" value="' +
    esc(value) +
    '">'
  );
}
export function dialogHead(title, sub = "") {
  return (
    '<div class="dialog-head"><h2 id="dialog-title">' +
    title +
    '</h2><button aria-label="Close dialog" class="icon-btn" data-action="close">' +
    icon("close") +
    "</button></div>" +
    (sub ? '<p class="dialog-sub">' + sub + "</p>" : "")
  );
}
export function productForm(p) {
  return (
    dialogHead(p ? "Edit product" : "Add product") +
    '<form data-form="product" data-id="' +
    (p?.id || "") +
    '"><div class="fields">' +
    field(
      "Product name",
      '<input name="name" maxlength="120" required value="' +
        esc(p?.name) +
        '" autofocus>',
      true,
    ) +
    field(
      "SKU",
      '<input name="sku" ' +
        (p
          ? "readonly"
          : 'required minlength="2" maxlength="40" pattern="[A-Za-z0-9._\\-]+"') +
        ' value="' +
        esc(p?.sku) +
        '" placeholder="e.g. MUG-002">',
    ) +
    field(
      "Unit price (₹)",
      num("price", p?.price ?? "", 0.01, 99999999.99, 0.01),
    ) +
    (!p ? field("Opening stock", num("quantity", 0, 0, null)) : "") +
    field(
      "Reorder level",
      num("reorder_level", p?.reorder_level ?? 5, 0, null),
    ) +
    field(
      "Description (optional)",
      '<textarea name="description" maxlength="1000" rows="3">' +
        esc(p?.description) +
        "</textarea>",
      true,
    ) +
    "</div>" +
    actions(p ? "Save changes" : "Add product") +
    "</form>"
  );
}
export function details(p) {
  return (
    dialogHead("Product details") +
    '<div class="detail-title">' +
    productLabel(p) +
    badge(status(p)) +
    '</div><div class="detail-grid">' +
    [
      ["Unit price", money(p.price)],
      ["On hand", fmt(p.quantity)],
      ["Reorder level", fmt(p.reorder_level)],
    ]
      .map(
        ([k, v]) =>
          "<div><small>" + k + "</small><strong>" + v + "</strong></div>",
      )
      .join("") +
    "</div>" +
    (p.description
      ? '<p class="description">' + esc(p.description) + "</p>"
      : "") +
    '<div class="dialog-actions"><button class="icon-btn danger push-left" data-action="delete" data-id="' +
    p.id +
    '" aria-label="Delete product" title="Delete product">' +
    icon("trash") +
    '</button><button class="btn secondary" data-action="edit" data-id="' +
    p.id +
    '">' +
    icon("edit", 15) +
    'Edit product</button><button class="btn primary" data-action="stock" data-id="' +
    p.id +
    '">' +
    icon("adjust", 15) +
    "Adjust stock</button></div>"
  );
}
export function stockForm(p) {
  return (
    dialogHead("Adjust stock") +
    '<div class="detail-title">' +
    productLabel(p) +
    "<span>" +
    fmt(p.quantity) +
    ' on hand</span></div><form data-form="stock" data-id="' +
    p.id +
    '"><div class="fields">' +
    field(
      "Adjustment",
      '<select name="direction"><option value="1">Receive stock (+)</option><option value="-1">Remove stock (−)</option></select>',
    ) +
    field("Units", num("units", 1, 1, null)) +
    '</div><p class="stock-preview" aria-live="polite"></p>' +
    actions("Save adjustment") +
    "</form>"
  );
}
export function deleteForm(p) {
  return (
    dialogHead(
      "Delete product?",
      "Remove <strong>" +
        esc(p.name) +
        "</strong> from the catalog. Products with order history are protected.",
    ) +
    '<form data-form="delete" data-id="' +
    p.id +
    '">' +
    actions("Delete product", "destructive") +
    "</form>"
  );
}
export function orderLine(products) {
  const options = products
    .filter((p) => p.quantity > 0)
    .map(
      (p) =>
        '<option value="' +
        p.id +
        '">' +
        esc(p.name) +
        " · " +
        esc(p.sku) +
        " (" +
        p.quantity +
        " left)</option>",
    )
    .join("");
  return (
    '<div class="order-line">' +
    field(
      "Product",
      '<select name="product_id" required><option value="">Select product</option>' +
        options +
        "</select>",
    ) +
    field("Units", num("units", 1, 1, 100000)) +
    '<button type="button" class="icon-btn remove-line" aria-label="Remove item" data-action="remove-line">' +
    icon("trash", 16) +
    "</button></div>"
  );
}
export function orderForm(products) {
  if (!products.some((p) => p.quantity > 0))
    return (
      dialogHead(
        "New order",
        "Receive stock or add a product with available units before creating an order.",
      ) +
      '<div class="dialog-actions"><button data-action="close" class="btn secondary">Close</button></div>'
    );
  return (
    dialogHead(
      "New order",
      "Stock is reserved as soon as the order is created.",
    ) +
    '<form data-form="order"><div id="lines">' +
    orderLine(products) +
    '</div><button type="button" class="text-link add-line" data-action="add-line">' +
    icon("plus", 15) +
    'Add another item</button><div class="order-total">Order total <strong id="total">₹0</strong></div>' +
    actions("Create order") +
    "</form>"
  );
}
export function orderDetails(o) {
  return (
    dialogHead(orderNo(o.id)) +
    '<div class="detail-title"><span>' +
    timestamp(o.created_at).toLocaleString("en-GB") +
    "</span>" +
    badge(o.status === "PENDING" ? "Pending" : "Completed") +
    '</div><div class="line-items">' +
    o.items
      .map(
        (i) =>
          "<div><span><strong>" +
          esc(i.product_name) +
          "</strong><small>" +
          esc(i.sku) +
          " · " +
          fmt(i.quantity) +
          " × " +
          money(i.unit_price) +
          "</small></span><strong>" +
          money(i.quantity * Number(i.unit_price)) +
          "</strong></div>",
      )
      .join("") +
    '</div><div class="order-total">Order total<strong>' +
    money(o.total_amount) +
    '</strong></div><div class="dialog-actions"><button class="btn secondary" data-action="close">Close</button></div>'
  );
}
