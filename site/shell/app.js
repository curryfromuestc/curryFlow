// 首页：读 /catalog.json，按项目分组，最新的在上；搜索和分类过滤都在本地做。
// "整理"打开后每行出现"删除"：POST /api/page/del，页面进服务器的回收站；从仓库同步的页面只能在仓库里删。
(function () {
  "use strict";
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
  const list = document.getElementById("list"), q = document.getElementById("q");
  let cat = null, kind = "", edit = false;
  const tidy = document.getElementById("tidy");
  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function render() {
    if (!cat) return;
    const term = q.value.trim().toLowerCase();
    const html = cat.projects.map((p) => {
      const pages = cat.pages.filter((g) => g.project === p.id && (!kind || g.kind === kind) &&
        (!term || (g.title + " " + g.say).toLowerCase().includes(term)));
      if (!pages.length) return "";
      return `<section class="proj"><h2>${esc(p.name)} <small>${pages.length} 页</small></h2><div class="rows">` +
        pages.map((g) => edit
          ? `<div class="row"><span class="t">${esc(g.title)}</span><span class="m">` +
            (g.source ? `<span class="k" title="${esc(g.source)}">仓库页</span>` : `<button type="button" class="del" data-u="${esc(g.url)}">删除</button>`) + `</span></div>`
          : `<a class="row" href="${esc(g.url)}"><span class="t">${esc(g.title)}</span>` +
            `<span class="m">${esc(g.updated.slice(5, 10))}<br><span class="k">${esc(g.kind)}</span></span></a>`).join("") + `</div></section>`;
    }).join("");
    list.innerHTML = html || '<p class="empty">没有匹配的页面</p>';
  }
  fetch("/catalog.json", { cache: "no-store" }).then((r) => r.json()).then((c) => {
    cat = c; render();
    navigator.serviceWorker && navigator.serviceWorker.ready.then((reg) => reg.active && reg.active.postMessage({ prefetch: c.pages.map((g) => g.url) }));
  }).catch(() => { list.innerHTML = '<p class="empty">读不到目录，检查网络</p>'; });
  q.addEventListener("input", render);
  tidy.addEventListener("click", () => { edit = !edit; tidy.classList.toggle("on", edit); tidy.textContent = edit ? "完成" : "整理"; render(); });
  list.addEventListener("click", (e) => {
    const b = e.target.closest("button.del"); if (!b || !cat) return;
    const g = cat.pages.find((x) => x.url === b.dataset.u); if (!g) return;
    if (!confirm(`删除「${g.title}」？\n页面会移到服务器的回收站，需要时可以找回。`)) return;
    b.disabled = true;
    fetch("/api/page/del", { method: "POST", headers: { "Content-Type": "application/json", "X-Requested-With": "curryplan" }, body: JSON.stringify({ url: g.url }) })
      .then((r) => r.json().catch(() => ({})).then((j) => {
        if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
        cat.pages = cat.pages.filter((x) => x !== g); render();
        if (window.caches) caches.keys().then((ks) => ks.forEach((k) => caches.open(k).then((c) => c.delete(g.url))));
      }))
      .catch((err) => { b.disabled = false; alert("没删掉：" + err.message); });
  });
  document.getElementById("seg").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    kind = b.dataset.k; document.querySelectorAll("#seg button").forEach((x) => x.classList.toggle("on", x === b)); render();
  });
})();
