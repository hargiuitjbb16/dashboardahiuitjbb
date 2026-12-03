// Dark/Light mode bersama untuk semua halaman dashboard.
// Dimuat di <head> (sinkron) supaya tema terpasang sebelum halaman tampil, tanpa kedipan putih.
(function(){
  const KEY="dashboardTheme";
  const root=document.documentElement;
  const mq=window.matchMedia?window.matchMedia("(prefers-color-scheme: dark)"):null;

  function saved(){try{return localStorage.getItem(KEY)}catch(e){return null}}
  function initial(){const s=saved();if(s==="dark"||s==="light")return s;return mq&&mq.matches?"dark":"light"}
  function isDark(){return root.getAttribute("data-theme")==="dark"}

  // Warna "Critical" (#111) tidak terlihat di latar gelap; untuk canvas/Chart.js dipetakan ke abu terang.
  const DARK_MAP={"#111":"#cfd6df","#111111":"#cfd6df","#212121":"#b8c2ce"};
  function c(color){return isDark()&&DARK_MAP[String(color).toLowerCase()]||color}
  function grid(){return isDark()?"#2a3a4f":"#e7edf4"}

  function syncChartDefaults(){
    if(!window.Chart||!Chart.defaults)return;
    Chart.defaults.color=isDark()?"#9fb0c4":"#666";
    Chart.defaults.borderColor=isDark()?"#2a3a4f":"rgba(0,0,0,0.1)";
  }

  function updateToggle(){
    document.querySelectorAll(".theme-toggle button").forEach(b=>{
      const on=b.dataset.themeValue===root.getAttribute("data-theme");
      b.classList.toggle("active",on);b.setAttribute("aria-pressed",on);
    });
  }

  function apply(theme,persist){
    root.setAttribute("data-theme",theme);
    if(persist){try{localStorage.setItem(KEY,theme)}catch(e){}}
    syncChartDefaults();updateToggle();
    window.dispatchEvent(new CustomEvent("themechange",{detail:{theme}}));
  }

  root.setAttribute("data-theme",initial());

  function mountToggle(){
    const sidebar=document.querySelector(".sidebar");
    if(!sidebar||sidebar.querySelector(".theme-toggle"))return;
    const box=document.createElement("div");
    box.className="theme-toggle";box.setAttribute("role","group");box.setAttribute("aria-label","Mode tampilan");
    box.innerHTML='<button type="button" data-theme-value="light" title="Mode Terang">☀ Light</button>'+
                  '<button type="button" data-theme-value="dark" title="Mode Gelap">☾ Dark</button>';
    box.addEventListener("click",e=>{const b=e.target.closest("button");if(b&&b.dataset.themeValue!==root.getAttribute("data-theme"))apply(b.dataset.themeValue,true)});
    sidebar.appendChild(box);
    syncChartDefaults();updateToggle();
  }

  // Ikuti tema OS selama user belum memilih manual.
  if(mq&&mq.addEventListener)mq.addEventListener("change",e=>{if(!saved())apply(e.matches?"dark":"light",false)});

  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mountToggle);else mountToggle();

  window.Theme={isDark,c,grid,apply};
})();

// ===== Loading petir bersama untuk semua halaman =====
// Loader.track(promise, judul, keterangan) → tampilkan overlay selama promise berjalan.
// Muncul hanya bila pemuatan > 180 ms (data dari cache tidak berkedip), dan tampil minimal 450 ms.
// Loader.fetchText(url, opsi) → fetch + teks "Mengunduh x MB" selama data besar diunduh.
(function(){
  const BOLT="M13 2 3 14h9l-1 8 10-12h-9l1-8z";
  let el=null,timer=null,depth=0,shownAt=0;
  function mount(){
    if(el||!document.body)return el;
    el=document.createElement("div");
    el.className="bolt-loader";el.hidden=true;
    el.setAttribute("role","status");el.setAttribute("aria-live","polite");
    el.innerHTML=`<div class="bolt-card">
      <div class="bolt-stage" aria-hidden="true">
        <span class="bolt-ring"></span><span class="bolt-ring r2"></span>
        <svg class="bolt-svg" viewBox="0 0 24 24"><path class="bolt-fill" d="${BOLT}"/><path class="bolt-stroke" d="${BOLT}" pathLength="100"/></svg>
        <span class="bolt-spark k1"></span><span class="bolt-spark k2"></span><span class="bolt-spark k3"></span>
      </div>
      <div class="bolt-text">Memuat data…</div>
      <div class="bolt-sub"></div>
      <div class="bolt-bar" aria-hidden="true"><i></i></div>
    </div>`;
    document.body.appendChild(el);
    return el;
  }
  function set(text,sub){
    const e=mount();if(!e)return;
    if(text!=null)e.querySelector(".bolt-text").textContent=text;
    if(sub!==undefined)e.querySelector(".bolt-sub").textContent=sub||"";
  }
  function show(text,sub){
    depth++;set(text,sub===undefined?"":sub);
    const e=mount();if(!e||!e.hidden||timer)return;
    timer=setTimeout(()=>{
      timer=null;if(!depth)return;
      e.hidden=false;shownAt=Date.now();
      requestAnimationFrame(()=>e.classList.add("on"));
    },180);
  }
  function hide(){
    depth=Math.max(0,depth-1);if(depth)return;
    if(timer){clearTimeout(timer);timer=null}
    if(!el||el.hidden)return;
    setTimeout(()=>{
      if(depth)return;
      el.classList.remove("on");
      setTimeout(()=>{if(!depth)el.hidden=true},260);
    },Math.max(0,450-(Date.now()-shownAt)));
  }
  async function track(p,text,sub){show(text,sub);try{return await p}finally{hide()}}
  // Beri browser satu frame untuk menggambar teks sebelum proses berat (parsing) berjalan.
  const frame=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
  async function step(sub){set(null,sub);await frame()}
  const mb=n=>(n/1048576).toLocaleString("id-ID",{minimumFractionDigits:1,maximumFractionDigits:1});
  async function fetchText(url,opts){
    const r=await fetch(url,opts);
    if(!r.ok)throw new Error("HTTP "+r.status);
    let text;
    if(!r.body||!r.body.getReader||!window.TextDecoder){text=await r.text()}
    else{
      const total=+r.headers.get("content-length")||0,reader=r.body.getReader(),dec=new TextDecoder("utf-8");
      let got=0,last=0;const parts=[];
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        parts.push(dec.decode(value,{stream:true}));got+=value.length;
        if(Date.now()-last>120){last=Date.now();set(null,`Mengunduh ${mb(got)}${total?" / "+mb(total):""} MB`)}
      }
      parts.push(dec.decode());text=parts.join("");
    }
    await step("Mengolah data…");
    return text;
  }
  window.Loader={show,hide,set,track,step,fetchText};
})();
