/* All three studies are composed in a 1280 x 720 coordinate space. */
(() => {
  const M = StudyMotion;
  const sans = '"Inter","Arial","Noto Sans SC","Microsoft YaHei",sans-serif';
  const serif = '"Georgia","Noto Serif SC","SimSun",serif';
  const mono = '"IBM Plex Mono","Consolas","Microsoft YaHei",monospace';
  const ink = '#1d302a', faint = '#556558', orange = '#af3821';
  const load = src => new Promise((resolve, reject) => {
    const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error(src)); img.src = src;
  });
  const art = {};
  function text(c, str, x, y, size, color, family = sans, weight = 400, align = 'left') {
    c.save(); c.font = weight + ' ' + size + 'px ' + family; c.fillStyle = color;
    c.textBaseline = 'alphabetic'; c.textAlign = align; c.fillText(str, x, y); c.restore();
  }
  function line(c, ax, ay, bx, by, color, width = 1) {
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.strokeStyle = color; c.lineWidth = width; c.stroke();
  }
  function dot(c, x, y, radius, color) {
    c.fillStyle = color; c.beginPath(); c.arc(x,y,radius,0,Math.PI*2); c.fill();
  }
  function box(c,x,y,w,h,color) { c.fillStyle=color; c.fillRect(x,y,w,h); }
  function round(c,x,y,w,h,r,color) { c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill(); }
  function polygon(c,points,fill) {
    c.beginPath(); points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y)); c.closePath(); c.fillStyle=fill; c.fill();
  }
  function registration(c,x,y,color,r=8) {
    line(c,x-r-3,y,x+r+3,y,color,.9); line(c,x,y-r-3,x,y+r+3,color,.9);
    c.strokeStyle=color;c.lineWidth=.9;c.beginPath();c.arc(x,y,r*.62,0,Math.PI*2);c.stroke();
  }
  function canvas(w,h) { const el=document.createElement('canvas'); el.width=w;el.height=h; return el; }
  function paper() {
    const el=canvas(180,180), c=el.getContext('2d'), px=c.createImageData(el.width,el.height);
    let seed=91731;
    for(let i=0;i<px.data.length;i+=4) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const v=seed>>>24;
      px.data[i]=px.data[i+1]=px.data[i+2]=v<125?0:255; px.data[i+3]=(v%13);
    }
    c.putImageData(px,0,0);return el;
  }
  function texture(c,x,y,w,h) { c.fillStyle=c.createPattern(art.grain,'repeat');c.fillRect(x,y,w,h); }
  const ready=Promise.all([load('assets/relief.webp'), ...M.photoMeta.map(p=>load('assets/'+p[3]+'.jpg'))]).then(([map,...photos])=>{
    art.map=map; art.photos=photos; art.grain=paper();
    art.plates=StudyPrint.prepare();
  });
  function frame(c, name, en, mark, colors) {
    const [bg,fg,muted,rule]=colors;
    box(c,0,0,1280,720,bg);
    text(c,name,49,99,55,fg,serif,700);
    text(c,en,52,133,17,muted,mono);
    text(c,mark,1230,99,19,fg,mono,400,'right');
    line(c,50,149,1230,149,rule);
    line(c,50,632,1230,632,rule);
  }
  function mapProfile(c,p) {
    const x=878,y=374,w=324,h=115,b=y+h, point=M.terrainAt(p);
    const toY=z=>b-(z-1150)/1500*h, toX=v=>x+(v-M.A)/(M.B-M.A)*w;
    for(let z=1500;z<=2500;z+=500) {
      const yy=toY(z);c.setLineDash([2,5]);line(c,x,yy,x+w,yy,'#abb2a2');c.setLineDash([]);
    }
    c.beginPath();c.moveTo(x,b);
    for(let i=M.A;i<=M.B;i+=3) c.lineTo(toX(i),toY(M.terrainAt(i).z));
    c.lineTo(x+w,b);c.closePath();c.fillStyle='#c7d2b6';c.fill();
    c.beginPath();
    for(let i=M.A;i<=M.B;i+=3) i===M.A?c.moveTo(toX(i),toY(M.terrainAt(i).z)):c.lineTo(toX(i),toY(M.terrainAt(i).z));
    c.strokeStyle=ink;c.lineWidth=1.6;c.stroke();
    const xx=toX(M.limit(p,M.A,M.B)),yy=toY(point.z);
    line(c,xx,y-2,xx,b,orange,1.2);dot(c,xx,yy,5,'#f1f0df');dot(c,xx,yy,3.3,orange);
    text(c,'0 km',x,b+22,15,faint,mono);text(c,'14.7 km',x+w,b+22,15,faint,mono,400,'right');
  }
  function ridge(c,t,model) {
    const p=model.at(t), h=M.terrainAt(p), mx=48,my=169,w=772,mh=427,mid=mx+w/2, sy=mh/480;
    frame(c,'山脊走读','RIDGELINE   /   TERRAIN TRANSECT','地形剖面  A—B',['#f2f1e5',ink,faint,'#a9b1a3']);
    c.save(); c.beginPath();c.rect(mx,my,w,mh);c.clip();
    const mapLeft=mid-p;
    c.drawImage(art.map,mapLeft,my,2304,mh);
    if(mapLeft>mx)c.drawImage(art.map,0,0,1,480,mx,my,mapLeft-mx+1,mh);
    if(mapLeft+2304<mx+w)c.drawImage(art.map,2303,0,1,480,mapLeft+2303,my,mx+w-mapLeft-2303,mh);
    for(let x=0;x<2304;x+=100) {
      const xx=mid+x-p;if(xx<mx||xx>mx+w)continue;
      line(c,xx,my,xx,my+mh,'rgba(55,78,63,.18)');
      for(let j=0;j<5;j++) line(c,xx-3,my+48+j*78,xx+3,my+48+j*78,'#72836b');
    }
    for(let j=0;j<5;j++)line(c,mx,my+48+j*78,mx+w,my+48+j*78,'rgba(55,78,63,.14)');
    const start=Math.floor(Math.max(M.A,p-w/2-2)),end=Math.ceil(Math.min(M.B,p+w/2+2));
    const route=new Path2D();for(let x=start;x<=end;x+=2) { const yy=my+M.terrainAt(x).y*sy; x===start?route.moveTo(mid+x-p,yy):route.lineTo(mid+x-p,yy); }
    c.lineJoin='round';c.strokeStyle='#f8edc9';c.lineWidth=6;c.stroke(route);c.strokeStyle='#a5442d';c.lineWidth=2.2;c.stroke(route);
    M.stations.forEach((s,i)=>{
      const x=mid+s-p, y=my+M.terrainAt(s).y*sy;
      if(x<mx-17||x>mx+w+17) return;
      dot(c,x,y,4.2,'#5d402d');dot(c,x,y,2.3,'#f6eecf');
      if(Math.abs(s-p)>48) { const label=i===0?'A':i===7?'B':String(i+1).padStart(2,'0');
        round(c,x-12,y+10,24,18,2,'rgba(250,245,219,.90)');text(c,label,x,y+24,13,'#403f2b',mono,600,'center'); }
    });
    const yy=my+h.y*sy;
    c.setLineDash([4,6]);line(c,mid,my,mid,my+mh,'rgba(39,54,42,.65)');c.setLineDash([]);
    c.strokeStyle='#f9f4d8';c.lineWidth=3;c.beginPath();c.arc(mid,yy,13,0,Math.PI*2);c.stroke();
    c.strokeStyle=orange;c.lineWidth=2;c.stroke();dot(c,mid,yy,4,orange);
    round(c,mx+16,my+15,108,39,2,'rgba(247,245,222,.95)');
    polygon(c,[[mx+28,my+43],[mx+34,my+23],[mx+40,my+43],[mx+34,my+39]],ink);
    text(c,'N  /  北',mx+47,my+41,16,ink,mono,600);
    c.restore();
    text(c,'采样点海拔',878,216,23,ink,sans,600);
    text(c,String(Math.round(h.z)).replace(/\B(?=(\d{3})+(?!\d))/g,','),873,308,84,ink,mono,600);
    text(c,'m',1200,304,30,faint,serif,400,'right');
    line(c,878,332,1202,332,'#a9b1a3');text(c,'沿线高程',878,361,19,ink,sans,600);
    mapProfile(c,p);
    text(c,'沿线距离',878,572,18,faint);text(c,M.km(M.limit(p,M.A,M.B)).toFixed(2)+' km',1201,575,26,ink,mono,600,'right');
    line(c,52,671,87,671,orange,3);text(c,'采样路线',99,678,18,ink);
    text(c,'等高距 40 m',236,678,17,faint,mono);
    text(c,'合成地形',1228,678,18,faint,sans,400,'right');
  }
  function photo(c,i,pose) {
    const [mission,title,year]=M.photoMeta[i], img=art.photos[i];
    c.save();c.translate(pose.x,pose.y);c.rotate(pose.angle);c.scale(pose.scale,pose.scale);
    c.shadowColor='rgba(0,0,0,.5)';c.shadowBlur=13;c.shadowOffsetY=7;
    box(c,-102,-119,204,237,'#eae9df');c.shadowColor='transparent';
    box(c,-95,-112,190,182,'#0e1011');
    const scale=Math.min(190/img.width,182/img.height), iw=img.width*scale,ih=img.height*scale;
    c.drawImage(img,-iw/2,-112+(182-ih)/2,iw,ih);
    text(c,title,-91,95,19,'#182021',sans,650);
    text(c,year,91,95,15,'#3b4746',mono,400,'right');
    text(c,'AS '+mission+'  /  NASA',-90,109,10,'#566360',mono);
    c.restore();
  }
  function archive(c,t,model) {
    const fg='#eeeee6', grey='#bbc2bc', rule='#535b58', green='#add2b7';
    frame(c,'阿波罗底片','APOLLO   /   CONTACT SHEET','1968 — 1972',['#1c2324',fg,grey,rule]);
    box(c,47,181,763,363,'#2a3333');
    for(let row=0;row<2;row++) for(let x=60;x<804;x+=31)round(c,x,190+row*334,14,7,2,'#131a1b');
    c.save();c.setLineDash([3,6]);
    for(let i=0;i<3;i++){ c.strokeStyle='#56605d';c.strokeRect(61+i*247,245,204,235); }
    c.restore();
    text(c,'接触印相',50,596,19,grey);text(c,'待选  '+(3-model.order.length)+' / 3',811,596,18,grey,mono,400,'right');
    // A stationary rear and foreground sleeve share one mouth; the photo travels between them.
    polygon(c,[[900,528],[900,299],[930,267],[1185,267],[1213,295],[1213,525]],'#698e7f');
    polygon(c,[[909,516],[909,304],[933,277],[1180,277],[1205,301],[1205,516]],'#32483f');
    const poses=M.photoMeta.map((_,i)=>model.pose(t,i));
    // Moving prints stay above shelf neighbours. At the sleeve they stay behind its lip.
    const ids=[0,1,2].sort((a,b)=>{
      const moving=i=>poses[i].f>.015&&poses[i].f<.98?1:0;
      return moving(a)-moving(b)||model.order.indexOf(a)-model.order.indexOf(b)||a-b;});
    ids.forEach(i=>photo(c,i,poses[i]));
    polygon(c,[[888,345],[943,345],[960,361],[1221,361],[1210,534],[1199,545],[904,545]],'#b7cfaf');
    c.save();c.clip();texture(c,888,345,334,201);c.restore();
    line(c,891,348,942,348,'#e2ecd3',2);line(c,961,364,1218,364,'#e2ecd3',2);
    line(c,905,537,1205,537,'#849e85',1);
    text(c,'LUNAR ARCHIVE',925,403,15,'#385046',mono,600);
    text(c,'档案袋',922,459,46,'#1d382d',serif,700);
    text(c,'APOLLO FILM',926,510,16,'#3e5345',mono);
    const inPocket=poses.filter(p=>p.f>=.9).length;
    text(c,String(inPocket).padStart(2,'0'),1186,508,36,'#274135',mono,600,'right');
    line(c,909,562,1204,562,rule);
    const active=model.order.length>0;
    c.save();c.filter='invert(1)';c.globalAlpha=active?.89:.51;c.drawImage(art.undo,945,583,26,26);c.restore();
    text(c,'撤回上一张',987,605,21,active?fg:'#8e9995',sans,550);
    text(c,'影像来源  NASA',50,678,18,grey);text(c,'APOLLO 08  /  11  /  17',1230,678,17,grey,mono,400,'right');
  }
  function press(c,t,m) {
    const deep='#203633', muted='#506561', pink='#ab294d', paperColor='#fff9e8';
    frame(c,'潮汐套印','TIDE PRESS   /   TWO-COLOUR EDITION','双版套色',['#e9eee8',deep,muted,'#aab7af']);
    const dt=m.struck===null?-1:t-m.struck, amount=dt<0?0:m.reduce?1:M.inputEase(dt/.32);
    const dip=dt<0||m.reduce?0:Math.exp(-Math.max(dt,0)*20)*Math.sin(Math.max(dt,0)*30)*3.1;
    c.save();c.translate(0,dip);
    c.shadowColor='rgba(27,49,43,.16)';c.shadowOffsetY=5;c.shadowBlur=12;
    box(c,55,166,702,444,paperColor);c.shadowColor='transparent';
    const x=85,y=190; c.drawImage(art.plates.base,x,y);
    if(amount>0) {
      c.save();c.globalCompositeOperation='multiply';c.beginPath();
      // Cylindrical pressure travels down the sheet as the second ink transfers.
      c.rect(x,y,640,Math.ceil(313*amount)); c.clip();c.drawImage(art.plates.red,x,y);c.restore();
    }
    registration(c,74,180,'#39746c');registration(c,739,510,'#39746c');
    line(c,85,523,725,523,'#254d48',1);
    text(c,'Tide',83,584,68,'#164b4b',serif,700);
    text(c,'潮汐版画',242,578,26,'#225955',serif,600);
    text(c,'木刻风格套色习作',723,579,17,'#365753',sans,400,'right');
    texture(c,56,166,700,444);c.restore();
    const lev=m.level(t), label=m.struck!==null?'已套印':m.start!==null?'持续施压':t-m.cancelAt<.65?'已松开':'等待套印';
    text(c,'油墨',829,216,22,deep,sans,600);
    box(c,830,239,26,26,'#137479');text(c,'青版',873,260,22,deep);text(c,'已上色',1201,260,18,muted,sans,400,'right');
    box(c,830,284,26,26,'#cc5270');text(c,'胭脂版',873,305,22,deep);text(c,m.struck!==null?'已上色':'待套印',1201,305,18,m.struck!==null?pink:muted,sans,400,'right');
    line(c,829,332,1201,332,'#aab7af');
    text(c,label,830,372,22,deep,sans,600);
    text(c,(lev*M.HOLD).toFixed(2),826,440,72,deep,mono,600);
    text(c,'/ 1.20 s',1201,434,23,muted,mono,400,'right');
    const by=465+(m.start===null?0:2);
    round(c,829,by,373,65,4,'#284541');
    c.save();c.beginPath();c.roundRect(829,by,373,65,4);c.clip();
    box(c,829,by,lev*373,65,'#8d2543');c.restore();
    text(c,m.struck===null?'按住套印':'套印完成',1016,by+42,24,'#fcf6e9',sans,650,'center');
    if(m.struck!==null) {c.drawImage(art.restart,957,560,22,22);text(c,'重新印制',993,579,18,deep);}
    text(c,'一版青色，一版胭脂',51,678,18,muted);
    text(c,'水性油墨  /  双版套色',1230,678,17,muted,sans,400,'right');
  }
  function pointer(c,p,contact) {
    if(!p)return;c.save();c.translate(p.x,p.y);const size=contact ? .86 : 1;c.scale(size,size);
    const path=new Path2D('M 0 0 L 4 27 L 11 19 L 17 30 L 22 27 L 16 16 L 27 15 Z');
    c.shadowColor='rgba(0,0,0,.32)';c.shadowBlur=4;c.shadowOffsetY=2;c.fillStyle='#fcfaf4';c.fill(path);c.shadowColor='transparent';c.lineJoin='round';c.strokeStyle='#20312d';c.lineWidth=1.8;c.stroke(path);c.restore();
  }
  const iconReady=Promise.all([load('assets/undo-2.svg'),load('assets/rotate-ccw.svg')]).then(([a,b])=>{art.undo=a;art.restart=b;});
  function draw(c,key,t,model,p) {
    c.save();c.setTransform(1,0,0,1,0,0);({ridge,archive,press}[key])(c,t,model);
    let contact=false;
    if(key==='ridge') contact=!!model.grip;
    if(key==='press') contact=model.start!==null;
    if(key==='archive'&&p) contact=M.tracks.archive.events.some(([at])=>t>=at&&t<at+.085);
    pointer(c,p,contact);c.restore();
  }
  window.StudyArt={ready:Promise.all([ready,iconReady]),draw};
})();
