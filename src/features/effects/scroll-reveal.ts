import { siteTool, ui } from "./site-tool.ts";

export type CountSpec={prefix:string,suffix:string,target:number,grouped:boolean,decimals:number};

export function countSpec(text:string,value?:string):CountSpec|undefined{
  const match=/^(.*?)(-?\d[\d,]*(?:\.\d+)?)(.*)$/s.exec(text.trim());
  if(!match)return;
  const target=Number(value??match[2].replace(/,/g,""));
  if(!Number.isFinite(target))return;
  return {
    prefix:match[1],suffix:match[3],target,grouped:match[2].includes(","),
    decimals:match[2].includes(".")?match[2].split(".")[1].length:0,
  };
}

export function formatCount(spec:CountSpec,value:number){
  const fixed=Math.abs(value).toFixed(spec.decimals);
  const parts=fixed.split(".");let whole=parts[0];const fraction=parts[1];
  if(spec.grouped)whole=whole.replace(/\B(?=(\d{3})+(?!\d))/g,",");
  return spec.prefix+(value<0?"-":"")+whole+(spec.decimals?"."+fraction:"")+spec.suffix;
}

function restoreStyle(node:HTMLElement,value:string|null){
  if(value!==null){node.setAttribute("style",value);return;}
  node.removeAttribute("style");
  const empty=node.getAttributeNode("style");if(empty)node.removeAttributeNode(empty);
}

