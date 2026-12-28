import { siteTool, toolButton, ui } from "./site-tool.ts";

export function formAutosave(){
  return siteTool((root,demo,zh,s)=>{
    if(demo){
      const form=ui("form","background:#faf9ff;color:#241f3a;border-radius:19px;padding:18px;box-shadow:0 14px 44px #11093d44");
      form.dataset.srAutosave="demo";
      const field=ui("textarea","display:block;box-sizing:border-box;width:100%;resize:none;height:73px;background:white;color:#2c2942;border:1px solid #d2cdea;border-radius:11px;padding:11px;font:14px/1.5 system-ui;margin:10px 0");
      field.dataset.srDraft="";field.name="message";
      field.setAttribute("aria-label",zh?"留言":"Message");
      field.value=zh?"周末去湖边，记得带上相机。":"Pack a camera for our lakeside trip.";
      form.append(ui("strong","font:700 19px system-ui",zh?"旅行笔记":"Travel notes"),field);
      root.append(form);
    }
    const cleanups:(()=>void)[]=[];
    for(const form of root.querySelectorAll<HTMLFormElement>("form[data-sr-autosave]")){
      const id=form.dataset.srAutosave!.trim();
      if(!id||form.autocomplete==="off")continue;
      const key="starrudder.draft.v1."+JSON.stringify([location.pathname,id]);
      const candidates=Array.from(form.querySelectorAll<HTMLInputElement|HTMLTextAreaElement>("input[data-sr-draft],textarea[data-sr-draft]"));
      const eligible=(field:HTMLInputElement|HTMLTextAreaElement)=>field.form===form&&field.hasAttribute("data-sr-draft")&&field.name&&!field.readOnly&&!field.matches(":disabled")&&
        !field.hidden&&(!field.autocomplete||field.autocomplete==="on")&&
        (field.type==="text"||field.type==="textarea")&&!/password|passcode|secret|token|credit|card|cvc|cvv|otp|ssn|^pin$|^pw$/i.test(field.name);
      const fields=candidates.filter(eligible);
      if(!fields.length)continue;
      const bar=ui("div","display:flex;align-items:center;gap:6px;flex-wrap:wrap;color:inherit;font:500 13px system-ui");
      const status=ui("span","flex:1;min-width:76px");
      status.setAttribute("role","status");
      const restore=toolButton(zh?"恢复草稿":"Restore draft",zh?"恢复":"Restore","color:#211936;background:"+(demo?"var(--accent)":s.color)+";font-size:13px;padding:7px 12px");
      const discard=toolButton(zh?"丢弃草稿":"Discard draft",zh?"丢弃":"Discard","font-size:13px;text-decoration:underline");
      const reload=toolButton(zh?"模拟刷新":"Simulate reload",zh?"模拟刷新":"Reload","color:#211936;background:var(--accent);font-size:13px;padding:7px 12px");
      bar.append(status,restore,discard);if(demo)bar.append(reload);
      form.append(bar);
      let draft=new Map<string,string>(),pending=false;
      function display(){
        restore.hidden=!pending;discard.hidden=!draft.size;reload.hidden=pending||!draft.size;
        status.textContent=pending?(zh?"有可恢复的草稿":"Draft available"):draft.size?
          (demo?(zh?"已暂存":"Saved in demo"):(zh?"已保存到此浏览器":"Saved in this browser")):"";
      }
      function failed(){
        status.textContent=zh?"浏览器存储不可用":"Browser storage unavailable";
      }
      function clear(){
        try{if(!demo)localStorage.removeItem(key);}catch{failed();return;}
        pending=false;draft.clear();display();
      }
      function save(){
        if(pending)return;
        const values=fields.filter(eligible).filter(f=>f.value).map(f=>[f.name,f.value] as const);
        if(!values.length){clear();return;}
        try{
          if(!demo)localStorage.setItem(key,JSON.stringify(values));
          draft=new Map(values);display();
        }catch{failed();}
      }
      const controller=new AbortController();
      const options={signal:controller.signal};
      for(const field of fields)field.addEventListener("input",save,options);
      form.addEventListener("sr:submitted",clear,options);
      form.addEventListener("reset",e=>queueMicrotask(()=>{if(!e.defaultPrevented)clear();}),options);
      discard.onclick=clear;
      restore.onclick=()=>{
        for(const field of fields){
          if(!eligible(field)||field.value)continue;
          const value=draft.get(field.name);
          if(value!==undefined){
            field.value=value;
            field.dispatchEvent(new Event("input",{bubbles:true}));
          }
        }
        pending=false;save();
      };
      reload.onclick=()=>{fields[0].value="";pending=true;display();};
      display();
      if(demo)save();
      else try{
        const entries=JSON.parse(localStorage.getItem(key)??"[]");
        if(Array.isArray(entries))for(const pair of entries){
          if(Array.isArray(pair)&&typeof pair[0]==="string"&&typeof pair[1]==="string"&&fields.some(f=>eligible(f)&&f.name===pair[0]))
            draft.set(pair[0],pair[1]);
        }
        pending=!!draft.size;display();
      }catch{failed();}
      cleanups.push(()=>{controller.abort();bar.remove();});
    }
    return ()=>{for(const cleanup of cleanups)cleanup();};
  });
}
