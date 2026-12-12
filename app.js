let catalogue=[];const container=document.getElementById("products");const cart=[];
// Start loading the public catalogue before optional cart/checkout setup.
loadProducts();
const money=v=>"₦"+Number(v||0).toLocaleString("en-NG");
function sizesOf(p){try{return JSON.parse(p.sizes||"[]")}catch{return[]}}
function renderCart(){
 const list=document.getElementById("cartItems"),count=document.getElementById("cartCount"),total=document.getElementById("cartTotal"),submit=document.getElementById("placeOrder");
 list.replaceChildren();const quantity=cart.reduce((n,x)=>n+x.quantity,0),sum=cart.reduce((n,x)=>n+x.price*x.quantity,0);
 count.textContent=quantity+" item"+(quantity===1?"":"s");total.textContent=money(sum);submit.disabled=!cart.length;
 if(!cart.length){const p=document.createElement("p");p.className="empty-cart";p.textContent="Your bag is empty. Add a product to get started.";list.append(p);return}
 cart.forEach((item,index)=>{const row=document.createElement("div");row.className="cart-row";const name=document.createElement("div"),title=document.createElement("strong"),meta=document.createElement("small");title.textContent=item.name;meta.textContent=(item.size?"Size: "+item.size+" · ":"")+money(item.price)+" each";name.append(title,meta);const controls=document.createElement("div");controls.className="cart-controls";const minus=document.createElement("button"),qty=document.createElement("span"),plus=document.createElement("button"),remove=document.createElement("button");minus.type=plus.type=remove.type="button";minus.textContent="−";plus.textContent="+";qty.textContent=item.quantity;remove.textContent="Remove";minus.onclick=()=>{item.quantity--;if(item.quantity<1)cart.splice(index,1);renderCart()};plus.onclick=()=>{if(item.quantity<Math.min(20,item.stock))item.quantity++;renderCart()};remove.onclick=()=>{cart.splice(index,1);renderCart()};controls.append(minus,qty,plus,remove);const line=document.createElement("b");line.textContent=money(item.price*item.quantity);row.append(name,controls,line);list.append(row)});
}
function showProducts(filter="All"){
 container.replaceChildren();
 catalogue.filter(p=>filter==="All"||p.category===filter).forEach(p=>{
  const card=document.createElement("article");card.className="product-card";const art=document.createElement("div");art.className="product-art";
  if(p.image_url){const img=document.createElement("img");img.src=p.image_url;img.alt=p.name;img.loading="lazy";img.style.cssText="width:100%;height:100%;object-fit:cover";art.append(img)}
  const tag=document.createElement("span");tag.textContent=p.tag||"IN STORE";art.append(tag);
  const info=document.createElement("div");info.className="product-info";const details=document.createElement("div"),title=document.createElement("h3"),description=document.createElement("p");title.textContent=p.name;description.textContent=p.description||p.category;details.append(title,description);const price=document.createElement("strong");price.textContent=p.price_ngn==null?"Price coming soon":money(p.price_ngn);info.append(details,price);card.append(art,info);
  const available=Boolean(p.id)&&p.active!==0&&Number(p.stock)>0&&Number(p.price_ngn)>0;
  if(available){const sizes=sizesOf(p),actions=document.createElement("div");actions.className="product-actions";let sizeSelect=null;if(sizes.length){sizeSelect=document.createElement("select");sizeSelect.setAttribute("aria-label","Choose size for "+p.name);const first=document.createElement("option");first.value="";first.textContent="Choose size";sizeSelect.append(first);sizes.forEach(s=>{const o=document.createElement("option");o.value=s;o.textContent=s;sizeSelect.append(o)});actions.append(sizeSelect)}
   const add=document.createElement("button");add.className="order add-cart";add.type="button";add.textContent="BOOK NOW";add.onclick=()=>{const size=sizeSelect?sizeSelect.value:"";if(sizeSelect&&!size){sizeSelect.focus();return}const found=cart.find(x=>x.id===p.id&&x.size===size);if(found){if(found.quantity<Math.min(20,Number(p.stock)))found.quantity++}else cart.push({id:p.id,name:p.name,price:Number(p.price_ngn),stock:Number(p.stock),size,quantity:1});renderCart();document.getElementById("checkout").scrollIntoView({behavior:"smooth",block:"nearest"})};actions.append(add);card.append(actions)
  }else{const note=document.createElement("p");note.className="stock-note";note.textContent=p.id?"Currently unavailable":"Sample item — store is updating its real catalogue";card.append(note)}
  container.append(card)
 });if(!catalogue.length)container.textContent="No products are published yet. Please check back soon."
}
document.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("[data-filter]").forEach(x=>x.classList.remove("active"));b.classList.add("active");showProducts(b.dataset.filter)}));
document.getElementById("year").textContent=new Date().getFullYear();showProducts();renderCart();
document.getElementById("deliveryMethod").addEventListener("change",e=>{const field=document.getElementById("addressField"),address=document.getElementById("deliveryAddress"),delivery=e.target.value==="delivery";field.classList.toggle("hidden",!delivery);address.required=delivery});
document.getElementById("checkoutForm").addEventListener("submit",async e=>{
 e.preventDefault();if(!cart.length)return;const button=document.getElementById("placeOrder"),message=document.getElementById("checkoutMessage");button.disabled=true;button.textContent="Placing order…";message.textContent="";
 const payload={customer_name:document.getElementById("customerName").value,phone:document.getElementById("customerPhone").value,delivery_method:document.getElementById("deliveryMethod").value,address:document.getElementById("deliveryAddress").value,customer_notes:document.getElementById("customerNotes").value,items:cart.map(x=>({product_id:x.id,size:x.size,quantity:x.quantity}))};
 try{const response=await fetch("/api/orders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"We could not place your order. Please try again.");cart.splice(0);renderCart();e.target.reset();document.getElementById("addressField").classList.add("hidden");message.textContent="Thank you! Order "+data.order_id+" received. Juliana will call you to confirm availability, delivery fee and payment.";message.className="status success";}catch(err){message.textContent=err.message;message.className="status error"}finally{button.disabled=!cart.length;button.textContent="Place order"}
});
async function loadProducts(){
 container.replaceChildren();const loading=document.createElement("p");loading.className="status";loading.textContent="Loading the latest collection…";container.append(loading);
 try{
  const response=await fetch("/api/products",{cache:"no-store",headers:{"Accept":"application/json"}});
  if(!response.ok)throw new Error("Catalogue request failed ("+response.status+")");
  const data=await response.json();
  const rows=Array.isArray(data)?data:data.products;
  if(!Array.isArray(rows))throw new Error("Catalogue response is not a product list");
  catalogue=rows.filter(p=>p&&p.id&&Number(p.active)!==0&&Number(p.stock)>0&&Number(p.price_ngn)>0);
  showProducts(document.querySelector("[data-filter].active")?.dataset.filter||"All");
  if(!catalogue.length){container.textContent="No products are currently available. Please check back soon."}
 }catch(error){
  container.replaceChildren();const message=document.createElement("p");message.className="status error";message.textContent="We could not load the products just now. Please try again shortly.";container.append(message);
  console.error("Juliana shop catalogue:",error);
 }
}
