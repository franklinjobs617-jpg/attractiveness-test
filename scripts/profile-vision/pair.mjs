// A comparison is a pair of length-prefixed, flattened JPEG canvas exports.
// Allow only one baseline, 3-channel scan per frame. Drop application markers
// and comments, including EXIF, ICC, thumbnails and original camera metadata.
export const maxLength=2*(4+524288);
function picture(image){
  const data=new DataView(image.buffer,image.byteOffset,image.byteLength);
  if(image.length>524288||data.getUint16(0)!==0xffd8)throw Error("frame");
  const parts=[image.subarray(0,2)];
  let pos=2,frame=false,blocks=0;
  while(pos<image.length&&++blocks<=64){
    const start=pos;
    if(image[pos++]!==255)throw Error("marker");
    const tag=image[pos++];
    const size=data.getUint16(pos);
    if(size<2||pos+size>image.length)throw Error("length");
    if(tag===0xc0){
      const w=data.getUint16(pos+5),h=data.getUint16(pos+3);
      if(frame||size!==17||image[pos+2]!==8||image[pos+7]!==3||
        Math.min(w,h)<96||Math.max(w,h)>512)throw Error("size");
      frame=true;
    }else if(tag===0xda){
      if(!frame||size!==12||image[pos+2]!==3)throw Error("scan");
      let at=pos+size;
      while((at=image.indexOf(255,at))!==-1){
        const marker=image[at+1];
        if(marker===217&&at+2===image.length){
          parts.push(image.subarray(start));
          let str="";
          for(const part of parts)for(let n=0;n<part.length;n+=8192)
            str+=String.fromCharCode(...part.subarray(n,n+8192));
          return "data:image/jpeg;base64,"+btoa(str);
        }
        if(marker!==0&&!(marker>=208&&marker<=215))throw Error("scan");
        at+=2;
      }
      throw Error("end");
    }else if((tag>=224&&tag<=239)||tag===254){
      pos+=size;
      continue;
    }else if(![0xdb,0xc4,0xdd].includes(tag))throw Error("segment");
    pos+=size;
    parts.push(image.subarray(start,pos));
  }
  throw Error("bad image");
}
export function parsePair(bytes){
  if(bytes.byteLength>maxLength)throw Error("too large");
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let pos=0;
  const images=[0,1].map(()=>{
    const len=v.getUint32(pos);pos+=4;
    if(len<96||len>524288||pos+len>bytes.length)throw Error("length");
    const url=picture(bytes.subarray(pos,pos+len));
    pos+=len;
    return url;
  });
  if(pos!==bytes.length)throw Error("extra data");
  return images;
}
