(() => {
  "use strict";
  const cart = [];
  let catalogue = [];
  const money = value => "₦" + Number(value || 0).toLocaleString("en-NG");
  const byId = id => document.getElementById(id);

  function sizesOf(product) {
    try {
      const sizes = typeof product.sizes === "string" ? JSON.parse(product.sizes || "[]") : product.sizes;
      return Array.isArray(sizes) ? sizes : [];
    } catch (_) { return []; }
  }

  function renderCart() {
    const list = byId("cartItems"), count = byId("cartCount"), total = byId("cartTotal");
    if (!list || !count || !total) return;
    list.replaceChildren();
    const quantity = cart.reduce((n, item) => n + item.quantity, 0);
    const sum = cart.reduce((n, item) => n + item.price * item.quantity, 0);
    count.textContent = quantity + " item" + (quantity === 1 ? "" : "s");
    total.textContent = money(sum);
    if (!cart.length) {
      const empty = document.createElement("p");
      empty.className = "empty-cart";
      empty.textContent = "Your bag is empty. Add a product to get started.";
      list.append(empty);
      return;
    }
    cart.forEach((item, index) => {
      const row = document.createElement("div");
      row.className = "cart-row";
      const name = document.createElement("div");
      const title = document.createElement("strong");
      const meta = document.createElement("small");
      title.textContent = item.name;
      meta.textContent = (item.size ? "Size: " + item.size + " · " : "") + money(item.price) + " each";
      name.append(title, meta);
      const controls = document.createElement("div");
      controls.className = "cart-controls";
      const minus = document.createElement("button"), qty = document.createElement("span");
      const plus = document.createElement("button"), remove = document.createElement("button");
      minus.type = plus.type = remove.type = "button";
      minus.textContent = "−"; plus.textContent = "+"; qty.textContent = item.quantity; remove.textContent = "Remove";
      minus.onclick = () => { item.quantity--; if (item.quantity < 1) cart.splice(index, 1); renderCart(); };
      plus.onclick = () => { if (item.quantity < Math.min(20, item.stock)) item.quantity++; renderCart(); };
      remove.onclick = () => { cart.splice(index, 1); renderCart(); };
      controls.append(minus, qty, plus, remove);
      const line = document.createElement("b");
      line.textContent = money(item.price * item.quantity);
      row.append(name, controls, line);
      list.append(row);
    });
  }

  function showProducts(filter) {
    const container = byId("products");
    if (!container) return;
    container.replaceChildren();
    const normalizedFilter = String(filter || "All").toLowerCase();
    const visible = catalogue.filter(product =>
      normalizedFilter === "all" || String(product.category || "").toLowerCase() === normalizedFilter
    );

    if (!visible.length) {
      const message = document.createElement("p");
      message.className = "status";
      message.textContent = catalogue.length
        ? "No products in this category yet."
        : "No products are currently available. Please check back soon.";
      container.append(message);
      return;
    }

    visible.forEach(product => {
      const card = document.createElement("article");
      card.className = "product-card";
      const art = document.createElement("div");
      art.className = "product-art";
      if (product.image_url) {
        const image = document.createElement("img");
        image.src = product.image_url;
        image.alt = product.name || "Clothing item";
        image.loading = "lazy";
        image.style.cssText = "width:100%;height:100%;object-fit:cover";
        art.append(image);
      }
      const tag = document.createElement("span");
      tag.textContent = product.tag || "IN STORE";
      art.append(tag);

      const info = document.createElement("div");
      info.className = "product-info";
      const details = document.createElement("div");
      const title = document.createElement("h3");
      const description = document.createElement("p");
      title.textContent = product.name || "Clothing item";
      description.textContent = product.description || product.category || "";
      details.append(title, description);
      const price = document.createElement("strong");
      price.textContent = money(product.price_ngn);
      info.append(details, price);
      card.append(art, info);

      const available = Boolean(product.id) && Number(product.active) !== 0 &&
        Number(product.stock) > 0 && Number(product.price_ngn) > 0;
      if (available) {
        const actions = document.createElement("div");
        actions.className = "product-actions";
        const sizes = sizesOf(product);
        let sizeSelect = null;
        if (sizes.length) {
          sizeSelect = document.createElement("select");
          sizeSelect.setAttribute("aria-label", "Choose size for " + (product.name || "item"));
          const first = document.createElement("option");
          first.value = ""; first.textContent = "Choose size";
          sizeSelect.append(first);
          sizes.forEach(size => {
            const option = document.createElement("option");
            option.value = size; option.textContent = size; sizeSelect.append(option);
          });
          actions.append(sizeSelect);
        }
        const add = document.createElement("button");
        add.className = "order add-cart";
        add.type = "button";
        add.textContent = "BOOK NOW";
        add.onclick = () => {
          const size = sizeSelect ? sizeSelect.value : "";
          if (sizeSelect && !size) { sizeSelect.focus(); return; }
          const existing = cart.find(item => item.id === product.id && item.size === size);
          if (existing) {
            if (existing.quantity < Math.min(20, Number(product.stock))) existing.quantity++;
          } else {
            cart.push({ id: product.id, name: product.name, price: Number(product.price_ngn),
              stock: Number(product.stock), size, quantity: 1 });
          }
          renderCart();
          byId("checkout")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        };
        actions.append(add);
        card.append(actions);
      } else {
        const note = document.createElement("p");
        note.className = "stock-note";
        note.textContent = "Currently unavailable";
        card.append(note);
      }
      container.append(card);
    });
  }

  function showLoadError(message) {
    const container = byId("products");
    if (!container) return;
    container.replaceChildren();
    const error = document.createElement("p");
    error.className = "status error";
    error.textContent = message;
    container.append(error);
  }

  async function loadProducts() {
    const container = byId("products");
    if (!container) return;
    showLoadError("Loading the latest collection…");
    try {
      const endpoint = new URL("/api/products", window.location.origin);
      const response = await fetch(endpoint.href, {
        method: "GET", cache: "no-store", credentials: "same-origin",
        headers: { "Accept": "application/json" }
      });
      if (!response.ok) throw new Error("Product service returned " + response.status);
      const payload = await response.json();
      const rows = Array.isArray(payload) ? payload : payload && payload.products;
      if (!Array.isArray(rows)) throw new Error("The product service returned an invalid list");
      catalogue = rows.filter(product => product && product.id &&
        Number(product.active) !== 0 && Number(product.stock) > 0 && Number(product.price_ngn) > 0);
      const activeFilter = document.querySelector("[data-filter].active");
      showProducts(activeFilter ? activeFilter.dataset.filter : "All");
    } catch (error) {
      console.error("Juliana Clothing Store product loading failed:", error);
      showLoadError("Products could not load. Please try again shortly.");
    }
  }

  function init() {
    document.querySelectorAll("[data-filter]").forEach(button => {
      button.addEventListener("click", () => {
        document.querySelectorAll("[data-filter]").forEach(item => item.classList.remove("active"));
        button.classList.add("active");
        showProducts(button.dataset.filter || "All");
      });
    });
    const year = byId("year");
    if (year) year.textContent = new Date().getFullYear();
    renderCart();
    loadProducts();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();