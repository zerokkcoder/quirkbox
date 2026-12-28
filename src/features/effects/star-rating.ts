import { siteTool, toolButton, ui } from "./site-tool.ts";

export function starRating(){
  return siteTool((root,demo,zh,s,paused)=>{
    if(demo){
      root.style.cssText+=";box-sizing:border-box;padding:23px 10px;border-radius:22px;background:#20172d;color:white;text-align:center;box-shadow:0 16px 48px #17081c66";
      const field=ui("input","");
      field.type="number";field.min="1";field.max="5";field.value="4";field.dataset.srRating="";
      const title=zh?"这次体验如何？":"How was your visit?";
      field.setAttribute("aria-label",title);
      root.append(ui("div","margin-bottom:12px;font-size:20px;font-weight:650",title),field);
    }
    const cleanup:(()=>void)[]=[];
    for(const field of root.querySelectorAll<HTMLInputElement>('input[type="number"][data-sr-rating][min="1"][max="5"]')){
      if(field.hidden||field.step&&field.step!=="1")continue;
      const wrap=ui("span","display:inline-block;max-width:100%");
      const status=ui("span","display:block;margin-top:8px;color:#f9e4ce;font:600 15px system-ui");
      const stars:HTMLButtonElement[]=[];
      const accent=demo?"var(--accent)":s.color;
      const radio=ui("span","display:inline-flex;max-width:100%;direction:ltr");
      radio.setAttribute("role","radiogroup");
      radio.setAttribute("aria-label",field.getAttribute("aria-label")||field.labels?.[0]?.textContent?.trim()||(zh?"星级评分":"Star rating"));
      wrap.append(radio);
      field.after(wrap);
      if(demo)wrap.append(status);
      const error=ui("span","display:block;color:#b42318;font:500 14px system-ui");
      error.setAttribute("role","alert");wrap.append(error);
      field.hidden=true;
      function paint(value:number){
        stars.forEach((button,i)=>{button.style.color=i<value?accent:(demo?"#6e607e":"#abb3c2");});
        if(demo)status.textContent=value+" / 5";
      }
      function sync(){
        const n=field.valueAsNumber;
        if(field.validity.valid){radio.removeAttribute("aria-invalid");error.textContent="";}
        stars.forEach((button,i)=>{
          button.disabled=field.matches(":disabled");
          button.setAttribute("aria-checked",String(n===i+1));
          button.setAttribute("aria-disabled",String(field.readOnly||button.disabled));
          button.tabIndex=i===(Number.isInteger(n)&&n>=1&&n<=5?n-1:0)?0:-1;
        });
        paint(Number.isInteger(n)&&n>=1&&n<=5?n:0);
      }
      function select(i:number){
        if(field.readOnly||field.matches(":disabled"))return;
        stars[i].focus({preventScroll:true});
        if(field.valueAsNumber===i+1)return;
        field.valueAsNumber=i+1;
        field.dispatchEvent(new Event("input",{bubbles:true}));
        field.dispatchEvent(new Event("change",{bubbles:true}));
        sync();
        if(!paused())stars[i].animate([{scale:.85},{scale:1.15},{scale:1}],220);
      }
      for(let i=0;i<5;i++){
        const button=toolButton(zh?(i+1)+" 星":(i+1)+(i?" stars":" star"),"★","min-width:0;flex:1;padding:2px;font:normal "+(demo?"clamp(26px,10cqw,43px)":"32px")+"/1.25 system-ui;text-shadow:0 1px 2px #3b1f4430");
        button.setAttribute("role","radio");
        button.onclick=()=>select(i);
        button.onpointerenter=e=>{if(e.pointerType==="mouse"&&!field.readOnly&&!button.disabled)paint(i+1);};
        button.onkeydown=e=>{
          if(e.key==="ArrowRight"||e.key==="ArrowUp"){e.preventDefault();select((i+1)%5);}
          if(e.key==="ArrowLeft"||e.key==="ArrowDown"){e.preventDefault();select((i+4)%5);}
        };
        stars.push(button);radio.append(button);
      }
      radio.onpointerleave=sync;
      const form=field.form;
      const reset=()=>queueMicrotask(()=>{radio.removeAttribute("aria-invalid");error.textContent="";sync();});
      function invalid(e:Event){
        e.preventDefault();stars[0].focus();error.textContent=field.validationMessage;
        radio.setAttribute("aria-invalid","true");
      }
      const observer=new MutationObserver(sync);
      observer.observe(field,{attributes:true,attributeFilter:["disabled","readonly","value"]});
      field.addEventListener("input",sync);
      field.addEventListener("change",sync);
      field.addEventListener("invalid",invalid);
      form?.addEventListener("reset",reset);
      sync();
      cleanup.push(()=>{
        observer.disconnect();wrap.remove();field.hidden=false;
        field.removeEventListener("input",sync);field.removeEventListener("change",sync);
        field.removeEventListener("invalid",invalid);form?.removeEventListener("reset",reset);
      });
    }
    return ()=>{for(const remove of cleanup)remove();};
  });
}
