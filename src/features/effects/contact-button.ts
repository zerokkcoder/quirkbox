import { siteTool, toolButton, ui } from "./site-tool.ts";

export function contactButton(){
  return siteTool((root,demo,zh,s,paused)=>{
    const accent=demo?"var(--accent)":s.color;
    const heading=zh?"联系我们":"Contact us";
    const box=ui("div","display:flex;flex-direction:column;align-items:flex-end;gap:10px;font:600 15px system-ui;color:#142d39;"+(demo?"max-width:310px;margin:auto":"position:fixed;right:16px;bottom:max(16px,env(safe-area-inset-bottom));z-index:2147483000;max-width:calc(100vw - 32px)"));
    const panel=ui("div","box-sizing:border-box;width:100%;padding:8px;background:white;border-radius:19px;box-shadow:0 14px 42px #001b3144;"+(demo?"":"width:min(300px,100vw - 32px);max-height:65dvh;overflow:auto;overscroll-behavior:contain"));
    const toggle=toolButton(heading,heading,"display:flex;align-items:center;gap:10px;background:"+accent+";color:#122736;padding:11px 17px;border-radius:26px;box-shadow:0 6px 22px #08243644");
    const status=ui("div","font-size:13px;padding:4px 10px");
    status.setAttribute("role","status");
    const links=demo?(zh?["发送邮件","拨打电话","预约咨询"]:["Send email","Call us","Book a visit"]).map((name,i)=>{
      const link=ui("a","",name);
      link.href=["mailto:demo@example.invalid","tel:+12025550123","https://example.org/booking"][i];
      return link;
    }):root.querySelectorAll<HTMLAnchorElement>("a[data-sr-contact][href]");
    for(const link of links){
      const name=link.textContent?.trim()||link.getAttribute("aria-label");
      const protocol=link.protocol;
      if(!name||!["https:","mailto:","tel:","sms:"].includes(protocol)||link.username||link.password)continue;
      const row=ui("a","display:flex;align-items:center;gap:12px;padding:7px 10px;overflow-wrap:anywhere;color:#132d39;text-decoration:none;border-radius:11px;font:600 15px system-ui");
      row.href=demo?"#":link.href;
      const glyph=protocol==="mailto:"?"✉":protocol==="tel:"?"☎":protocol==="sms:"?"…":"↗";
      const icon=ui("span","display:grid;place-items:center;width:32px;height:32px;border-radius:11px;background:"+accent+";font-size:18px;flex:none",glyph);
      icon.setAttribute("aria-hidden","true");
      row.append(icon,name);
      if(demo)row.onclick=e=>{e.preventDefault();status.textContent=(zh?"模拟选择 · ":"Demo · ")+name;panel.append(status);};
      else if(link.target==="_blank"){row.target="_blank";row.rel="noopener noreferrer";}
      panel.append(row);
    }
    if(!panel.childElementCount)return ()=>{};
    box.append(panel,toggle);root.append(box);
    function setOpen(open:boolean){
      toggle.setAttribute("aria-expanded",String(open));
      toggle.textContent=(open?"×  ":"✉  ")+heading;
      panel.hidden=!open;
      if(open&&!paused())panel.animate([{opacity:0,translate:"0 10px"},{opacity:1,translate:"0 0"}],180);
    }
    setOpen(demo);
    toggle.onclick=()=>{
      setOpen(panel.hidden);
      if(!panel.hidden)panel.querySelector("a")?.focus({preventScroll:true});
    };
    box.onkeydown=e=>{
      if(e.key==="Escape"&&!panel.hidden){
        e.preventDefault();setOpen(false);toggle.focus({preventScroll:true});
      }
    };
    function outside(e:Event){if(!e.composedPath().includes(box))setOpen(false);}
    if(!demo)box.addEventListener("focusout",e=>{
      if(e.relatedTarget instanceof Node&&!box.contains(e.relatedTarget))setOpen(false);
    });
    document.addEventListener("pointerdown",outside);
    return ()=>{document.removeEventListener("pointerdown",outside);box.remove();};
  });
}
