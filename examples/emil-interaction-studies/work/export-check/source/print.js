/* Two original ink separations. Each impression shares the same registration. */
(() => {
  const W=640,H=312,teal='#196b70',dark='#15575d',foam='#fbf5df',red='#cc536e';
  function layer(){const el=document.createElement('canvas');el.width=W;el.height=H;return el;}
  function path(c,d,fill,stroke,width=1) {
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p);}
  }
  function grain(c,color,seed,n) {
    let state=seed;
    function rnd(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;}
    c.fillStyle=color;
    for(let i=0;i<n;i++){ const x=rnd()*W,y=rnd()*H,r=.2+rnd()*.85; c.fillRect(x,y,r*1.7,r); }
  }
  // Centreline of the curling crest. Width increases toward the lip.
  const wave='M-8 250 C72 231 115 213 149 166 C180 121 210 81 254 64 C287 51 332 50 357 64 C384 78 394 104 384 126 C376 144 355 151 343 143 C334 137 340 124 346 118 C327 117 308 131 297 151 C270 199 308 229 359 246 C427 268 485 243 542 225 C590 210 625 213 654 219 L654 320 L-8 320 Z';
  function makeBase() {
    const el=layer(),c=el.getContext('2d');c.fillStyle='#f4efd9';c.fillRect(0,0,W,H);
    // Distant strips of water leave a quiet sky behind the large foreground wave.
    path(c,'M0 249 Q90 219 170 235 T345 234 Q419 220 469 205 T600 194 Q620 191 640 195 L640 312 H0Z','#9cbcb0');
    c.save();c.beginPath();c.rect(0,187,W,125);c.clip();
    for(let i=0;i<17;i++){const y=211+i*6;
      path(c,'M-8 '+(y+15)+' Q80 '+(y-9)+' 157 '+y+' T317 '+y+' Q395 '+(y-3)+' 474 '+(y-14)+' T654 '+(y-21),null,'#6b9d95',.9);}
    c.restore();
    path(c,wave,teal,dark,1.4);
    c.save();c.clip(new Path2D(wave));c.lineCap='round';
    for(let i=0;i<32;i++) {
      const v=i/31, x=i*3.6, yy=i*3.15;
      const d='M'+(-105+x)+' '+(280+yy)+' C'+(29+x)+' '+(265+yy*.28)+' '+(91+x*.5)+' '+(221+yy*.77)+' '+(143+x*.67)+' '+(166+yy*.67)+
      ' C'+(187+x*.34)+' '+(103+yy*.58)+' '+(256+x*.07)+' '+(46+yy*.39)+' '+(315+x*.38)+' '+(61+yy*.47)+
      ' C'+(355+x*.39)+' '+(65+yy*.51)+' '+(393-x*.22)+' '+(99+yy*.33)+' '+(364-x*.14)+' '+(129+yy*.28);
      path(c,d,null,i%5===0?'#f4ebcc':i%3===0?'#a2c0a6':'#c2ceaa',i%6===0?2.6:.65+(1-v)*.48);
    }
    for(let i=0;i<15;i++){
      const y=232+i*7;
      path(c,'M202 '+(y-41)+' C250 '+(y-39)+' 285 '+(y+11)+' 360 '+(y+21)+' S517 '+(y-18)+' 660 '+(y-19),null,i%4===0?foam:'#77aaa0',i%4===0?2:1);
    }
    grain(c,'rgba(239,239,203,.47)',92,6900);c.restore();
    // Gouged white foam breaks into irregular fingers across the lip.
    path(c,'M169 142 Q201 85 252 64 Q309 36 356 61 Q385 73 395 100 L382 91 L389 109 L376 100 L379 116 Q373 115 366 103 L370 121 L361 113 L360 128 L352 116 Q339 106 323 112 Q312 115 298 122 Q315 106 336 102 Q311 96 287 106 Q267 115 247 132 Q258 114 279 99 Q258 101 232 120 Q228 123 221 128 Q229 117 233 111 Q201 124 169 155 Z',foam);
    for(let i=0;i<15;i++){
      const x=211+i*11,y=99-48*Math.sin((i+1)/16*Math.PI);
      path(c,'M'+x+' '+y+' q-1 -9 6 -13 q-3 6 -1 10 q3 -7 7 -8 q-5 7 -4 11 Z',foam);
    }
    for(let i=0;i<31;i++){
      const a=i*2.39996, v=(Math.sin(31.7*i+2)*431.13)%1;
      const x=310+94*Math.cos(a)*(.39+.58*Math.abs(v));
      const y=43+.0046*(x-307)**2+v*(8+10*Math.sin(a)**2);
      c.fillStyle=i%3===0?dark:'#78a399';c.beginPath();c.ellipse(x,y,i%4===0?1.8:1.05,.9,-.5,0,2*Math.PI);c.fill();
    }
    grain(c,'rgba(38,66,59,.13)',133,5300);return el;
  }
  function makeRed(){
    const el=layer(),c=el.getContext('2d');c.save();
    c.beginPath();c.arc(481,91,55,0,Math.PI*2);c.clip();
    c.fillStyle=red;c.fillRect(420,29,123,124);
    c.globalCompositeOperation='destination-out';
    for(let i=0;i<13;i++) {c.fillStyle='rgba(0,0,0,'+(.15+i*.039)+')';c.fillRect(420,91+i*4.1,123,.5+i*.14);}
    grain(c,'rgba(0,0,0,.44)',340,4400);c.restore();
    c.strokeStyle=red;c.lineCap='round';c.lineWidth=1.1;
    for(let i=0;i<12;i++){
      const y=175+i*4.3,w=25+Math.sin(i/11*Math.PI)*50;
      path(c,'M'+(481-w/2+i%3*2)+' '+y+' q'+w*.28+' -2 '+w*.52+' 0 t'+w*.5+' -1',null,red,.8+(i%3)*.24);
    }
    // Lower ribbons overprint the cyan foreground to a third, darker ink.
    path(c,'M-3 300 Q76 261 159 279 T343 292 Q412 271 490 279 T643 267 L643 314 H-3 Z',red);
    c.save();c.globalCompositeOperation='destination-out';
    for(let i=0;i<7;i++){
      const y=289+i*4.4;path(c,'M-9 '+(y+17)+' Q76 '+(y-20)+' 161 '+y+' T345 '+(y+7)+' Q414 '+(y-13)+' 503 '+(y-2)+' T652 '+(y-12),null,'#000',i%2===0?1.6:.8);}
    c.restore();
    path(c,'M408 67 q8 -7 15 -2 q4 -11 13 -14 q-7 5 -12 17 q-7 -4 -16 -1 Z',red);
    path(c,'M537 45 q6 -6 13 -2 q3 -8 10 -11 q-6 6 -9 14 q-7 -4 -14 -1 Z',red);
    return el;
  }
  window.StudyPrint={prepare:()=>({base:makeBase(),red:makeRed()})};
})();
