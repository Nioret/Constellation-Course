/* The legend, written in the sky: letters of thin starlight, see-through and uneven like the band behind them, crowded with stars, on lines that bend with the heavens and keep rippling.
   All lines gather at once. draw(t) paints the moment t. */
export function legend(cv,text,{scale=1,dpr=1,W=1700,H=330,seed=5,font='"GFS Didot CC",Didot,Georgia,serif',size=66,PAD=44,ls=.018,tint=null}={}){
  let s=seed;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
  const q=scale*dpr,w=cv.width=Math.round(W*q),h=cv.height=Math.round(H*q),g=cv.getContext('2d'),mk=(a=w,b=h)=>{const c=document.createElement('canvas');c.width=a;c.height=b;return c};
  const ink=mk(),a=ink.getContext('2d',{willReadFrequently:true});
  let F=size,rows;const mw=x=>a.measureText(x).width,ws=text.split(' ');
  for(;F>30;F-=1){a.font=`${F*q}px ${font}`;a.letterSpacing=`${F*q*ls}px`;const n=Math.floor((H-PAD*2)/(F*1.22)+.25),max=(W-150)*q;let ok=false;
    for(let m=mw(text)/n;m<=max;m+=8*q){rows=[];let r='';for(const x of ws){const t=r?r+' '+x:x;if(mw(t)>m&&r){rows.push(r);r=x}else r=t}rows.push(r);if(rows.length<=n&&Math.max(...rows.map(mw))<=max){ok=true;break}}if(ok)break}
  const lh=F*1.22*q,y0=h/2-(rows.length-1)*lh/2-6*q;a.textAlign='center';a.textBaseline='middle';a.fillStyle='#fff';rows.forEach((x,n)=>a.fillText(x,w/2,y0+n*lh));
  const wide=Math.max(...rows.map(mw)),D=a.getImageData(0,0,w,h).data,pts=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(D[(y*w+x)*4+3]>120)pts.push(x,y);
  // star dust that settles on the letters and stays there, twinkling
  const N=Math.min(4200,pts.length/2*.30|0),P=[];for(let n=0;n<N;n++){const k=(rnd()*pts.length/2|0)*2,x=pts[k]+(rnd()-.5)*1.6*q,y=pts[k+1]+(rnd()-.5)*1.6*q,an=rnd()*6.283,d=(60+rnd()*340)*q,z=rnd();P.push({x,y,ax:Math.cos(an)*d-70*q,ay:Math.sin(an)*d*.6-50*q,u:rnd()*.75+Math.abs(x-w/2)/wide*.5,r:(.42+z**6*1.25)*Math.max(.85,q*1.15),p:rnd()*6.283,v:.8+rnd()*2.6,c:rnd()<.10?'#ffdca0':rnd()<.38?'#b9dcff':'#fff',g:n<64})}
  // colour like the band of stars: cold blue through white to a little rose
  a.globalCompositeOperation='source-in';const gr=a.createLinearGradient(w/2-wide/2,0,w/2+wide/2,h*.4);(tint||[['0','#a9cfee'],['.3','#eef6fb'],['.55','#cfe2f2'],['.78','#f3e2e4'],['1','#b5d3ec']]).forEach(([o,c])=>gr.addColorStop(+o,c));a.fillStyle=gr;a.fillRect(0,0,w,h);
  const haze=mk(),z=haze.getContext('2d');z.filter=`blur(${7*q}px)`;z.drawImage(ink,0,0);z.filter=`blur(${2.2*q}px)`;z.globalAlpha=.8;z.drawImage(ink,0,0);
  const shade=mk(),sh=shade.getContext('2d');sh.filter=`blur(${10*q}px)`;sh.drawImage(ink,0,0);sh.filter='none';sh.globalCompositeOperation='source-in';sh.fillStyle='#030a12';sh.fillRect(0,0,w,h);
  // drifting unevenness: two soft noise sheets sliding past each other
  const nz=sd=>{const c=mk(256,64),x=c.getContext('2d'),im=x.createImageData(256,64);let r=sd;const rr=()=>(r=(r*16807)%2147483647)/2147483647,G=(nx,ny)=>{const v=Array.from({length:nx*ny},rr);return(u,k)=>{const X=u*nx,Y=k*(ny-1),i=X|0,j=Math.min(ny-2,Y|0),f=X-i,e=Y-j,F2=f*f*(3-2*f),E=e*e*(3-2*e),V=(m,n)=>v[(m%nx)+n*nx];return(V(i,j)*(1-F2)+V(i+1,j)*F2)*(1-E)+(V(i,j+1)*(1-F2)+V(i+1,j+1)*F2)*E}},A=G(9,3),B=G(21,5),C=G(47,9);for(let y=0;y<64;y++)for(let i=0;i<256;i++){const v=A(i/256,y/63)*.5+B(i/256,y/63)*.3+C(i/256,y/63)*.2;im.data[(y*256+i)*4+3]=Math.max(0,Math.min(255,(v-.27)*2.3*255))}x.putImageData(im,0,0);return c},n1=nz(11),n2=nz(77);
  const lay=mk(),L=lay.getContext('2d'),e=x=>x<0?0:x>1?1:x*x*(3-2*x);
  const bend=(x,t)=>{const u=(x-w/2)/(w/2);return(u*u*30-9)*q+Math.sin(x/(q*210)-t*.95)*5.2*q+Math.sin(x/(q*92)+t*.62)*1.9*q};
  const spark=(x,y,r)=>{g.beginPath();g.moveTo(x,y-r*4.4);g.lineTo(x+r*.42,y);g.lineTo(x,y+r*4.4);g.lineTo(x-r*.42,y);g.closePath();g.moveTo(x-r*4.4,y);g.lineTo(x,y+r*.42);g.lineTo(x+r*4.4,y);g.lineTo(x,y-r*.42);g.closePath();g.fill()};
  return Object.assign(t=>{g.globalAlpha=1;g.globalCompositeOperation='source-over';g.clearRect(0,0,w,h);if(t<=0)return;
    const k=e((t-.7)/1.3);
    if(k>0){L.globalCompositeOperation='source-over';L.globalAlpha=1;L.clearRect(0,0,w,h);L.globalAlpha=.85;L.drawImage(haze,0,0);L.globalAlpha=.62;L.drawImage(ink,0,0);
      // thin the light unevenly, but never enough to lose a word
      L.globalCompositeOperation='destination-out';L.globalAlpha=.46;const o1=(t*9*q)%w,o2=(t*5.5*q)%w;L.drawImage(n1,-o1,0,w,h);L.drawImage(n1,w-o1,0,w,h);L.globalAlpha=.34;L.drawImage(n2,o2-w,0,w,h);L.drawImage(n2,o2,0,w,h);
      if(k<1){const R=wide*.75,m=L.createRadialGradient(w/2,h/2,R*k*.7,w/2,h/2,R*(k*.7+.4));m.addColorStop(0,'#000');m.addColorStop(1,'#0000');L.globalCompositeOperation='destination-in';L.globalAlpha=1;L.fillStyle=m;L.fillRect(0,0,w,h)}
      const st=Math.max(2,Math.round(3*q));g.globalAlpha=.34*k;for(let x=0;x<w;x+=st)g.drawImage(shade,x,0,st,h,x,bend(x,t),st,h);g.globalAlpha=1;for(let x=0;x<w;x+=st)g.drawImage(lay,x,0,st,h,x,bend(x+st/2,t),st,h)}
    g.globalCompositeOperation='lighter';
    for(const p of P){const m=e((t-p.u*.9)/1.0),on=Math.min(1,t/.45);let al,x,y;if(m<1){al=on*(.3+.6*m);x=p.x+p.ax*(1-m)*(1-m*.3);y=p.y+p.ay*(1-m)-Math.sin(m*3.14)*18*q+bend(p.x,t)*m}else{x=p.x;y=p.y+bend(p.x,t);al=p.g?Math.max(0,Math.sin(t*p.v*.5+p.p*3))**5:.30+.70*Math.max(0,Math.sin(t*p.v+p.p))**2}
      if(al<.03)continue;g.globalAlpha=al;g.fillStyle=p.c;if(p.g&&m===1)spark(x,y,Math.max(1,q*1.35));else{g.beginPath();g.arc(x,y,p.r,0,6.283);g.fill()}}
    g.globalAlpha=1;g.globalCompositeOperation='source-over'},{size:F,rows})}
