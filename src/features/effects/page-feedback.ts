import { siteTool, toolButton, ui } from "./site-tool.ts";

export function pageFeedback(){
  return siteTool((root,demo,zh,s,paused)=>{
    const form=demo?ui("form","margin:0"):root.querySelector<HTMLFormElement>("form[data-sr-feedback]");
    if(!form||(!demo&&form.method!=="post"))return ()=>{};
    if(demo)root.append(form);
    const accent=demo?"var(--accent)":s.color;
    const card=ui("div","box-sizing:border-box;max-width:430px;margin:auto;padding:18px;border-radius:20px;box-shadow:0 16px 46px #071c3144;background:#f9fffc;color:#132e34;text-align:center;font:500 14px/1.35 system-ui");
    const title=ui("strong","display:block;font-size:clamp(17px,4.8cqw,21px)",zh?"这个页面对你有帮助吗？":"Was this page helpful?");
    const row=ui("div","display:flex;gap:10px;justify-content:center;margin:12px auto");
    const yes=toolButton(zh?"有帮助":"Yes",zh?"👍  有帮助":"👍  Yes","padding:10px 16px;background:"+accent);
    const no=toolButton(zh?"没有帮助":"No",zh?"👎  没有帮助":"👎  No","padding:10px 16px;background:#e6efef");
    const value=ui("input","");
    value.type="hidden";value.name="helpful";
    const details=ui("div","");
    const comment=ui("textarea","display:block;width:100%;height:54px;padding:8px 10px;resize:none;box-sizing:border-box;background:#fff;color:#132e34;font:14px system-ui;border:1px solid #b6c9ca;border-radius:9px");
    comment.name="comment";comment.maxLength=1000;
    comment.placeholder=zh?"还缺少哪些信息？（选填）":"What was missing? (optional)";
    comment.setAttribute("aria-label",comment.placeholder);
    const submit=toolButton(zh?"提交反馈":"Send feedback",zh?"提交反馈":"Send feedback","background:"+accent+";margin-top:8px;padding:7px 14px");
    submit.type="submit";
    const note=ui("div","font-size:13px;color:#485e62",zh?"演示不会提交数据":"Demo only · No data sent");
    const again=toolButton(zh?"再试一次":"Try again",zh?"再试一次":"Try again","background:"+accent+";margin-top:12px");
    row.append(yes,no);details.append(comment,submit);card.append(title,row,value,details);
    if(demo)card.append(note);
    form.append(card);
    function expand(open:boolean){
      details.hidden=!open;comment.disabled=!open;
      no.setAttribute("aria-expanded",String(open));
      value.value=open?"no":"yes";
      if(open){
        if(!paused())details.animate([{opacity:0,translate:"0 -5px"},{opacity:1,translate:"0 0"}],180);
        comment.focus({preventScroll:true});
      }
    }
    expand(false);
    no.onclick=()=>expand(details.hidden);
    yes.onclick=()=>{expand(false);form.requestSubmit();};
    if(demo){
      form.onsubmit=e=>{
        e.preventDefault();comment.value="";
        const result=ui("strong","display:block;font-size:20px",zh?"感谢反馈":"Thanks for your feedback");
        result.setAttribute("role","status");
        card.replaceChildren(result,note,again);again.focus({preventScroll:true});
      };
      again.onclick=()=>{card.replaceChildren(title,row,value,details,note);expand(false);yes.focus({preventScroll:true});};
    }
    return ()=>card.remove();
  });
}
