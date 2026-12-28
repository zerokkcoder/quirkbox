import { siteTool, toolButton, ui } from "./site-tool.ts";

export function commandPalette(){
  return siteTool((root,demo,zh,s,paused)=>{
    const title=zh?"搜索页面":"Search pages";
    const box=ui("dialog","box-sizing:border-box;width:min(94%,440px);margin:auto;border:1px solid #ffffff35;border-radius:20px;padding:12px;background:#17182d;color:#fff;box-shadow:0 20px 55px #110e3366;font:500 15px/1.4 system-ui;"+(demo?"position:relative;inset:auto":"max-height:80dvh"));
    box.setAttribute("aria-label",title);
    const header=ui("div","display:flex;align-items:center;gap:6px;padding:0 4px 9px;border-bottom:1px solid #ffffff30");
    const input=ui("input","box-sizing:border-box;flex:1;min-width:0;background:white;color:#131428;border:0;padding:9px 11px;font:500 15px system-ui;border-radius:10px");
    input.type="search"; input.placeholder=title;input.setAttribute("aria-label",title);
    input.autocomplete="off";
    const dismiss=toolButton(zh?"关闭":"Close","Esc","font-size:12px;color:#fff;background:#ffffff1c");
    const list=ui("div","overflow:auto;max-height:"+(demo?"146px":"52dvh")+";padding-top:5px");
    const launch=toolButton(title,"⌘ K","display:none;margin:auto;background:#161528;color:white;padding:12px 22px");
    if(demo)root.append(launch);
    root.append(box);header.append(input,dismiss);box.append(header,list);
    const choices:HTMLAnchorElement[]=[];
    let index=0;
    function select(next:number){
      if(!choices.length)return;
      index=(next+choices.length)%choices.length;
      choices.forEach((row,i)=>{
        row.style.background=index===i?(demo?"var(--accent)":s.color):"transparent";
        row.style.color=index===i?"#111329":"#fff";
      });
      const row=choices[index];
      const top=row.offsetTop-list.offsetTop;
      if(top<list.scrollTop||top+row.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=top;
    }
    function close(){
      box.close();
      if(demo){launch.style.display="block";launch.focus();}
    }
    function filter(){
      choices.length=0;list.replaceChildren();index=0;list.scrollTop=0;
      const links=demo?(zh?["首页","使用指南","价格"]:["Home","Guides","Pricing"]).map((text,i)=>{
        const a=ui("a","",text);a.href="#demo-"+i;return a;
      }):root.querySelectorAll<HTMLAnchorElement>("nav a[href],a[data-sr-command][href]");
      const seen=new Set<string>();
      for(const source of links){
        const label=(source.dataset.srCommand||source.textContent||source.getAttribute("aria-label")||"").trim();
        if(!label||(!demo&&!/^https?:$/.test(source.protocol))||seen.has(source.href)||
          !label.toLowerCase().includes(input.value.trim().toLowerCase()))continue;
        seen.add(source.href);
        const i=choices.length;
        const row=ui("a","display:flex;align-items:center;gap:12px;box-sizing:border-box;border-radius:10px;padding:10px 12px;text-decoration:none;font:600 14px/1.4 system-ui;overflow-wrap:anywhere");
        row.href=source.href;
        row.append(ui("span","font:18px system-ui",["⌂","▤","◇"][i%3]),label,ui("span","margin-left:auto","↵"));
        row.setAttribute("aria-label",label);
        row.onfocus=()=>select(i);
        row.onclick=e=>{
          if(demo){e.preventDefault();input.value=label;filter();input.focus();}
          else close();
        };
        choices.push(row);list.append(row);
      }
      if(!choices.length){
        const empty=ui("div","padding:16px;color:#d4d4ee",zh?"没有匹配的页面":"No matching pages");
        empty.setAttribute("role","status");list.append(empty);
      }
      select(0);
    }
    function open(){
      if(!box.open){
        launch.style.display="none";input.value="";
        if(demo)box.open=true;else box.showModal();
        filter();
        if(!paused())box.animate([{opacity:.6,translate:"0 -8px"},{opacity:1,translate:"0 0"}],180);
      }
      input.focus();
    }
    input.oninput=filter;
    box.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==="Escape"){e.preventDefault();close();}
      else if(e.key==="ArrowDown"||e.key==="ArrowUp"){
        e.preventDefault(); select(index+(e.key==="ArrowDown"?1:-1));
        if(e.target!==input)choices[index]?.focus();
      }else if(e.key==="Enter"&&e.target===input){e.preventDefault();choices[index]?.click();}
    };
    dismiss.onclick=close; launch.onclick=open;
    function shortcut(e:KeyboardEvent){
      if(e.defaultPrevented||e.isComposing||e.repeat||e.altKey||e.shiftKey||!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=="k")return;
      if(document.querySelector("dialog:modal")||e.target instanceof HTMLElement&&
        (e.target.isContentEditable||e.target.matches("input,textarea,select")))return;
      e.preventDefault();open();
    }
    function click(e:MouseEvent){
      if(e.target instanceof Element&&e.target.closest("[data-sr-palette]")){e.preventDefault();open();}
    }
    if(demo){box.open=true;filter();}
    else document.addEventListener("click",click);
    document.addEventListener("keydown",shortcut);
    return ()=>{
      document.removeEventListener("click",click);document.removeEventListener("keydown",shortcut);
      box.close();box.remove();launch.remove();
    };
  });
}
