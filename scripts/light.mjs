// light of the hour, laid live over a night video. No sun, no glow: the whole gloom darkens, pales and changes colour.
// lift: how far the gloom pales (0..1), dark: how far it sinks (0..1), hue: its colour
export function paint(root,{lift,dark,hue:[r,g,b]}){
  const L=root.children,c=(k,a)=>`rgba(${r*k|0},${g*k|0},${b*k|0},${a})`,set=(i,bg,o,m,mask='none')=>{const s=L[i].style;s.display=o>.004?'':'none';s.background=bg;s.opacity=o;s.mixBlendMode=m;s.maskImage=mask;s.maskComposite='intersect'};
  // the ship keeps its own lantern light
  const ship='radial-gradient(ellipse 7.5% 19% at 50% 80%,rgba(0,0,0,.58) 0,rgba(0,0,0,.66) 40%,rgba(0,0,0,.9) 74%,#000 100%)';
  // overhead the Antikythera holds the night open; the edge is soft and wide
  const hole='radial-gradient(ellipse 40% 50% at 50% 10%,rgba(0,0,0,.10) 0,rgba(0,0,0,.26) 40%,rgba(0,0,0,.72) 78%,#000 100%)';
  set(0,`linear-gradient(${c(.80,1)} 0%,${c(1,1)} 55%,${c(1.02,1)} 82%,${c(.86,1)} 100%)`,.80*lift,'color',hole+','+ship);      // colour of the hour over everything
  set(1,`linear-gradient(${c(.62,1)} 0%,${c(.80,1)} 50%,${c(.86,1)} 80%,${c(.70,1)} 100%)`,.62*lift,'screen',hole+','+ship);       // the pall itself, even from sky to sea
  set(2,`linear-gradient(#4a4a4a 0%,#585858 50%,#5c5c5c 80%,#4c4c4c 100%)`,.50*lift,'color-dodge',hole+','+ship);                     // fog keeps its shape as it pales
  set(3,`linear-gradient(#101c30,#16243a 60%,#0c1626)`,dark,'multiply',ship);                                                     // deep night
  }
// the hours of the Forgotten Sea: one slow, even change. Darkest at midnight, palest at noon, the same small step every hour.
// morning leans cold blue, evening leans purple, noon is grey. rise and set can come from SmallTime.
const mix=(a,b,u)=>a.map((c,i)=>c+(b[i]-c)*u),cl=x=>x<0?0:x>1?1:x;
const LUT=[0, 0.098, 0.199, 0.302, 0.374, 0.441, 0.516, 0.645, 0.771, 0.889, 1];                       // even brightness -> place on the way from night to noon
const place=(p,tone)=>({lift:.70*cl((p-.30)/.70)**1.15,dark:.64*(1-cl(p/.52))**1.1,hue:tone});
export function light(h,rise=6,set=18){h=((h%24)+24)%24;const noon=(rise+set)/2,day=set-rise,x=((h-noon+36)%24)-12,a=Math.abs(x);
  let y=a<=day/2?1-.5*a/(day/2):.5*(1-(a-day/2)/(12-day/2));                                   // 1 noon, .5 rise and set, 0 midnight, in straight lines
  y=y+.045*Math.sin(2*Math.PI*(y-.5))*-1*0+ (y<.08?(.08-y)**2*3:y>.92?-((y-.92)**2)*3:0);         // only the very ends are rounded
  const i=Math.min(9,y*10|0),p=LUT[i]+(LUT[i+1]-LUT[i])*(y*10-i),side=Math.sin(Math.PI*Math.min(1,a/12));
  return place(p,mix([128,128,134],x<0?[100,130,148]:[136,104,126],side))}
