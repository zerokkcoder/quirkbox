import { siteTool, toolButton, ui } from "./site-tool.ts";

export function stickyBuyBar(){
  return siteTool((root,demo,zh,s,paused)=>{
    const accent=demo?"var(--accent)":s.color;
    const scroll=demo?ui("div","height:216px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;border-radius:18px;background:#e0f5ec"):null;
    if(scroll){
      const title=ui("strong","",zh?"山野水壶":"Trail flask");
      title.dataset.srProduct="";
      const amount=ui("span","","$24");amount.dataset.srPrice="";
      const original=toolButton(zh?"加入购物车":"Add to cart",zh?"加入购物车":"Add to cart","background:#133c39;color:white;padding:6px 12px");
      original.dataset.srBuy="";
      const top=ui("div","display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:12px;gap:6px");
      top.append(title,amount,original);
      const art=ui("div","position:relative;display:flex;align-items:center;justify-content:center;gap:8%;height:154px;background:linear-gradient(145deg,#dff8e6,#83cfc5)");
      for(const color of ["#176965","#e5854b","#f4d078"]){
        const bottle=ui("div","position:relative;width:clamp(28px,9cqw,40px);height:91px;border-radius:13px 13px 9px 9px;background:linear-gradient(90deg,#0002,#fff3 24%,transparent 60%,#0002),"+color+";box-shadow:4px 7px 9px #0e433330;display:grid;place-items:center;font-size:21px;color:#fff","△");
        bottle.append(ui("span","position:absolute;top:-12px;width:24px;height:14px;background:#203738;border-radius:4px"));
        art.append(bottle);
      }
      const count=ui("div","position:absolute;top:17px;right:6px;font-size:12px;border-radius:15px;background:white;color:#173531;padding:4px 10px;pointer-events:none");
      count.setAttribute("role","status");
      let items=0;
      const update=()=>{count.textContent=(zh?"购物车 ":"Cart · ")+items;};
      original.onclick=()=>{items++;update();};update();
      art.append(count);scroll.append(top,art,ui("div","height:76px"));root.append(scroll);
    }
    const source=root.querySelector<HTMLButtonElement>("button[data-sr-buy]");
    const product=root.querySelector("[data-sr-product]");
    const price=root.querySelector("[data-sr-price]");
    if(!source||!product||!price)return ()=>{};
    const bar=ui("div","position:"+(demo?"absolute;inset:auto 0 0":"fixed;bottom:max(12px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(96%,560px);z-index:2147483000")+";display:none;align-items:center;gap:8px;border-radius:16px;background:#102f31;color:white;padding:11px 14px;font:600 15px/1.3 system-ui;box-sizing:border-box;box-shadow:0 10px 30px #08272e45");
    const info=ui("div","flex:1;min-width:0");
    const title=ui("div","white-space:nowrap;overflow:hidden;text-overflow:ellipsis");
    const amount=ui("div","font-size:14px;color:#c4e6de;overflow-wrap:anywhere");
    const button=toolButton(zh?"加入购物车":"Add to cart",zh?"加购":"Add to cart","background:"+accent+";color:#122524;padding:10px 14px;flex-shrink:0");
    info.append(title,amount);bar.append(info,button);root.append(bar);
    const update=()=>{
      title.textContent=product.textContent;
      amount.textContent=price.textContent;
      button.disabled=source.matches(":disabled")||source.getAttribute("aria-disabled")==="true";
      button.style.opacity=button.disabled?".5":"1";
    };
    button.onclick=()=>{
      update();
      if(!button.disabled&&source.isConnected)source.click();
    };
    const observer=new MutationObserver(update);
    for(const el of [product,price])observer.observe(el,{subtree:true,childList:true,characterData:true});
    observer.observe(source,{attributes:true,attributeFilter:["disabled","aria-disabled"]});
    const visibility=new IntersectionObserver(([entry])=>{
      const visible=entry.boundingClientRect.height>0&&entry.boundingClientRect.bottom<=(entry.rootBounds?.top??0);
      bar.style.display=visible?"flex":"none";
      if(visible&&!paused())bar.animate([{opacity:0,translate:"0 10px"},{opacity:1,translate:"0 0"}],220);
    },{root:scroll});
    update();
    if(scroll)scroll.scrollTop=scroll.scrollHeight;
    visibility.observe(source);
    return ()=>{observer.disconnect();visibility.disconnect();bar.remove();};
  });
}
