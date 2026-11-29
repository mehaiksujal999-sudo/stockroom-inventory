import { api, allPages, esc, fmt, icon, money, orderNo } from "./ui.js";
import {
  pages,
  heading,
  overview,
  productsPage,
  filteredProducts,
  ordersPage,
  alertsPage,
} from "./views.js";
import {
  productForm,
  details,
  stockForm,
  deleteForm,
  orderForm,
  orderLine,
  orderDetails,
  dialogHead,
} from "./forms.js";

const $ = (selector, root = document) => root.querySelector(selector);
const main = $("#main"),
  dialog = $("#dialog");
let state = null,
  filter = "All",
  search = "",
  days = 7,
  saving = false,
  refreshId = 0,
  toastTimer;
let stale = false;
const currentPage = () =>
  Object.hasOwn(pages, location.hash.slice(1))
    ? location.hash.slice(1)
    : "overview";
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.outerHTML = icon(el.dataset.icon)));
$("#nav").innerHTML = Object.entries(pages)
  .map(
    ([key, [label, symbol]]) =>
      '<a href="#' +
      key +
      '" data-page="' +
      key +
      '">' +
      icon(symbol) +
      label +
      '<span class="nav-count" data-count="' +
      key +
      '"></span></a>',
  )
  .join("");
function showDate() {
  const now = new Date();
  $("#today").textContent = now.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  $("#today").dateTime = now.toLocaleDateString("en-CA");
}
function notify(message) {
  const node = $("#toast");
  node.textContent = message;
  node.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove("visible"), 3600);
}
function render() {
  const key = currentPage();
  document.title = pages[key][0] + " · Stockroom";
  $("#crumb").textContent = pages[key][0];
  for (const link of $("#nav").children) {
    if (link.dataset.page === key) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (!state) return;
  $('[data-count="orders"]').textContent =
    state.summary.pending_orders_count || "";
  $('[data-count="alerts"]').textContent = state.alerts.length || "";
  const content =
    key === "overview"
      ? overview(state, days)
      : key === "products"
        ? productsPage(state, filter, search)
        : key === "orders"
          ? ordersPage(state, filter)
          : alertsPage(state);
  main.innerHTML =
    (stale
      ? '<div class="error-banner">Could not refresh inventory. Showing the last loaded data. <button class="text-link" data-action="retry">Retry</button></div>'
      : "") +
    heading(key) +
    content;
}
async function refresh() {
  const id = ++refreshId;
  try {
    const [products, orders, alerts, summary] = await Promise.all([
      allPages("/products"),
      allPages("/orders"),
      api("/inventory/low-stock"),
      api("/dashboard/summary"),
    ]);
    if (id !== refreshId) return;
    state = { products, orders, alerts, summary };
    stale = false;
    $("#connection").innerHTML = "<b></b>Connected";
    $("#connection").classList.add("online");
    render();
  } catch (error) {
    if (id !== refreshId) return;
    stale = true;
    $("#connection").innerHTML = "<b></b>Offline";
    $("#connection").classList.remove("online");
    if (state) render();
    else
      main.innerHTML =
        '<div class="panel error-banner"><h2>Could not load inventory</h2><p>' +
        esc(error.message) +
        '</p><button class="btn secondary" data-action="retry">Try again</button></div>';
  }
}
function setNav(open) {
  document.body.classList.toggle("nav-open", open);
  $("#scrim").hidden = !open;
  $("#menu").setAttribute("aria-expanded", String(open));
  if (open) $("#nav [aria-current]").focus();
}
$("#menu").onclick = () =>
  setNav(!document.body.classList.contains("nav-open"));
$("#scrim").onclick = () => {
  setNav(false);
  $("#menu").focus();
};
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("nav-open")) {
    $("#scrim").click();
  }
});
$("#sidebar").addEventListener("click", (e) => {
  if (e.target.closest("a")) setNav(false);
});
window.addEventListener("hashchange", () => {
  filter = "All";
  search = "";
  setNav(false);
  if (dialog.open) dialog.close();
  render();
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
});
function openDialog(html) {
  $("#dialog-body").innerHTML = html;
  if (!dialog.open) dialog.showModal();
  const focus = $("[autofocus],form select,form input", dialog);
  if (focus) focus.focus();
  updateForm();
}
function updateForm() {
  const form = $("form", dialog);
  if (!form) return;
  if (form.dataset.form === "stock") {
    const product = state.products.find(
      (p) => p.id === Number(form.dataset.id),
    );
    const units = Number(form.elements.units.value),
      delta = Number(form.elements.direction.value) * units;
    form.elements.units.setCustomValidity(
      product.quantity + delta < 0
        ? "Cannot remove more than the available stock."
        : "",
    );
    $(".stock-preview", form).textContent =
      "On hand after adjustment: " + fmt(product.quantity + delta) + " units";
  }
  if (form.dataset.form === "order") {
    const lines = [...form.querySelectorAll(".order-line")],
      requested = new Map();
    for (const line of lines) {
      const id = Number($("select", line).value);
      requested.set(
        id,
        (requested.get(id) || 0) + Number($("input", line).value),
      );
      $(".remove-line", line).disabled = lines.length === 1;
    }
    let total = 0;
    for (const line of lines) {
      const product = state.products.find(
          (p) => p.id === Number($("select", line).value),
        ),
        units = $("input", line);
      units.setCustomValidity(
        product && requested.get(product.id) > product.quantity
          ? "Combined units exceed available stock."
          : "",
      );
      if (product)
        total += Math.round(Number(product.price) * 100) * Number(units.value);
    }
    $("#total").textContent = money(total / 100);
    $(".add-line", form).disabled = lines.length >= 100;
  }
}
dialog.addEventListener("input", updateForm);
dialog.addEventListener("cancel", (e) => {
  if (saving) e.preventDefault();
});
document.addEventListener("input", (e) => {
  if (e.target.id === "search") {
    search = e.target.value;
    $("#product-table").innerHTML = filteredProducts(state, filter, search);
  }
});
function chartTip(event) {
  const point = event.target.closest?.(".point"),
    tip = $(".chart-readout");
  if (!tip || !point) return;
  tip.textContent = point.getAttribute("aria-label");
  tip.classList.toggle(
    "show",
    event.type === "pointerover" || event.type === "focusin",
  );
}
for (const type of ["pointerover", "pointerout", "focusin", "focusout"])
  main.addEventListener(type, chartTip);
