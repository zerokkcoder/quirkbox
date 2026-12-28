import { siteTool, toolButton, ui } from "./site-tool.ts";

export function ageGate(){
  return siteTool((root,demo,zh,s,paused)=>{
    const target=demo?root:root.querySelector<HTMLElement>("[data-sr-age][hidden]");
    const age=demo?"18":target?.dataset.srAge;
    if(!target||!age||!/^[1-9]\d?$/.test(age))return ()=>{};
    const key="starrudder.age.v1."+age;
    const card=ui("div","box-sizing:border-box;max-width:380px;margin:auto;padding:20px;text-align:center;background:#fbf8ff;color:#2d2146;border-radius:22px;box-shadow:0 14px 44px #140e2c44;font:600 15px/1.35 system-ui");
    const badge=ui("div","display:grid;place-items:center;margin:auto;width:58px;height:58px;border-radius:50%;font:800 21px system-ui;background:"+(demo?"var(--accent)":s.color),age+"+");
    const question=zh?"你已年满 "+age+" 周岁吗？":"Are you "+age+" or older?";
    const text=ui("div","margin:12px 0;font-size:19px",question);
    text.setAttribute("role","status");
    const choices=ui("div","display:flex;justify-content:center;gap:10px");
    const yes=toolButton(zh?"已满":"Yes",zh?"已满":"Yes","background:#382456;color:white;min-width:76px;padding:10px");
    const no=toolButton(zh?"未满":"No",zh?"未满":"No","background:#ece6f6;min-width:76px;padding:10px");
    const reset=toolButton(zh?"重新确认":"Start over",zh?"重新确认":"Start over","background:#ece6f6;padding:10px 16px");
    choices.append(yes,no);
    card.append(badge,text,choices);
    function result(allowed:boolean){
      text.textContent=allowed?(zh?"已确认，可以继续":"Confirmed · You can continue"):(zh?"未达到年龄要求":"Age requirement not met");
      choices.replaceWith(reset);
      reset.focus({preventScroll:true});
      if(!paused())text.animate([{opacity:.35},{opacity:1}],200);
    }
    reset.onclick=()=>{
      text.textContent=question;reset.replaceWith(choices);yes.focus({preventScroll:true});
    };
    no.onclick=()=>result(false);
    yes.onclick=()=>{
      if(demo){result(true);return;}
      try{sessionStorage.setItem(key,"yes");}catch{}
      target.hidden=false;card.remove();
    };
    if(demo)root.append(card);
    else{
      let allowed=false;
      try{allowed=sessionStorage.getItem(key)==="yes";}catch{}
      if(allowed)target.hidden=false;
      else target.before(card);
    }
    return ()=>{card.remove();if(!demo)target.hidden=true;};
  });
}
