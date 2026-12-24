(() => {
  const {tau,mono,art,rng,layer,rect,dot,line,label,poly,grainedPaper,vignette}=PocketDraw;
  const {clamp,mix,ease,headSpeed}=PocketModel;
  const toe={x:572,y:345};
  const trackColor=['#9ce2d0','#ffc181'],names=['山顶天文台','轮渡码头'];
  // Sample the actual track by distance, so the carriages keep their spacing in bends.
  const routes=[-150,143].map(delta=>{
    const nodes=[{x:toe.x,y:toe.y,s:0}];
    for(let j=1;j<=560;j++){
      const x=toe.x+j*1.7,y=toe.y+delta*ease(clamp((x-toe.x)/438));
      const last=nodes.at(-1);
      nodes.push({x,y,s:last.s+Math.hypot(x-last.x,y-last.y)});
    }
    return nodes;
  });
  function along(route,s) {
    if(s<0)return {x:toe.x+s,y:toe.y,a:0};
    const nodes=routes[route]; let lo=0,hi=nodes.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(nodes[m].s<=s)lo=m;else hi=m;}
    const a=nodes[lo],b=nodes[hi],k=(s-a.s)/(b.s-a.s);
    return {x:mix(a.x,b.x,k),y:mix(a.y,b.y,k),a:Math.atan2(b.y-a.y,b.x-a.x)};
  }
  function track(c,route,from,to,offset,color,width) {
    c.beginPath();
    for(let d=from;d<to+4;d+=4){
      const p=along(route,Math.min(d,to)),x=p.x-offset*Math.sin(p.a),y=p.y+offset*Math.cos(p.a);
      if(d===from)c.moveTo(x,y);else c.lineTo(x,y);
    }
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function contour(c){
    const h=(x,y)=>.82*Math.sin(x/161+.35*Math.cos(y/130))+.66*Math.sin(y/101-x/249)+.35*Math.sin(x/91+y/139)+.26*Math.cos(y/58-x/157);
    const step=14;
    for(let level=-3;level<3;level+=.125){
      c.beginPath();
      for(let x=0;x<1280;x+=step)for(let y=0;y<550;y+=step){
        const pts=[[x,y],[x+step,y],[x+step,y+step],[x,y+step]],v=pts.map(p=>h(...p)),cross=[];
        for(let i=0;i<4;i++){const j=(i+1)%4;if((v[i]>level)===(v[j]>level))continue;
          const f=(level-v[i])/(v[j]-v[i]);cross.push([mix(pts[i][0],pts[j][0],f),mix(pts[i][1],pts[j][1],f)]);}
        if(cross.length>=2){c.moveTo(...cross[0]);c.lineTo(...cross[1]);}
        if(cross.length===4){c.moveTo(...cross[2]);c.lineTo(...cross[3]);}
      }
      c.strokeStyle='rgba(141,177,152,.16)';c.lineWidth=.9;c.stroke();
    }
  }
  const base=layer(1280,720,c=>{
    rect(c,0,0,1280,720,'#182c2c');contour(c);
    const bay=[[580,560],[665,533],[717,506],[768,509],[836,488],[871,457],[950,421],[1020,414],[1041,388],[1131,372],[1230,324],[1280,319],[1280,565]];
    poly(c,bay,'#153238');
    const random=rng(439);
    for(let i=0;i<210;i++){
      const x=680+random()*620,y=394+random()*160;
      if(y<568-.35*(x-640)+19*Math.sin(x/71))continue;
      line(c,x,y,x+3+random()*19,y,'#71979a43',1);
    }
    for(let i=0;i<7;i++){
      const x=1024+28*i;line(c,x,405-i*8,x+15,440-i*8,'#778a7d',4);
    }
    for(let i=0;i<55;i++){
      const x=90+random()*430,y=406+random()*87;
      c.save();c.translate(x,y);c.rotate(-.34);
      rect(c,-3,-2,7+random()*15,4+random()*6,'#61756b65');c.restore();
    }
    for(const [x,y,route] of [[1090,195,0],[1090,488,1]]){
      rect(c,x-45,y+14,168,15,'#4a5b52');line(c,x-45,y+15,x+123,y+15,trackColor[route],2);
      for(let i=0;i<19;i++)rect(c,x-40+i*9,y+21,3,2,'#9ea499');
    }
    for(const [route,start] of [[1,-730],[0,0]]){
      track(c,route,start,920,0,'#101e20',30);
      for(let d=start;d<925;d+=11){
        const p=along(route,d);c.save();c.translate(p.x,p.y);c.rotate(p.a);rect(c,-1.6,-12,3.2,24,'#63776c');c.restore();
      }
      track(c,route,start,920,-7.2,'#aeb6a2',2.25);track(c,route,start,920,7.2,'#aeb6a2',2.25);
    }
    // Observatory dome and ferry are drawn as map landmarks.
    c.save();c.translate(1099,137);
    dot(c,0,0,28,'#0f2526');c.beginPath();c.arc(0,0,24,Math.PI,tau);c.strokeStyle='#a9d6c5';c.lineWidth=2;c.stroke();
    line(c,-26,1,26,1,'#a9d6c5',2);rect(c,-20,4,40,8,'#728e7d');
    line(c,-7,-21,4,-2,'#a9d6c5',3);c.restore();
    label(c,'天文台',1140,148,22,'#c6e5d7');
    c.save();c.translate(1097,451);
    poly(c,[[-31,1],[30,1],[20,11],[-18,11]],'#d7ac7f');rect(c,-18,-10,31,9,'#dacdb3');
    rect(c,-7,-16,10,6,'#daa981');for(let k=0;k<3;k++)rect(c,-14+k*9,-7,5,3,'#233c3c');
    c.restore();label(c,'轮渡码头',1140,459,22,'#f2d3b0');
    grainedPaper(c,1280,548,655,'#99b4a40c','#01130f14',15800);
    rect(c,0,553,1280,167,'#112223');line(c,0,553,1280,553,'#647970');
    label(c,'午夜道岔',54,102,62,'#f0ead5',{weight:700});
    label(c,'夜港支线   /   行车调度',57,142,19,'#b6caba');
    // Split the status and the manual lever into two far-apart, fixed readouts.
    label(c,'当前进路',57,605,17,'#adbeae');
    label(c,'扳道手柄',981,605,17,'#adbeae');
    label(c,'天文台',870,661,18,'#a7ddc8');label(c,'码头',1132,661,18,'#f5c08c');
  });
  function carriage(c,train,dist,idx){
    const p=along(train.route,dist);
    c.save();c.translate(p.x,p.y);c.rotate(p.a);
    if(idx===0){
      c.save();c.beginPath();c.moveTo(20,-4);c.lineTo(92,-23);c.lineTo(92,23);c.lineTo(20,4);c.closePath();c.clip();
      rect(c,18,-25,78,50,vignette(c,19,0,2,77,[[0,'#ffeabe88'],[1,'#ffefc100']]));c.restore();
    }
    c.fillStyle='#0b1716';c.beginPath();c.roundRect(-25,-9,52,23,6);c.fill();
    c.fillStyle=idx===0?'#e9debc':'#d5d9c1';c.beginPath();c.roundRect(-25,-11,50,21,[4,idx===0?9:4,idx===0?9:4,4]);c.fill();
    rect(c,-21,4,41,3,'#da7649');
    for(let j=0;j<4;j++)rect(c,-19+j*8.7,-7,6,6,'#385653');
    if(!idx){rect(c,17,-7,4,12,'#304d4b');dot(c,24,-5,2,'#ffedbc');dot(c,24,4,2,'#ffedbc');}
    else {rect(c,15,-7,4,12,'#7c8d7f');}
    c.restore();
  }
  art.rail=(c,s,t,ui={})=>{
    c.drawImage(base,0,0);
    const edits=ui.edits||PocketModel.events.rail;
    const blade=valueOverTime(t,edits,'active'),handle=ui.leverPreview??valueOverTime(t,edits,'request');
    for(let route=0;route<2;route++){
      c.save();c.globalAlpha=.18+.7*(route?blade:1-blade);
      track(c,route,40,535,0,trackColor[route],2.4);c.restore();
    }
    c.beginPath();
    for(let d=0;d<=70;d+=2){
      const up=along(0,d),down=along(1,d);
      const x=mix(up.x,down.x,blade),y=mix(up.y,down.y,blade);
      if(d)c.lineTo(x,y);else c.moveTo(x,y);
    }
    c.strokeStyle='#fff0c3';c.lineWidth=4;c.stroke();
    // The signal sits off the line so the train can occlude the rails naturally.
    line(c,527,313,527,330,'#d9d4ac',2);
    dot(c,527,307,11,'#0d2020');dot(c,527,307,5.5,s.locked?'#fa8867':'#9de4b7');
    for(const train of s.trains){
      const head=train.dt*headSpeed;
      for(let j=0;j<2;j++)track(c,train.route,head-28-57*j,head-23-57*j,0,'#aaa48d',5);
      for(let i=2;i>=0;i--)carriage(c,train,head-25-i*57,i);
    }
    label(c,names[s.active],54,668,43,trackColor[s.active],{weight:700});
    dot(c,405,650,7,s.locked?'#ffae81':'#a9dcc4');
    label(c,s.pending?'改道已登记 · 等车尾通过':s.locked?'列车占岔 · 尖轨锁定':'道岔空闲',425,659,23,'#e3dfc9');
    rect(c,972,643,137,13,'#091818');line(c,975,650,1105,650,'#698278',2);
    const x=mix(982,1096,handle);
    dot(c,x,650,15,'#0c1c1d');dot(c,x,647,13,handle>.5?'#f3b780':'#aedcc5');dot(c,x-3,643,3,'#fff1ce');
  };
  // Short causal filter for the physical blade and the requested lever.
  function valueOverTime(t,edits,key){
    let sum=0;const slices=10;
    for(let i=1;i<=slices;i++){
      const weight=ease(i/slices)-ease((i-1)/slices);
      sum+=weight*PocketModel.sample('rail',Math.max(0,t-.17*(i-.5)/slices),edits)[key];
    }
    return sum;
  }
})();