export function scrollReveal(){
  return siteTool((root,demo,zh,s,paused)=>{
    const accent=demo?"var(--accent)":s.color;
    let scroller:HTMLElement|undefined;
    if(demo){
      root.style.cssText+=";box-sizing:border-box;padding:9px;border-radius:20px;background:#f0eadf;box-shadow:0 18px 46px #111b2c55";
      scroller=ui("div","position:relative;height:218px;overflow:auto;scrollbar-width:none;-ms-overflow-style:none;overscroll-behavior:contain;border-radius:13px;background:#faf8f3;padding:18px 18px 100px;box-sizing:border-box;color:#20334b");
      scroller.tabIndex=0;scroller.setAttribute("aria-label",zh?"可滚动的滚动显现演示":"Scrollable scroll reveal preview");
      scroller.append(ui("h3","margin:0 0 6px;font:700 20px/1.2 Georgia,serif",zh?"向下滚动，内容依次出现":"Scroll down, content arrives"),
        ui("p","margin:0 0 13px;color:#667587;font:500 12px/1.45 system-ui",zh?"已经在视野里的内容保持原样，进入视野的卡片才会轻轻上移、淡入或放大。":"What is already on screen stays still. Cards animate only as they enter view."));
      const cards=zh?[
        ["清晰的标题","先把重点说清楚，再让页面在滚动时自然展开。"],
        ["一起出现的数字","真实内容始终存在，动画只是给读者多一个方向。","2,400+"],
        ["有节奏的卡片","卡片按先后顺序进入视野，减少突兀的跳动。"]
      ]:[
        ["A clear heading","Lead with the point, then let the page unfold as it scrolls."],
        ["Numbers arrive too","The real content is always present. Motion only gives it direction.","2,400+"],
        ["Cards with rhythm","Cards arrive one after another to soften abrupt movement."]
      ];
      cards.forEach(([title,copy,number],index)=>{
        const card=ui("div","margin-top:12px;padding:13px 14px;border:1px solid #dce3eb;border-radius:14px;background:#fff;box-shadow:0 7px 18px #26364a14");
        card.dataset.srReveal=["up","zoom","fade"][index];
        card.append(ui("strong","display:block;margin-bottom:4px;color:#20334b;font:700 14px/1.25 system-ui",title),ui("span","color:#667587;font:500 11.5px/1.4 system-ui",copy));
        if(number){
          const count=ui("strong","display:block;margin-top:8px;color:"+accent+";font:800 25px/1.1 Georgia,serif",number);
          count.dataset.srRevealCount=number.replace(/[^0-9.-]/g,"");card.append(count);
        }
        scroller!.append(card);
      });
      root.append(scroller);
    }
    if(paused())return ()=>{};
    const scope=demo?scroller!:root;
    const bounds=scroller?scroller.getBoundingClientRect():{top:0,bottom:innerHeight};
    const items=new Map<HTMLElement,{reveal:boolean,count?:{spec:CountSpec,original:string,style:string|null}}>();
    for(const node of Array.from(scope.querySelectorAll<HTMLElement>("[data-sr-reveal],[data-sr-reveal-count]"))){
      const rect=node.getBoundingClientRect();
      if(rect.bottom>bounds.top&&rect.top<bounds.bottom)continue;
      const reveal=node.hasAttribute("data-sr-reveal");
      let count:{spec:CountSpec,original:string,style:string|null}|undefined;
      if(node.hasAttribute("data-sr-reveal-count")){
        const original=node.textContent??"",spec=countSpec(original,node.dataset.srRevealCount);
        if(spec)count={spec,original,style:node.getAttribute("style")};
      }
      if(reveal||count)items.set(node,{reveal,count});
    }
    if(!items.size||typeof IntersectionObserver==="undefined")return ()=>{};
    const animations=new Set<Animation>();
    const countJobs=new Map<HTMLElement,{frame:number,timer:number,done:()=>void}>();
    function reveal(node:HTMLElement,delay:number){
      const type=node.dataset.srReveal||"up";
      const frames=type==="fade"?[{opacity:0},{opacity:1}]:
        type==="zoom"?[{opacity:0,transform:"scale(.92)"},{opacity:1,transform:"scale(1)"}]:
        type==="left"?[{opacity:0,transform:"translateX(-24px)"},{opacity:1,transform:"translateX(0)"}]:
        type==="right"?[{opacity:0,transform:"translateX(24px)"},{opacity:1,transform:"translateX(0)"}]:
        [{opacity:0,transform:"translateY(24px)"},{opacity:1,transform:"translateY(0)"}];
      const animation=node.animate(frames,{duration:Math.max(260,620-s.speed*4),delay,easing:"cubic-bezier(.2,.75,.2,1)",fill:"both"});
      animations.add(animation);
      const done=()=>{animations.delete(animation);animation.cancel();};
      animation.finished.then(done,done);
    }
    function count(node:HTMLElement,data:{spec:CountSpec,original:string,style:string|null},delay:number){
      let timer=0,frame=0;
      const finish=()=>{
        cancelAnimationFrame(frame);window.clearTimeout(timer);countJobs.delete(node);
        node.textContent=data.original;restoreStyle(node,data.style);
      };
      const step=(start:number)=>function tick(now:number){
        if(paused()){finish();return;}
        const progress=Math.min(1,(now-start)/850),eased=1-(1-progress)**3;
        node.textContent=formatCount(data.spec,data.spec.target*eased);
        if(progress<1)frame=requestAnimationFrame(tick);else finish();
      };
      timer=window.setTimeout(()=>{
        node.style.setProperty("font-variant-numeric","tabular-nums","important");
        frame=requestAnimationFrame(step(performance.now()));
      },delay);
      countJobs.set(node,{frame,timer,done:finish});
    }
    const stagger=Math.max(35,90-s.speed*1.6);
    const observer=new IntersectionObserver(entries=>{
      const hits=entries.filter(entry=>entry.isIntersecting).map(entry=>entry.target as HTMLElement)
        .sort((a,b)=>a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1);
      hits.forEach((node,index)=>{
        const data=items.get(node);if(!data)return;
        items.delete(node);observer.unobserve(node);
        const delay=Math.max(0,Number(node.dataset.srRevealDelay)||0)+index*stagger;
        if(data.reveal)reveal(node,delay);
        if(data.count)count(node,data.count,delay);
      });
    },{root:scroller??null,rootMargin:scroller?"0px":"0px 0px -8% 0px",threshold:.12});
    for(const node of items.keys())observer.observe(node);
    return ()=>{
      observer.disconnect();
      for(const animation of animations)animation.cancel();
      for(const job of countJobs.values())job.done();
    };
  });
}
