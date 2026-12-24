(() => {
  const {tau,serif,mono,art,layer,rect,dot,line,label,wash,grainedPaper}=PocketDraw;
  const {cycle,noteNames}=PocketModel;
  const reader=531,spacing=87,firstRow=267,rowGap=42;
  const editX=785,editY=565,cellX=48,cellY=23;
  const plate=layer(1280,720,c=>{
    rect(c,0,0,1280,720,'#243f37');
    grainedPaper(c,1280,720,16,'#e5dec519','#07150b28',42000);
    label(c,'纸带八音盒',58,109,66,'#fff1c9',{font:serif,weight:700});
    label(c,'八格循回   ·   五音簧片',62,155,19,'#c2d1ae');
    c.save();c.translate(1160,110);
    c.beginPath();c.arc(0,0,40,.28,5.60);c.strokeStyle='#cfb779';c.lineWidth=1.6;c.stroke();
    for(let i=0;i<8;i++){const a=i*tau/8;line(c,32*Math.cos(a),32*Math.sin(a),39*Math.cos(a),39*Math.sin(a),'#dcc98e',1.2);}
    c.restore();
    rect(c,0,210,1280,292,'#182b24');
    rect(c,0,216,1280,279,wash(c,0,216,0,495,[[0,'#928653'],[.024,'#e0c99a'],[.12,'#f6e5b8'],[.73,'#f4e2b3'],[.975,'#e8cf99'],[1,'#b9a26a']]));
    for(let row=0;row<5;row++)line(c,0,firstRow+row*rowGap,1280,firstRow+row*rowGap,'#8d846350',1);
    line(c,56,527,1223,527,'#b1b59573');
    label(c,'打孔谱',625,602,25,'#eadbb1',{font:serif,weight:700});
    label(c,'八格循环',626,636,16,'#bdc5a7');
    label(c,'簧片发声',59,579,18,'#c6cead');
  });
  const phaseAt=(t)=>((t-PocketModel.startBeat)/PocketModel.stepTime);
  function hitCell(x,y,t){
    const step=Math.round((x-editX)/cellX),row=Math.round((y-editY)/cellY);
    if(step>=0&&step<8&&row>=0&&row<5&&Math.abs(y-editY-row*cellY)<=cellY/2)return {step,row};
    const paperRow=Math.round((y-firstRow)/rowGap);
    if(y>=firstRow-18&&y<=firstRow+rowGap*4+18&&x>26&&x<1254&&paperRow>=0&&paperRow<5){
      const index=Math.round(phaseAt(t)+(x-reader)/spacing);
      return index<0?null:{step:cycle(index),row:paperRow};
    }
    return null;
  }
  function bolt(c,x,y){
    dot(c,x,y,6,'#564f37');dot(c,x,y-1,5,'#d1b174');line(c,x-2.5,y+1,x+2.5,y-3,'#75694e',1.2);
  }
  art.music=(c,s,t,ui={})=>{
    c.drawImage(plate,0,0);
    const a=s.ticks*tau/8-Math.PI/2;
    line(c,1160,110,1160+26*Math.cos(a),110+26*Math.sin(a),'#f3d796',2.3);dot(c,1160,110,3,'#f3d796');
    const p0=Math.floor(s.ticks-reader/spacing)-1, p1=p0+19;
    c.save();c.beginPath();c.rect(0,219,1280,273);c.clip();
    for(let n=p0;n<=p1;n++){
      const x=reader+(n-s.ticks)*spacing,step=cycle(n);
      for(const y of [230,481]){for(let j=0;j<3;j++){
        dot(c,x+j*spacing/3,y,2.3,'#99885e');dot(c,x+j*spacing/3,y+.4,1.6,'#3a4435');
      }}
      line(c,x,248,x,456,step===0?'#ad75586c':'#b5a17548',step===0?1.8:1);
      if(n<0)continue;
      label(c,String(step+1),x,465,12,'#8f7956',{font:mono,align:'center'});
      for(let row=0;row<5;row++){
        if(!s.board[step][row])continue;
        const y=firstRow+row*rowGap;
        dot(c,x,y+.9,10,'#fff0c9');dot(c,x,y-.6,9.4,'#b19466');dot(c,x,y+.5,7.8,'#324037');
        const edit=s.edits.filter(e=>e.step===step&&e.row===row).at(-1);
        if(edit){
          const next=Math.max(0,Math.ceil(phaseAt(edit.t)-1e-8));
          const strike=next+cycle(step-next),after=(s.ticks-strike)*PocketModel.stepTime;
          if(n===strike&&after<.4){
            c.save();c.globalAlpha=Math.min(1,Math.max(0,t-edit.t)*9,Math.max(0,1-after/.4));
            c.beginPath();c.arc(x,y,13,0,tau);c.strokeStyle='#b34c33';c.lineWidth=2;c.stroke();c.restore();
          }
        }
      }
    }
    c.restore();
    // A brass comb seen from above. The free ends flex at the same instant as the note attack.
    c.fillStyle=wash(c,reader-107,0,reader-78,0,[[0,'#634e30'],[.19,'#ccac74'],[.56,'#e4ca93'],[1,'#7c6440']]);
    c.fillRect(reader-116,244,32,211);bolt(c,reader-101,254);bolt(c,reader-101,444);
    for(let row=0;row<5;row++){
      const y=firstRow+row*rowGap;
      const note=s.recent.filter(e=>e.row===row).at(-1),dt=note?t-note.t:Infinity;
      const ringing=Number.isFinite(dt)?Math.exp(-6*dt):0;
      const dy=ringing*Math.sin(dt*71)*10;
      c.beginPath();c.moveTo(reader-88,y-5);c.lineTo(reader-34,y-4);
      c.quadraticCurveTo(reader-14,y-3+dy*.3,reader,y-2+dy);
      c.lineTo(reader,y+2+dy);c.quadraticCurveTo(reader-14,y+3+dy*.3,reader-34,y+4);c.lineTo(reader-88,y+5);c.closePath();
      c.fillStyle=wash(c,reader-88,y-3,reader,y+4,[[0,'#9c8250'],[.36,'#dfc78f'],[.70,'#7f6c4e'],[1,'#c28c60']]);c.fill();
      dot(c,reader,y+dy,3+ringing*1.7,ringing>.2?'#bd5739':'#534937');
    }
    const last=s.recent.at(-1),notes=last?s.recent.filter(e=>Math.abs(e.t-last.t)<.0001).map(e=>noteNames[e.row]):[];
    label(c,notes.length?notes.join(' + '):'·',56,661,60,'#f6d891',{font:serif});
    for(let step=0;step<8;step++)for(let row=0;row<5;row++){
      const x=editX+step*cellX,y=editY+row*cellY,on=s.board[step][row];
      if(step===s.step)rect(c,x-14,y-11,28,22,'#45624e');
      dot(c,x,y,on?5:2,on?'#f9df9f':'#78937e');
      const edit=s.edits.filter(e=>e.step===step&&e.row===row).at(-1),age=edit?t-edit.t:Infinity;
      if(age>=0&&age<.75){c.save();c.globalAlpha=1-age/.75;c.strokeStyle='#ff9068';c.lineWidth=2;
        c.beginPath();c.arc(x,y,7+age*12,0,tau);c.stroke();c.restore();}
      if(ui.live&&ui.focused&&ui.cell?.step===step&&ui.cell?.row===row){c.strokeStyle='#fff0bd';c.lineWidth=1.7;c.strokeRect(x-10,y-9,20,18);}
    }
    for(let row=0;row<5;row++)label(c,noteNames[row],746,editY+row*cellY+4,12,'#c7ccac',{font:mono});
    for(let step=0;step<8;step++)label(c,String(step+1),editX+step*cellX,689,14,step===s.step?'#ffda95':'#b8c6a7',{font:mono,align:'center'});
  };
  window.PocketPaper={hitCell};
})();
