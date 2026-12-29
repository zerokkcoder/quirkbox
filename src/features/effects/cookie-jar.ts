import { siteTool, toolButton, ui } from "./site-tool.ts";

export type CookieConsent={analytics:boolean,embeds:boolean,marketing:boolean};
type Gtag=(...args:unknown[])=>void;
type ConsentWindow=Window&{dataLayer?:unknown[],gtag?:Gtag,__srCookieDefault?:boolean};

const emptyConsent:CookieConsent={analytics:false,embeds:false,marketing:false};
const storageKey="starrudder-cookie-consent-v1";

export function parseConsent(raw:string|null):CookieConsent|undefined{
  if(!raw)return;
  try{
    const value=JSON.parse(raw) as Partial<CookieConsent>;
    if(["analytics","embeds","marketing"].every(key=>typeof value[key as keyof CookieConsent]==="boolean")){
      return {analytics:value.analytics!,embeds:value.embeds!,marketing:value.marketing!};
    }
  }catch{}
  return;
}

export function googleConsent(value:CookieConsent){
  return {
    analytics_storage:value.analytics?"granted":"denied",
    ad_storage:value.marketing?"granted":"denied",
    ad_user_data:value.marketing?"granted":"denied",
    ad_personalization:value.marketing?"granted":"denied",
    functionality_storage:value.embeds?"granted":"denied",
    security_storage:"granted",
  };
}

function jar() {
  const root=ui("div","position:relative;width:58px;height:66px;flex:none;filter:drop-shadow(0 6px 10px #5d402326)");
  root.setAttribute("aria-hidden","true");
  root.append(ui("span","position:absolute;left:10px;top:0;width:38px;height:9px;border-radius:6px;background:#d2a657;box-shadow:inset 0 -2px 0 #9d743b"));
  const body=ui("div","position:absolute;left:4px;top:8px;width:50px;height:56px;box-sizing:border-box;overflow:hidden;border:3px solid #d6af69;border-top-width:0;border-radius:7px 7px 18px 18px;background:linear-gradient(100deg,#fffdf3,#fff5db)");
  const positions=["left:5px;bottom:5px","left:25px;bottom:5px","left:15px;bottom:22px"];
  const cookies=positions.map(position=>{
    const cookie=ui("span","position:absolute;"+position+";width:14px;height:14px;border-radius:50%;background:radial-gradient(circle at 30% 30%,#9e632f 0 1.4px,transparent 1.8px),radial-gradient(circle at 68% 64%,#9e632f 0 1.4px,transparent 1.8px),#dda15a;box-shadow:inset -2px -2px 0 #b87a39");
    cookie.dataset.srCookieCookie="";
    cookie.hidden=true;body.append(cookie);return cookie;
  });
  root.append(body);return {root,cookies};
}

