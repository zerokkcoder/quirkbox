import { siteTool, toolButton, ui } from "./site-tool.ts";

export function faqAccordion(){
  return siteTool((root,demo,zh,s,paused)=>{
    if(demo){
      root.style.cssText+=";background:#fbffff;padding:9px 18px;border-radius:20px;box-shadow:0 14px 46px #101a3744";
      const questions=zh?[["什么时候可以入住？","下午三点起，钥匙在前台领取。"],["有早餐吗？","每天早上七点到十点供应。"],["能带宠物吗？","花园小屋欢迎宠物入住。"]]:
        [["When is check-in?","Pick up your key from 3 pm."],["Is breakfast included?","Yes, from 7 to 10 am daily."],["Are pets welcome?","Yes, in our garden cabins."]];
      for(const [q,a] of questions)root.append(ui("h3","margin:0",q),ui("div","padding:0 6px 12px;color:#445c6a",a));
    }
    const cleanup:(()=>void)[]=[];
    for(const group of demo?[root]:root.querySelectorAll("[data-sr-faq]")){
      const buttons:HTMLButtonElement[]=[];
      let collapse:(()=>void)|undefined;
      for(const heading of group.querySelectorAll<HTMLElement>(":scope > :is(h2,h3,h4)")){
        const answer=heading.nextElementSibling;
        const text=heading.textContent?.trim();
        if(!(answer instanceof HTMLElement)||answer.hidden||answer.matches("h1,h2,h3,h4,h5,h6")||!text||heading.childElementCount)continue;
        const id=answer.id;
        if(!id)answer.id="sr-faq-"+Math.random().toString(36).slice(2);
        const button=toolButton(text,"","display:flex;width:100%;justify-content:space-between;align-items:center;text-align:start;gap:8px;padding:10px 6px;overflow-wrap:anywhere");
        const icon=ui("span","display:grid;place-items:center;flex:none;width:26px;height:26px;border-radius:50%;color:#113539;background:"+(demo?"var(--accent)":s.color),"+");
        icon.setAttribute("aria-hidden","true");
        const nodes=Array.from(heading.childNodes);
        button.append(...nodes,icon);heading.append(button);
        button.setAttribute("aria-controls",answer.id);
        const set=(open:boolean)=>{
          answer.toggleAttribute("hidden",!open);
          button.setAttribute("aria-expanded",String(open));
          icon.textContent=open?"−":"+";
          if(open&&!paused())answer.animate([{opacity:.35},{opacity:1}],180);
        };
        const index=buttons.length;
        buttons.push(button);
        set(false);
        button.onclick=()=>{
          const open=answer.hidden;
          collapse?.();
          if(open)set(true);
          collapse=open?()=>set(false):undefined;
        };
        button.onkeydown=e=>{
          const last=buttons.length-1;
          const next=e.key==="ArrowDown"?(index+1)%buttons.length:e.key==="ArrowUp"?(index+last)%buttons.length:e.key==="Home"?0:e.key==="End"?last:-1;
          if(next>=0){e.preventDefault();buttons[next].focus();}
        };
        cleanup.push(()=>{
          button.replaceWith(...nodes);answer.hidden=false;
          if(!id)answer.removeAttribute("id");
        });
      }
      if(demo)buttons[0]?.click();
    }
    return ()=>{for(const remove of cleanup)remove();};
  });
}
