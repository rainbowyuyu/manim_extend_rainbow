(() => {
  const {tau,serif,mono,art,rng,layer,rect,dot,line,label,vignette,wash,grainedPaper}=PocketDraw;
  const {sun:{x:sx,y:sy,r},moonR,clamp,ease}=PocketModel;
  function mountains(c,base,amp,ink,seed) {
    const noise=rng(seed); let wander=0;
    c.beginPath(); c.moveTo(0,720);
    for(let x=0;x<=1285;x+=5){
      wander=.78*wander+(noise()-.5)*7;
      const y=base+amp*(.46*Math.sin(x/107+seed)+.27*Math.sin(x/43)+.24*Math.sin(x/235-.8))+wander;
      c.lineTo(x,y);
    }
    c.lineTo(1285,720); c.closePath(); c.fillStyle=ink; c.fill();
  }
  const sky=layer(1280,720,c=>{
    rect(c,0,0,1280,720,wash(c,80,32,990,720,[[0,'#101c32'],[.50,'#34455b'],[.79,'#857268'],[1,'#d5a276']]));
    rect(c,340,40,940,590,vignette(c,sx,sy,14,455,[[0,'rgba(255,206,144,.48)'],[.47,'rgba(255,204,144,.13)'],[1,'rgba(255,212,159,0)']]));
    grainedPaper(c,1280,720,91,'#e7d7bd0e','#111b2b15',31200);
  });
  const night=layer(1280,720,c=>{
    rect(c,0,0,1280,720,wash(c,0,0,920,720,[[0,'#071021'],[.60,'#172637'],[.83,'#464655'],[1,'#c58664']]));
    const random=rng(342);
    for(let i=0;i<390;i++){
      const x=random()*1280,y=random()*605,a=(.2+.65*random())*(1-y/740);
      dot(c,x,y,random()**3*1.26+.32,'rgba(219,237,247,'+a+')');
    }
    grainedPaper(c,1280,720,305,'#d9dfdc0e','#080d1617',21000);
  });
  const horizon=layer(1280,720,c=>{
    mountains(c,610,62,'#585c65',4); mountains(c,634,55,'#373f4a',22);
    mountains(c,670,62,'#242e39',54); mountains(c,697,49,'#17212e',80);
  });
  const surface=layer(256,256,c=>{
    c.beginPath();c.arc(128,128,r,0,tau);c.clip();
    rect(c,4,4,248,248,vignette(c,114,106,4,152,[[0,'#fff4c7'],[.68,'#ffe4a0'],[1,'#f3aa60']]));
    const random=rng(413);
    for(let i=0;i<11700;i++){
      const x=random()*256,y=random()*256;
      rect(c,x,y,.5+random()*2,.7,random()<.48?'#ad622315':'#fffbea28');
    }
    for(const [x,y,s] of [[89,118,1.8],[91.8,119,1],[161,146,1.9],[158,145,1.2],[150,99,.7]]){
      dot(c,x,y,s*2,'#edbc7955');dot(c,x,y,s,'#94683f');
    }
  });
  const corona=layer(710,710,c=>{
    const o=355,random=rng(62758);
    rect(c,0,0,710,710,vignette(c,o,o,120,338,[[0,'#fffdeb'],[.038,'#fff6deed'],[.16,'#e3e6dba1'],[.42,'#a8bcca3b'],[1,'#8ea7bf00']]));
    for(let i=0;i<2450;i++){
      const a=random()*tau,shape=.5+.5*Math.cos(2*a-.45);
      const length=24+100*shape+random()*(47+69*shape)+13*Math.sin(7*a);
      const bend=.035*Math.sin(a*4)+.07*Math.sin(8*a+.3),s=126+random()*4;
      c.beginPath();c.moveTo(o+s*Math.cos(a),o+s*Math.sin(a));
      c.quadraticCurveTo(o+(s+length*.35)*Math.cos(a+bend),o+(s+length*.35)*Math.sin(a+bend),
        o+(s+length)*Math.cos(a+1.7*bend),o+(s+length)*Math.sin(a+1.7*bend));
      c.strokeStyle='rgba(240,240,224,'+(.014+random()*.042)+')';c.lineWidth=.35+random()*.6;c.stroke();
    }
    for(const a of [.83,2.18,2.25,4.49]){
      c.beginPath();c.arc(o+129*Math.cos(a),o+129*Math.sin(a),3.1,a-1.4,a+1.3);
      c.strokeStyle='#ffc7b4';c.lineWidth=2.2;c.stroke();
    }
  });
  art.eclipse=(c,s,t,ui={})=>{
    const dark=ease(clamp((s.covered-.44)/.56)), veil=ease(clamp((s.covered-.991)/.009));
    c.drawImage(sky,0,0); c.save();c.globalAlpha=dark;c.drawImage(night,0,0);c.restore();
    if(veil>0){c.save();c.globalAlpha=veil;c.drawImage(corona,sx-355,sy-355);c.restore();}
    c.drawImage(surface,sx-128,sy-128);
    c.save();
    if(!s.total){
      c.beginPath();c.arc(sx,sy,r,0,tau);c.strokeStyle='rgba(255,241,202,'+(.52*(1-veil))+')';c.lineWidth=2;c.stroke();
    }
    dot(c,s.x,s.y,moonR,wash(c,s.x-70,s.y-120,s.x+95,s.y+140,[[0,'#141f2e'],[1,'#09121f']]));
    c.restore();
    if(!s.total&&s.covered>.92){
      const bead=ease(clamp((s.covered-.92)/.065))*ease(clamp((s.d-(moonR-r))/5));
      const x=sx+r*(sx-s.x)/s.d,y=sy+r*(sy-s.y)/s.d;
      c.save();c.globalAlpha=bead;
      rect(c,x-25,y-25,50,50,vignette(c,x,y,1,25,[[0,'#fff4d5'],[.18,'#fff3cedf'],[.43,'#fce4ad71'],[1,'#e8d2bd00']]));
      c.restore();
    }
    c.drawImage(horizon,0,0);
    label(c,'天文手记   /   几何示意',62,64,18,'#e2d5c1');
    label(c,'追一场',58,264,69,'#fff3db',{font:serif});
    label(c,'日全食',56,364,98,'#fff3db',{font:serif,weight:700});
    line(c,64,419,263,419,'#f5dfb379');
    label(c,'太阳被遮面积',64,452,18,'#eaddcd');
    const percentage=s.total?'100.0':(Math.min(99.9,s.covered*100)).toFixed(1);
    label(c,percentage+'%',61,509,44,'#fff1d9',{font:mono});
    label(c,s.phase,65,548,22,'#e2c49b',{font:serif});
    if(ui.live && ui.focused){
      c.beginPath();c.arc(s.x,s.y,moonR+9,-.26,.26);c.arc(s.x,s.y,moonR+9,Math.PI-.26,Math.PI+.26);
      c.strokeStyle='#ebd0a8';c.lineWidth=1.2;c.stroke();
    }
  };
})();
