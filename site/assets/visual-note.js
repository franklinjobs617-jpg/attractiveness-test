// Render only the static example displayed on this page. No personal inputs or URL.
export async function saveVisual({image,index,columns,heading,caption,body,name}){
  const source=new Image();
  source.src=image.src;
  if (source.decode) await source.decode();
  else await new Promise((ok,fail)=>{source.onload=ok;source.onerror=fail});
  const canvas=document.createElement("canvas");
  canvas.width=960;
  const ctx=canvas.getContext("2d");
  const wrap=(text,font)=>{
    ctx.font=font;
    const lines=[];
    let line="";
    for(const word of text.split(/\s+/)){
      if(ctx.measureText(line+" "+word).width>832){lines.push(line);line=""}
      line+=(line?" ":"")+word;
    }
    return [...lines,line];
  };
  const titles=wrap(heading,"bold 44px sans-serif");
  const lines=wrap(body,"31px sans-serif");
  const credits=wrap(caption,"26px sans-serif");
  const w=source.naturalWidth/columns;
  const dw=columns===1?832:490,dh=Math.round(dw*source.naturalHeight/w);
  canvas.height=230+titles.length*56+lines.length*45+credits.length*36+dh;
  ctx.fillStyle="#f7f6ef";ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle="#2c503e";ctx.font="bold 28px sans-serif";ctx.fillText("Face Scorecard    /    facescorecard.com",64,66);
  let y=140;
  const print=(rows,font,dy)=>{ctx.font=font;for(const row of rows){ctx.fillText(row,64,y);y+=dy}};
  print(titles,"bold 44px sans-serif",56);
  ctx.drawImage(source,w*index,0,w,source.naturalHeight,(960-dw)/2,y,dw,dh);
  y+=dh+44;print(credits,"26px sans-serif",36);
  y+=32;ctx.fillStyle="#1d2b25";print(lines,"31px sans-serif",45);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve));
  if(!blob)throw Error("no PNG");
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);a.download=name+".png";
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
