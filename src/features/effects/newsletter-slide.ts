import { siteTool, toolButton, ui } from "./site-tool.ts";

export function newsletterSlide(){
  return siteTool((root,demo,zh,s,paused)=>{
    const key="starrudder.newsletter.dismissed";
    if(!demo)try{if(sessionStorage.getItem(key))return ()=>{};}catch{}
    const source=demo?ui("form","margin:0"):root.querySelector<HTMLFormElement>("form[data-sr-newsletter][hidden]");
    if(!source)return ()=>{};
    const form=source;
    const accent=demo?"var(--accent)":s.color;
    const card=ui("aside","box-sizing:border-box;border-radius:20px;box-shadow:0 16px 46px #05142744;background:#112e37;color:white;padding:16px 20px 20px;overflow-wrap:anywhere;font:500 14px/1.4 system-ui;"+(demo?"max-width:370px;margin:auto":"position:fixed;right:12px;bottom:max(12px,env(safe-area-inset-bottom));width:min(370px,100% - 24px);max-height:65dvh;overflow:auto;z-index:2147483000"));
    card.setAttribute("aria-label",zh?"邮件订阅":"Newsletter");
    const top=ui("div","display:flex;justify-content:space-between;align-items:center;margin-bottom:8px");
    const close=toolButton(zh?"关闭":"Dismiss","×","border-radius:50%;background:#ffffff18;font-size:19px");
    top.append(ui("span","font-size:26px;color:"+accent,"✉"),close);card.append(top);
    const again=toolButton(zh?"重新显示":"Show again",zh?"重新显示":"Show again","display:block;margin:auto;background:white;padding:10px 18px");
    if(demo){
      const email=ui("input","width:100%;min-width:0;box-sizing:border-box;font:14px system-ui;background:white;color:#102838;border:0;border-radius:10px;padding:11px");
      email.type="email";email.placeholder="you@example.com";email.required=true;email.autocomplete="off";
      email.setAttribute("aria-label",zh?"邮箱":"Email");
      const submit=toolButton(zh?"试用订阅":"Try signup",zh?"试用订阅":"Try signup","background:"+accent+";color:#102838;padding:10px 13px;flex:none");
      submit.type="submit";
      const row=ui("div","display:flex;gap:6px");
      row.append(email,submit);
      const note=ui("div","font-size:13px;margin:5px 0 14px;color:#c8e6df",zh?"演示不会发送邮件":"Demo only · No email sent");
      note.setAttribute("role","status");
      form.append(ui("strong","font:700 23px Georgia,serif",zh?"山野周刊":"The trail letter"),note,row);
      form.onsubmit=e=>{e.preventDefault();email.value="";note.textContent=zh?"演示完成，未发送邮件":"Demo complete · Nothing sent";};
    }
    const marker=document.createComment("sr-newsletter");
    function remove(){
      if(marker.parentNode){form.hidden=true;marker.replaceWith(form);}
      card.remove();
    }
    function show(){
      window.removeEventListener("scroll",check);
      if(!demo)form.before(marker);
      form.hidden=false;card.append(form);root.append(card);
      if(!paused())card.animate([{opacity:0,translate:"0 24px"},{opacity:1,translate:"0 0"}],320);
    }
    function check(){
      const travel=document.documentElement.scrollHeight-innerHeight;
      if(travel>0&&scrollY>=travel/3)show();
    }
    close.onclick=()=>{
      remove();
      if(demo){root.append(again);again.focus();}
      else try{sessionStorage.setItem(key,"1");}catch{}
    };
    again.onclick=()=>{again.remove();show();close.focus();};
    if(demo)show();
    else{window.addEventListener("scroll",check,{passive:true});check();}
    return ()=>{window.removeEventListener("scroll",check);remove();again.remove();};
  });
}