export function cookieJar(){
  return siteTool((root,demo,zh,s,paused)=>{
    const accent=demo?"var(--accent)":s.color;
    const labels=zh?{
      title:"要用可选 Cookie 吗？",
      copy:"分析、嵌入内容和营销脚本只会在你同意后运行。拒绝与全部接受一样简单，也可以随时重新选择。",
      accept:"全部接受",reject:"拒绝可选",customize:"自定义",save:"保存选择",
      necessary:"必要存储保持开启",analytics:"分析统计",embeds:"嵌入内容",marketing:"营销广告",
      close:"关闭 Cookie 设置",settings:"Cookie 设置"
    }:{
      title:"A few optional cookies?",
      copy:"Analytics, embedded content and marketing scripts run only after you agree. Rejecting is as easy as accepting, and you can change your mind at any time.",
      accept:"Accept all",reject:"Reject optional",customize:"Customize",save:"Save choices",
      necessary:"Strictly necessary storage stays on",analytics:"Analytics",embeds:"Embedded content",marketing:"Marketing",
      close:"Close cookie settings",settings:"Cookie settings"
    };
    const setJar=(inside:{root:HTMLElement,cookies:HTMLElement[]},count:number,animate:boolean,badge?:HTMLElement)=>{
      inside.cookies.forEach((cookie,index)=>{
        const show=index<count;
        const wasHidden=cookie.hidden;
        if(show){
          cookie.hidden=false;
          if(wasHidden&&animate&&!paused())cookie.animate([{opacity:0,transform:"translateY(7px) scale(.65)"},{opacity:1,transform:"translateY(0) scale(1)"}],{duration:230,easing:"cubic-bezier(.2,.8,.2,1)"});
        }else cookie.hidden=true;
      });
      if(badge){badge.hidden=count===0;badge.textContent=String(count);}
    };
    if(demo){
      root.style.cssText+=";display:grid;grid-template-columns:58px minmax(0,1fr);align-items:center;gap:10px;box-sizing:border-box;padding:12px;border-radius:20px;background:#fff8e8;color:#24354b;border:1px solid #eadfc8;box-shadow:0 18px 46px #17202f55;font:500 12px/1.45 system-ui";
      const visual=jar(),text=ui("div","min-width:0");
      text.append(ui("strong","display:block;margin-bottom:5px;color:#25364b;font:700 16px/1.2 Georgia,serif",labels.title),ui("span","color:#5f6d7c",labels.copy));
      const actions=ui("div","grid-column:1 / -1;display:flex;gap:6px;flex-wrap:nowrap");
      const reject=toolButton(labels.reject,labels.reject,"flex:1;min-width:104px;padding:9px 10px;border:1px solid #c9bca7;border-radius:10px;background:#fff;color:#24354b;font-size:12px");
      const accept=toolButton(labels.accept,labels.accept,"flex:1;min-width:104px;padding:9px 10px;border:1px solid "+accent+";border-radius:10px;background:"+accent+";color:#17263a;font-size:12px");
      reject.dataset.srCookieAction="reject";accept.dataset.srCookieAction="accept";
      actions.append(reject,accept);root.append(visual.root,text,actions);
      let chosen=0;
      reject.onclick=()=>{chosen=0;setJar(visual,chosen,true);};
      accept.onclick=()=>{chosen=3;setJar(visual,chosen,true);};
      return ()=>{accept.onclick=null;reject.onclick=null;};
    }
    let saved=parseConsent((()=>{try{return localStorage.getItem(storageKey);}catch{return null;}})());
    let consent:CookieConsent=saved?{...saved}:{...emptyConsent};
    let draft:CookieConsent={...consent},settingsOpen=false,bannerVisible=!saved;
    const host=ui("div","position:fixed;inset:0;pointer-events:none;z-index:2147483004");
    host.dataset.srCookieRoot="";
    const shadow=host.attachShadow({mode:"open"});
    const banner=ui("section","position:fixed;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);box-sizing:border-box;width:min(680px,calc(100vw - 24px));display:flex;gap:13px;align-items:center;flex-wrap:wrap;padding:14px 15px;border:1px solid #e5d9c1;border-radius:18px;background:#fffaf0;color:#203149;box-shadow:0 18px 55px #06102766;font:500 13px/1.45 system-ui;pointer-events:auto;z-index:1");
    banner.dataset.srCookieBanner="";banner.setAttribute("role","region");banner.setAttribute("aria-label",zh?"Cookie 选择":"Cookie choices");
    const visual=jar(),text=ui("div","flex:1;min-width:160px");
    text.append(ui("strong","display:block;margin-bottom:4px;color:#203149;font:700 16px/1.2 Georgia,serif",labels.title),ui("span","color:#586a7d",labels.copy));
    const actions=ui("div","display:flex;align-items:center;gap:7px;flex:1 1 230px;flex-wrap:wrap");
    const reject=toolButton(labels.reject,labels.reject,"flex:1;min-width:108px;padding:9px 10px;border:1px solid #c8bca8;border-radius:10px;background:#fff;color:#203149;font-size:12.5px");
    const accept=toolButton(labels.accept,labels.accept,"flex:1;min-width:108px;padding:9px 10px;border:1px solid "+accent+";border-radius:10px;background:"+accent+";color:#17263a;font-size:12.5px");
    const customize=toolButton(labels.customize,labels.customize,"padding:8px 9px;border:0;border-radius:9px;background:transparent;color:#36516d;text-decoration:underline;text-underline-offset:3px;font-size:12px");
    const close=toolButton(labels.close,"×","width:32px;height:32px;padding:4px;border-radius:50%;background:#efe5d3;color:#3e4e60;font-size:19px");
    reject.dataset.srCookieAction="reject";accept.dataset.srCookieAction="accept";customize.dataset.srCookieAction="customize";close.dataset.srCookieAction="close";
    customize.setAttribute("aria-expanded","false");
    actions.append(reject,accept,customize,close);banner.append(visual.root,text,actions);
    const settings=ui("div","display:none;flex-basis:100%;gap:7px;padding-top:10px;border-top:1px solid #ded3bf");
    settings.append(ui("div","color:#6b756f;font:600 11px/1.3 system-ui",labels.necessary));
    const inputs=new Map<keyof CookieConsent,HTMLInputElement>();
    for(const key of ["analytics","embeds","marketing"] as const){
      const label=ui("label","display:flex;align-items:center;gap:8px;cursor:pointer;color:#26394e;font:600 12.5px/1.3 system-ui");
      const input=document.createElement("input");input.type="checkbox";input.name="sr-cookie-"+key;input.checked=draft[key];
      input.addEventListener("change",()=>{draft={...draft,[key]:input.checked};setJar(visual,count(draft),true,badge);});
      inputs.set(key,input);label.append(input,ui("span","",labels[key]));settings.append(label);
    }
    const save=toolButton(labels.save,labels.save,"width:100%;margin-top:3px;padding:8px 12px;border-radius:9px;background:"+accent+";color:#17263a;font-size:12.5px");
    save.dataset.srCookieAction="save";
    settings.append(save);banner.append(settings);
    const launcher=toolButton(labels.settings,"●","position:fixed;right:16px;bottom:max(16px,env(safe-area-inset-bottom));width:42px;height:42px;border-radius:50%;background:#26364a;color:#e4b268;font-size:22px;box-shadow:0 9px 24px #07152866;pointer-events:auto;z-index:1");
    launcher.dataset.srCookieLauncher="";
    const badge=ui("span","position:absolute;top:-3px;right:-3px;display:grid;place-items:center;min-width:17px;height:17px;padding:0 4px;box-sizing:border-box;border-radius:999px;background:"+accent+";color:#17263a;font:800 10px/1 system-ui", "");
    badge.hidden=true;launcher.append(badge);shadow.append(banner,launcher);document.documentElement.append(host);
    function count(value:CookieConsent){return Number(value.analytics)+Number(value.embeds)+Number(value.marketing);}
    const win=window as ConsentWindow;
    if(!win.dataLayer)win.dataLayer=[];
    if(typeof win.gtag!=="function"){
      const layer=win.dataLayer;
      // Google gtag queue entries use an Arguments object.
      // eslint-disable-next-line prefer-rest-params
      win.gtag=function(){layer.push(arguments);} as Gtag;
    }
    if(!win.__srCookieDefault){
      win.__srCookieDefault=true;
      win.gtag("consent","default",googleConsent(emptyConsent));
    }
    function updateConsentMode(){win.gtag?.("consent","update",googleConsent(consent));}
    function runScripts(){
      for(const script of Array.from(document.querySelectorAll<HTMLScriptElement>('script[type="text/plain"][data-sr-consent]'))){
        const category=script.dataset.srConsent as keyof CookieConsent;
        if(!(["analytics","embeds","marketing"] as const).includes(category)||!consent[category]||script.dataset.srConsentLoaded==="true")continue;
        const replacement=document.createElement("script");
        for(const name of script.getAttributeNames()){
          if(["type","data-sr-consent","data-sr-consent-loaded","data-sr-type"].includes(name))continue;
          replacement.setAttribute(name,script.getAttribute(name)??"");
        }
        replacement.type=script.dataset.srType==="module"?"module":"text/javascript";
        replacement.async=false;
        if(!script.getAttribute("src"))replacement.text=script.textContent??"";
        script.dataset.srConsentLoaded="true";script.after(replacement);
      }
    }
    function paint(animate=false){
      banner.style.display=bannerVisible?"flex":"none";
      launcher.style.display=bannerVisible?"none":"block";
      settings.style.display=settingsOpen?"grid":"none";
      customize.setAttribute("aria-expanded",String(settingsOpen));
      close.style.display=saved?"block":"none";
      for(const [key,input] of inputs)input.checked=draft[key];
      setJar(visual,count(settingsOpen?draft:consent),animate,badge);
    }
    function complete(next:CookieConsent,animate=true){
      consent={...next};draft={...next};saved={...next};settingsOpen=false;bannerVisible=false;
      try{localStorage.setItem(storageKey,JSON.stringify({...consent,ts:Date.now()}));}catch{}
      updateConsentMode();runScripts();paint(animate);
    }
    reject.onclick=()=>complete(emptyConsent);
    accept.onclick=()=>complete({analytics:true,embeds:true,marketing:true});
    save.onclick=()=>complete(draft);
    customize.onclick=()=>{draft={...consent};settingsOpen=!settingsOpen;bannerVisible=true;paint(false);if(settingsOpen)queueMicrotask(()=>inputs.get("analytics")?.focus());};
    close.onclick=()=>{bannerVisible=false;settingsOpen=false;draft={...consent};paint(false);launcher.focus();};
    launcher.onclick=()=>{bannerVisible=true;settingsOpen=true;draft={...consent};paint(false);queueMicrotask(()=>inputs.get("analytics")?.focus());};
    function escape(event:KeyboardEvent){if(event.key==="Escape"&&bannerVisible&&settingsOpen&&saved){bannerVisible=false;settingsOpen=false;draft={...consent};paint(false);launcher.focus();}}
    document.addEventListener("keydown",escape);
    if(saved){updateConsentMode();runScripts();}
    paint(false);
    return ()=>{
      document.removeEventListener("keydown",escape);
      host.remove();reject.onclick=null;accept.onclick=null;save.onclick=null;customize.onclick=null;close.onclick=null;launcher.onclick=null;
    };
  });
}
