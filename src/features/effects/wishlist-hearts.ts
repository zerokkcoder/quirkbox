import { siteTool, toolButton, ui } from "./site-tool.ts";

export function wishlistHearts(){
  return siteTool((root,demo,zh,s,paused)=>{
    const key="starrudder.wishlist.v1";
    const saved=new Map<string,string>();
    const hearts=new Map<HTMLButtonElement,string>();
    const accent=demo?"var(--accent)":s.color;
    if(demo){
      const row=ui("div","display:flex;justify-content:center;gap:10px;padding-top:44px");
      root.append(row);
      const names=zh?["帆布包","搪瓷杯"]:["Canvas tote","Camp mug"];
      const art=['<path fill="none" stroke="#663948" stroke-width="8" d="M56 67V40a24 24 0 0 1 48 0v27"/><path fill="#da674b" d="M38 48H122L134 133H26Z"/><path fill="#f38b5c" d="M38 48H110L120 133H26Z"/><path fill="#fff0bb" d="M62 111L78 63 97 111Z"/>','<path fill="none" stroke="#217477" stroke-width="13" d="M106 57h12a24 24 0 1 1 0 48h-12"/><rect x="24" y="43" width="90" height="83" rx="17" fill="#2b9595"/><ellipse cx="69" cy="44" rx="46" ry="11" fill="#16495b"/><ellipse cx="69" cy="45" rx="39" ry="7" fill="#ffe2be"/><circle cx="66" cy="88" r="17" fill="#ffd670"/>'];
      names.forEach((name,i)=>{
        const tile=ui("div","position:relative;width:44%;max-width:175px;background:#fff;border-radius:17px;overflow:hidden;box-shadow:0 10px 30px #1a112933");
        const link=ui("a","display:block;text-decoration:none;color:#2e2734;font:700 14px system-ui;text-align:center;padding-bottom:12px");
        link.href="#item-"+i;link.dataset.srWish=name;link.onclick=e=>e.preventDefault();
        const img=ui("img","display:block;width:100%;height:clamp(100px,32cqw,150px);margin-bottom:10px;background:"+(i?"#cbeae9":"#ffe5c6"));
        img.alt="";
        img.src="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 150">'+art[i]+'</svg>');
        link.append(img,name);tile.append(link);row.append(tile);
      });
    }
    function valid(url:string){
      try{
        const u=new URL(url);
        return /^https?:$/.test(u.protocol)&&u.origin===location.origin&&!u.username&&!u.password;
      }catch{return false;}
    }
    if(!demo)try{
      const list=JSON.parse(localStorage.getItem(key)??"[]");
      if(Array.isArray(list))for(const pair of list){
        if(Array.isArray(pair)&&typeof pair[0]==="string"&&valid(pair[0])&&typeof pair[1]==="string")
          saved.set(pair[0],pair[1].slice(0,120));
      }
    }catch{}
    const title=zh?"我的收藏":"Wishlist";
    const counter=toolButton(title,"","position:"+(demo?"absolute;right:5%;top:0":"fixed;right:18px;bottom:18px")+";z-index:2147482999;border-radius:24px;background:#251b35;color:#fff;padding:9px 17px;box-shadow:0 5px 22px #24172c36");
    const dialog=ui("dialog","box-sizing:border-box;border:0;border-radius:20px;margin:auto;padding:20px;color:#221834;background:#fff;font:600 16px system-ui;width:min(380px,90vw);max-height:80dvh;box-shadow:0 12px 80px #15083166");
    dialog.setAttribute("aria-label",title);
    const dismiss=toolButton(zh?"关闭":"Close","×","float:right");
    dismiss.onclick=()=>dialog.close();
    const list=ui("div","clear:both");
    dialog.append(dismiss,title,list);
    counter.onclick=()=>dialog.showModal();
    function refresh(){
      counter.textContent="♥  "+title+"  "+saved.size;
      for(const [heart,url] of hearts){
        const on=saved.has(url);
        heart.setAttribute("aria-pressed",String(on));heart.textContent=on?"♥":"♡";
        heart.style.color=on?"#b51249":"#422842";
        heart.style.boxShadow=on?"inset 0 0 0 2px "+accent:"0 2px 6px #20183328";
      }
      list.replaceChildren();
      if(!saved.size)list.append(ui("p","color:#5a5363;font-size:14px",zh?"还没有收藏":"Nothing saved yet"));
      for(const [url,name] of saved){
        const row=ui("div","display:flex;align-items:center;gap:12px;border-top:1px solid #eee;padding:9px 0");
        const link=ui("a","flex:1;color:#332545;overflow-wrap:anywhere",name);
        link.href=url;
        if(demo)link.onclick=e=>{e.preventDefault();dialog.close();};
        const remove=toolButton((zh?"移除 ":"Remove ")+name,"×");
        remove.onclick=()=>{toggle(url,name);dismiss.focus();};
        row.append(link,remove);list.append(row);
      }
    }
    function toggle(url:string,name:string){
      if(saved.has(url))saved.delete(url);else saved.set(url,name);
      if(!demo)try{localStorage.setItem(key,JSON.stringify([...saved]));}catch{}
      refresh();
    }
    for(const link of root.querySelectorAll<HTMLAnchorElement>("a[data-sr-wish][href]")){
      const name=(link.dataset.srWish||link.textContent||"").trim().slice(0,120);
      const url=link.href;
      if(!name||(!demo&&!valid(url)))continue;
      const heart=toolButton((zh?"收藏 ":"Save ")+name,"♡","font-size:22px;line-height:1;background:white;border-radius:50%;width:36px;height:36px;"+(demo?"position:absolute;right:8px;top:8px":"margin-inline-start:6px"));
      hearts.set(heart,url);
      heart.onclick=()=>{
        toggle(url,name);
        if(!paused())heart.animate([{scale:1},{scale:1.25},{scale:1}],280);
      };
      link.after(heart);
    }
    if(hearts.size||saved.size){root.append(counter,dialog);refresh();}
    return ()=>{
      dialog.close();dialog.remove();counter.remove();
      for(const heart of hearts.keys())heart.remove();
    };
  });
}
