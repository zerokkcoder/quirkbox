import { siteTool, toolButton, ui } from "./site-tool.ts";

export function recentlyViewed(){
  return siteTool((root,demo,zh,s)=>{
    const key="starrudder.recent.v1";
    const pages=new Map<string,string>();
    const target=demo?root:root.querySelector("[data-sr-history]");
    const card=ui("div","box-sizing:border-box;background:#faf8ff;color:#211a39;padding:14px 16px;border-radius:18px;box-shadow:0 16px 40px #110a2944;font:600 14px/1.35 system-ui");
    const header=ui("div","display:flex;align-items:center;justify-content:space-between;gap:6px",zh?"最近浏览":"Recently viewed");
    const clear=toolButton(zh?"清空记录":"Clear history",zh?"清空":"Clear","font-size:13px;color:#59447d;background:#eee9fc;padding:6px 10px");
    const list=ui("div","display:grid;gap:4px;margin-top:6px");
    header.append(clear);card.append(header,list);
    target?.append(card);
    function save(){
      if(!demo)try{
        if(pages.size)sessionStorage.setItem(key,JSON.stringify([...pages]));
        else sessionStorage.removeItem(key);
      }catch{}
      clear.disabled=!pages.size;
      list.replaceChildren();
      if(!pages.size)list.append(ui("div","padding:12px 0;color:#60586e",zh?"暂无记录":"No recent pages"));
      for(const [path,title] of [...pages].reverse()){
        const link=ui("a","display:block;background:#efeaf9;color:#2a2140;border-radius:9px;padding:8px 12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-decoration:none;border-left:4px solid "+(demo?"var(--accent)":s.color),title);
        link.href=demo?path:location.origin+path;
        if(demo)link.onclick=e=>{e.preventDefault();visit(path,title);};
        list.append(link);
      }
    }
    function visit(path:string,title:string){
      pages.delete(path);pages.set(path,title.slice(0,100));
      if(pages.size>5)pages.delete(pages.keys().next().value!);
      save();
    }
    clear.onclick=()=>{pages.clear();save();};
    if(demo){
      const tabs=ui("div","display:flex;gap:6px;margin-bottom:10px");
      const names=zh?["山峰","森林","海岸"]:["Peaks","Woods","Coast"];
      names.forEach((name,i)=>{
        const tab=toolButton(name,name,"flex:1;color:white;min-width:0;height:46px;background:linear-gradient(145deg,"+["#925d99,#473876","#448a72,#175259","#33789d,#25477d"][i]+")");
        tab.onclick=()=>visit("#"+i,name);
        tabs.append(tab);
      });
      card.prepend(tabs);visit("#0",names[0]);visit("#2",names[2]);
    }else{
      try{
        const stored=JSON.parse(sessionStorage.getItem(key)??"[]");
        if(Array.isArray(stored))for(const pair of stored.slice(-5)){
          if(!Array.isArray(pair))continue;
          const [path,title]=pair;
          if(typeof path==="string"&&/^\/(?!\/)[^\\?#\s]*$/.test(path)&&typeof title==="string")
            pages.set(path,title.slice(0,100));
        }
      }catch{}
      const title=root.querySelector<HTMLElement>("[data-sr-recent]")?.innerText.trim();
      if(title&&!location.pathname.startsWith("//"))visit(location.pathname,title);
      else save();
    }
    return ()=>card.remove();
  });
}