document.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn || btn.disabled || saving) return;
  if (btn.dataset.days) {
    days = Number(btn.dataset.days);
    render();
    $('[data-days="' + days + '"]').focus({ preventScroll: true });
    return;
  }
  if (btn.dataset.filter) {
    filter = btn.dataset.filter;
    render();
    $('[data-filter="' + filter + '"]').focus({ preventScroll: true });
    return;
  }
  const { action, id } = btn.dataset;
  if (!action) return;
  const product = state?.products.find((p) => p.id === Number(id));
  switch (action) {
    case "retry":
      refresh();
      break;
    case "close":
      dialog.close();
      break;
    case "new-product":
      openDialog(productForm());
      break;
    case "details":
      openDialog(details(product));
      break;
    case "edit":
      openDialog(productForm(product));
      break;
    case "stock":
      openDialog(stockForm(product));
      break;
    case "delete":
      openDialog(deleteForm(product));
      break;
    case "new-order":
      openDialog(orderForm(state.products));
      break;
    case "order-details":
      openDialog(orderDetails(state.orders.find((o) => o.id === Number(id))));
      break;
    case "add-line":
      $("#lines").insertAdjacentHTML("beforeend", orderLine(state.products));
      updateForm();
      $("#lines").lastElementChild.querySelector("select").focus();
      break;
    case "remove-line":
      btn.closest(".order-line").remove();
      updateForm();
      break;
    case "process": {
      const first = state.orders.find((o) => o.status === "PENDING");
      if (first)
        openDialog(
          dialogHead(
            "Process next order?",
            "Complete the oldest pending order in the queue. Currently first: <strong>" +
              orderNo(first.id) +
              "</strong>. Stock was reserved at order creation.",
          ) +
            '<form data-form="process"><div class="form-error" role="alert" hidden></div><div class="dialog-actions"><button type="button" data-action="close" class="btn secondary">Cancel</button><button type="submit" class="btn primary">Process order</button></div></form>',
        );
      break;
    }
  }
});
dialog.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (saving) return;
  const form = e.target,
    data = Object.fromEntries(new FormData(form)),
    id = form.dataset.id;
  const submit = $('[type="submit"]', form),
    err = $(".form-error", form);
  saving = true;
  submit.disabled = true;
  err.hidden = true;
  let message;
  try {
    switch (form.dataset.form) {
      case "product": {
        const payload = {
          name: data.name.trim(),
          price: data.price,
          reorder_level: Number(data.reorder_level),
          description: data.description.trim() || null,
        };
        if (!payload.name) throw new Error("Enter a product name.");
        if (!id)
          Object.assign(payload, {
            sku: data.sku.trim(),
            quantity: Number(data.quantity),
          });
        await api(
          "/products" + (id ? "/" + id : ""),
          id ? "PATCH" : "POST",
          payload,
        );
        message = id ? "Product updated." : "Product added to the catalog.";
        break;
      }
      case "stock":
        await api("/products/" + id + "/stock", "POST", {
          delta: Number(data.direction) * Number(data.units),
        });
        message = "Stock balance updated.";
        break;
      case "delete":
        await api("/products/" + id, "DELETE");
        message = "Product deleted.";
        break;
      case "order": {
        const items = [...form.querySelectorAll(".order-line")].map((line) => ({
          product_id: Number($("select", line).value),
          quantity: Number($("input", line).value),
        }));
        const created = await api("/orders", "POST", { items });
        message = orderNo(created.id) + " created. Stock reserved.";
        break;
      }
      case "process": {
        const result = await api("/orders/process-queue?max_orders=1", "POST");
        message = result.processed_count
          ? orderNo(result.processed_order_ids[0]) + " completed."
          : "The queue is empty.";
        break;
      }
    }
    dialog.close();
    await refresh();
    notify(message);
  } catch (error) {
    err.textContent = error.message;
    err.hidden = false;
  } finally {
    saving = false;
    submit.disabled = false;
  }
});
window.addEventListener("focus", () => {
  if (
    state &&
    !dialog.open &&
    !saving &&
    document.activeElement?.id !== "search"
  )
    refresh();
});
$(".skip").onclick = (e) => {
  e.preventDefault();
  main.focus();
};
showDate();
render();
refresh();
