(() => {
  const {art,serif,mono,layer,rect,dot,line,label,grainedPaper}=PocketDraw;
  const {clamp}=PocketModel;
  const ink='#232621',paper='#f4f0e5',red='#b84130',cx=464,uy=257,ly=349;
  const stock=layer(1280,720,c=>{
    rect(c,0,0,1280,720,paper);rect(c,891,0,389,720,red);
    grainedPaper(c,891,720,463,'#72664d11','#fffcf050',33000);
    c.save();c.translate(891,0);grainedPaper(c,389,720,192,'#e1a28122','#57251826',16000);c.restore();
    label(c,'一横之差',58,85,47,ink,{font:serif,weight:700});
    line(c,60,111,833,111,'#aaa496');
    for(const x of [204,464,724])for(const y of [151,590]){
      line(c,x-5,y,x+5,y,'#a59e8a');line(c,x,y-5,x,y+5,'#a59e8a');
    }
    c.save();c.setLineDash([3,7]);line(c,cx,146,cx,599,'#a59f8b');line(c,182,uy,746,uy,'#c7bda8');line(c,182,ly,746,ly,'#c7bda8');c.restore();
    line(c,60,626,833,626,'#aaa496');
    label(c,'横画长度',938,86,25,'#fff0d4',{font:serif,weight:700});
    line(c,938,111,1230,111,'#e6a98c');
    label(c,'上横',939,460,20,'#fce6cf');label(c,'下横',939,527,20,'#fce6cf');
    label(c,'短',63,674,18,'#766e60');label(c,'长',775,674,18,'#766e60');
  });
  function horizontal(c,w,y){
    c.fillStyle=ink;c.beginPath();c.moveTo(cx-w-3,y-10);c.lineTo(cx+w-17,y-11);
    c.lineTo(cx+w-9,y-17);c.lineTo(cx+w+4,y-7);c.lineTo(cx+w+1,y+11);
    c.lineTo(cx-w+1,y+11);c.closePath();c.fill();
  }
  function arm(c){
    c.fillStyle=ink;
    c.beginPath();c.moveTo(cx-16,162);c.lineTo(cx+18,159);c.lineTo(cx+15,549);
    c.lineTo(cx+3,583);c.lineTo(cx-13,570);c.closePath();c.fill();
    c.beginPath();c.moveTo(cx-9,345);c.lineTo(cx+4,357);
    c.bezierCurveTo(430,442,360,506,246,546);c.lineTo(231,537);
    c.bezierCurveTo(318,497,397,420,438,350);c.closePath();c.fill();
    c.beginPath();c.moveTo(cx+7,347);c.bezierCurveTo(527,416,600,481,700,516);
    c.lineTo(671,543);c.bezierCurveTo(584,496,513,435,cx-2,359);c.closePath();c.fill();
  }
  art.type=(c,s,t,ui={})=>{
    c.drawImage(stock,0,0);
    arm(c);horizontal(c,s.w1,uy);horizontal(c,s.w2,ly);
    const right=cx+s.w1+4;
    line(c,right+4,uy-10,right+4,uy-41,red,1);
    dot(c,right+4,uy-43,3.5,red);
    c.strokeStyle=red;c.lineWidth=1.8;c.strokeRect(right-4,uy-6,10,12);
    const onCritical=s.word==='等长';
    label(c,onCritical?'等长':s.word,936,onCritical?290:313,onCritical?78:150,'#fff1db',{font:serif,weight:700});
    label(c,onCritical?'两横相等':s.v<0?'尚未抵达':'抵达末端',940,366,26,'#ffe4c6',{font:serif});
    for(const [i,w] of [s.w1,s.w2].entries()){
      const y=483+i*67;
      line(c,940,y,1200,y,'#dd9179',2);
      line(c,940,y,940+260*w/217,y,'#ffe5ba',6);
    }
    line(c,126,669,746,669,'#bdb5a2',1.5);
    for(let k=0;k<=20;k++){
      const x=126+k*31;line(c,x,666,x,669+(k%5===0?9:4),'#979080');
    }
    const grip=126+(s.v+1)*310;
    rect(c,grip-3,654,6,30,red);
    if(ui.live&&ui.focused){c.strokeStyle=red;c.lineWidth=1;c.strokeRect(grip-7,649,14,40);}
  };
  window.PocketType={
    zone(x,y,w){
      if(x>=65&&x<=810&&y>=626&&y<=711)return 'ruler';
      if(Math.abs(y-uy)<=57&&Math.abs(x-(cx+w+4))<=73)return 'letter';
      return null;
    },
    value(x,zone){return clamp(zone==='ruler'?(x-126)/310-1:(x-cx-161)/60,-1,1);}
  };
})();
