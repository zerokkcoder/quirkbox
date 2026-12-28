import { siteTool, toolButton, ui } from "./site-tool.ts";

export function sectionDots(){
  return siteTool((root,demo,zh,s,paused)=>{
    const viewport=demo?ui("div","height:210px;overflow:auto;overscroll-behavior:contain;scroll-snap-type:y mandatory;scrollbar-width:none;border-radius:20px;box-shadow:0 18px 44px #17103255"):null;
    if(viewport){
      const names=zh?["日出","午后","夜幕"]:["Sunrise","Afternoon","Nightfall"];
      names.forEach((name,i)=>{
        const scene=ui("div","position:relative;height:100%;overflow:hidden;scroll-snap-align:start;background:linear-gradient("+["#b9618e,#ffa875,#ffd698","#3589b6,#91dfd1,#ffeeac","#191943,#554889,#ce82ad"][i]+")");
        scene.dataset.srSection=name;
        scene.append(ui("span","position:absolute;left:55%;top:18%;width:70px;height:70px;border-radius:50%;background:#fff4bd;box-shadow:0 0 0 12px #fff8c42e,0 0 0 24px #fff8c41c"));
        ["#71385c","#422d53","#231e42"].forEach((color,j)=>{
          scene.append(ui("div","position:absolute;inset:0;background:"+color+";clip-path:polygon(0 "+(24+j*19)+"%,25% "+(50+j*14)+"%,44% "+(34+j*24)+"%,65% "+(60+j*11)+"%,100% "+(20+j*20)+"%,100% 100%,0 100%)"));
        });
        scene.append(ui("div","position:absolute;bottom:15%;left:7%;font:700 clamp(24px,8cqw,38px)/1 Georgia,serif;color:white",name));
        viewport.append(scene);
      });
      root.append(viewport);
    }
    const sections=Array.from(root.querySelectorAll<HTMLElement>("[data-sr-section]")).filter(el=>el.dataset.srSection!.trim());
    if(sections.length<2)return ()=>{};
    const nav=ui("nav","position:"+(demo?"absolute;max-height:90%":"fixed;max-height:85dvh;z-index:2147483000")+";top:50%;transform:translateY(-50%);right:12px;padding:5px 2px;border-radius:24px;background:#17182adb;color:white;box-shadow:0 4px 16px #0e16302b;overflow:auto;scrollbar-width:none");
    nav.setAttribute("aria-label",zh?"分区导航":"Section navigation");
    const hint=ui("div","display:none;position:"+(demo?"absolute":"fixed;z-index:2147483000")+";pointer-events:none;transform:translateY(-50%);right:60px;padding:6px 11px;background:#15182e;color:white;border-radius:8px;max-width:55%;overflow-wrap:anywhere;font:600 13px system-ui");
    root.append(nav,hint);
    const buttons=sections.map(section=>{
      const name=section.dataset.srSection!.trim();
      const button=toolButton(name,"○","display:block;font-size:20px;padding:0");
      const reveal=()=>{
        hint.textContent=name;hint.style.display="block";
        hint.style.top=button.getBoundingClientRect().top+button.offsetHeight/2-(demo?root.getBoundingClientRect().top:0)+"px";
      };
      const hide=()=>{hint.style.display="none";};
      button.onpointerenter=button.onfocus=reveal;
      button.onpointerleave=button.onblur=hide;
      button.onclick=()=>{
        hide();
        const behavior=paused()?"instant":"smooth";
        if(viewport)viewport.scrollTo({top:section.offsetTop,behavior});
        else section.scrollIntoView({block:"start",behavior});
      };
      nav.append(button);return button;
    });
    let current=-1;
    function update(){
      const height=viewport?.clientHeight??innerHeight;
      const middle=(viewport?.getBoundingClientRect().top??0)+height*.45;
      let active=0;
      sections.forEach((section,i)=>{if(section.getBoundingClientRect().top<=middle)active=i;});
      const scroller=viewport||document.scrollingElement;
      if(scroller&&scroller.scrollTop>0&&scroller.scrollTop+height>=scroller.scrollHeight-1)active=sections.length-1;
      if(active===current)return;
      current=active;
      buttons.forEach((button,i)=>{
        button.textContent=i===active?"●":"○";
        button.style.color=i===active?(demo?"var(--accent)":s.color):"#fff";
        button.setAttribute("aria-current",i===active?"location":"false");
      });
      if(!nav.matches(":focus-within"))nav.scrollTop=buttons[active].offsetTop-nav.clientHeight/2+16;
    }
    const scroller=viewport||window;
    scroller.addEventListener("scroll",update,{passive:true});
    window.addEventListener("resize",update);update();
    return ()=>{
      scroller.removeEventListener("scroll",update);
      window.removeEventListener("resize",update);
      nav.remove();hint.remove();
    };
  });
}
