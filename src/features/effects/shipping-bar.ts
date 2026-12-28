import { siteTool, ui } from "./site-tool.ts";

export function shippingAmounts(limit?:string,total?:string){
  if(!limit||!total||!/^\d+$/.test(limit)||!/^\d+$/.test(total))return;
  const goal=Number(limit),cart=Number(total);
  if(!Number.isSafeInteger(goal)||!goal||!Number.isSafeInteger(cart))return;
  return {remaining:Math.max(0,goal-cart),progress:Math.min(1,cart/goal)};
}

export function shippingBar(){
  return siteTool((root,demo,zh,s,paused)=>{
    const target=demo?root:root.querySelector<HTMLElement>("[data-sr-shipping]");
    if(!target)return ()=>{};
    const card=ui("div","box-sizing:border-box;max-width:430px;background:#103338;color:#fff;border-radius:20px;padding:21px 22px;box-shadow:0 15px 44px #061b2844;margin:auto;font:500 14px/1.4 system-ui");
    const label=ui("div","font-size:19px;font-weight:700;overflow-wrap:anywhere");
    label.setAttribute("role","status");
    const total=ui("div","color:#d9f1e8;font-variant-numeric:tabular-nums");
    const track=ui("div","background:#ffffff26;border-radius:20px;margin:15px 0 10px;height:11px;overflow:hidden");
    const fill=ui("div","height:100%;border-radius:20px;transform-origin:left;background:"+(demo?"var(--accent)":s.color));
    track.append(fill);card.append(label,track,total);
    const slider=ui("input","display:block;box-sizing:border-box;margin:18px 0 0;width:100%;cursor:pointer;accent-color:var(--accent)");
    if(demo){
      slider.type="range";slider.max="6500";slider.step="100";slider.value="3200";
      slider.setAttribute("aria-label",zh?"购物车金额":"Cart total");
      card.append(slider);
    }
    const update=()=>{
      const limit=demo?"5000":target.dataset.srShipping;
      const amount=demo?slider.value:target.dataset.srCart;
      const currency=demo?(zh?"CNY":"USD"):target.dataset.srCurrency;
      const values=shippingAmounts(limit,amount);
      if(!values||!currency||!Intl.supportedValuesOf("currency").includes(currency)){
        card.remove();return;
      }
      const fmt=new Intl.NumberFormat(zh?"zh-CN":"en-US",{style:"currency",currency});
      const unit=10**(fmt.resolvedOptions().maximumFractionDigits??2);
      const price=(n:number)=>fmt.format(n/unit);
      label.textContent=values.remaining?(zh?"再购 "+price(values.remaining)+" 即可免邮":price(values.remaining)+" away from free shipping"):(zh?"已达到免邮门槛":"Free shipping unlocked");
      total.textContent=(zh?"购物车  ":"Cart  ")+price(Number(amount))+" / "+price(Number(limit));
      slider.setAttribute("aria-valuetext",price(Number(amount)));
      fill.style.transition=paused()?"none":"transform 280ms ease-out";
      fill.style.transform="scaleX("+values.progress+")";
      if(!card.isConnected)target.append(card);
    };
    const observer=new MutationObserver(update);
    if(demo)slider.oninput=update;
    else observer.observe(target,{attributes:true,attributeFilter:["data-sr-shipping","data-sr-cart","data-sr-currency"]});
    update();
    return ()=>{observer.disconnect();card.remove();};
  });
}
