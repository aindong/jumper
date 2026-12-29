// Positions and dimensions are in metres, with the ground in XY and height in Z.
const JumperMesh = ((kit) => {
  "use strict";
  const rad = Math.PI/180;
  const poses = (x=0,y=0,z=0,rz=0,rx=0,ry=0,w=1,d=1,h=1) => {
    const a=Math.cos(rz),b=Math.sin(rz),c=Math.cos(rx),s=Math.sin(rx),u=Math.cos(ry),v=Math.sin(ry);
    return [a*u*w,b*u*w,-v*w,0,(a*v*s-b*c)*d,(b*v*s+a*c)*d,u*s*d,0,
      (a*v*c+b*s)*h,(b*v*c-a*s)*h,u*c*h,0,x,y,z,1];
  };
  function times(a,b) {
    const out=[];
    for (let i=0;i<16;i+=4) {
      for (let j=0;j<3;j++) out[i+j]=a[j]*b[i]+a[4+j]*b[i+1]+a[8+j]*b[i+2]+a[12+j]*b[i+3];
      out[i+3]=b[i+3];
    }
    return out;
  }
  function position(m,x,y,z) {
    return [m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];
  }
  const colors=new Map();
  function rgb(hex) {
    if(!colors.has(hex)) {
      const v=parseInt(hex.replace("!",""),16);
      colors.set(hex,[(v>>16)/255,((v>>8)&255)/255,(v&255)/255]);
    }
    return colors.get(hex);
  }
  const flat=[[ -.5,-.5,0, 0,0,1, .5,-.5,0, 0,0,1, .5,.5,0, 0,0,1, -.5,.5,0, 0,0,1 ], [0,1,2,0,2,3]];
  const defaultUV = [0,0,1,1];
  class Batch {
    constructor(atlas) {
      this.v=[];
      this.i=[];
      this.atlas=atlas;
    }
    append(shape, m, tint, mode=0, bone=0, uv=defaultUV) {
      const [vertices,indices]=shape;
      const [r,g,b]=rgb(tint);
      const offset=this.v.length/13;
      const ratio=(j)=>1/(m[j]*m[j]+m[j+1]*m[j+1]+m[j+2]*m[j+2]);
      const sx=ratio(0),sy=ratio(4),sz=ratio(8);
      for(let k=0;k<vertices.length;k+=6) {
        const x=vertices[k],y=vertices[k+1],z=vertices[k+2];
        const nx=vertices[k+3]*sx,ny=vertices[k+4]*sy,nz=vertices[k+5]*sz;
        this.v.push(m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14],
          m[0]*nx+m[4]*ny+m[8]*nz,m[1]*nx+m[5]*ny+m[9]*nz,m[2]*nx+m[6]*ny+m[10]*nz,
          r,g,b,mode,bone,k===6||k===12?uv[2]:uv[0],k>6?uv[3]:uv[1]);
      }
      for(const index of indices) this.i.push(index+offset);
    }
    shape(type,x,y,z,w,d,h,color,rz=0,rx=0,ry=0) {
      this.append(kit.meshes[type],poses(x,y,z,rz*rad,rx*rad,ry*rad,w,d,h),color,color[0]==="!"?1:0);
    }
    box(x,y,z,w,d,h,color,rz=0,shape="box",rx=0,ry=0) {
      this.shape(shape,x,y,z+h/2,w,d,h,color,rz,rx,ry);
    }
    plane(x,y,z,w,d,tint,mode) {
      this.append(flat,poses(x,y,z,0,0,0,w,d,1),tint,mode);
    }
    shade(x,y,w,d,z=.012) {
      this.plane(x,y,z,w,d,"25202a",3);
    }
  }
  // All the words in the street, on one sheet.
  function signs() {
    const image=document.createElement("canvas");
    image.width=image.height=2048;
    const g=image.getContext("2d"), cache=new Map();
    function put(text,aspect,font) {
      const key=text+"-"+aspect+font;
      if(cache.has(key)) return cache.get(key);
      const x=cache.size%4*512+4, y=Math.floor(cache.size/4)*128+4;
      if(y>=2048) throw Error("Too many neighborhood signs");
      const w=504,h=120;
      g.save();
      g.translate(x+w/2,y+h/2);
      g.scale(w/(h*aspect),1);
      g.textAlign="center";
      g.textBaseline="middle";
      g.font="800 109px "+font+", sans-serif";
      g.fillStyle="white";
      g.fillText(text,0,4,h*aspect*.98);
      g.restore();
      const rectangle=[x/2048,y/2048,(x+w)/2048,(y+h)/2048];
      cache.set(key,rectangle);
      return rectangle;
    }
    return { image,put };
  }
  return {Batch,signs,poses,times,position,rad,rgb};
})(JumperShapes);
