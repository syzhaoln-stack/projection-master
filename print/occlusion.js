import {Data3DTexture,LinearFilter,RGBAFormat} from 'three';

// The light field is separate from the measurements. Only the visualization
// uses these voxels. A parity scan along Z followed by two separable blurs
// gives continuous occlusion around bores without harsh shadow-map bands.
function density(mesh,n,span) {
  const {v,t,size}=mesh;
  const a=new Uint8Array(n*n*n),k=n/span;
  let budget=12e6;
  for(let i=0;i<t.length;i+=3){
    const p=t[i]*3,q=t[i+1]*3,r=t[i+2]*3;
    const ax=v[p]*k+n/2,ay=v[p+1]*k+n/2,bx=v[q]*k+n/2,by=v[q+1]*k+n/2,
      cx=v[r]*k+n/2,cy=v[r+1]*k+n/2;
    const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
    if(Math.abs(det)<1e-9)continue;
    const x0=Math.floor(Math.min(ax,bx,cx)),x1=Math.ceil(Math.max(ax,bx,cx));
    const y0=Math.floor(Math.min(ay,by,cy)),y1=Math.ceil(Math.max(ay,by,cy));
    budget-=(x1-x0)*(y1-y0);
    if(budget<0)return a.fill(0);
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const l=((by-cy)*(x+.5001-cx)+(cx-bx)*(y+.50031-cy))/det;
      const m=((cy-ay)*(x+.5001-cx)+(ax-cx)*(y+.50031-cy))/det;
      if(l<0||m<0||l+m>1)continue;
      const z=(l*v[p+2]+m*v[q+2]+(1-l-m)*v[r+2]-size[2]*.5)*k+n/2;
      a[x+y*n+Math.round(z)*n*n]^=255;
    }
  }
  for(let i=n*n;i<a.length;i++)a[i]^=a[i-n*n];
  return a;
}
function blur(src,dst,n,r,jump){
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const off=jump===1?(i*n+j)*n:jump===n?i*n*n+j:i*n+j;
    let sum=0;
    for(let k=0;k<r;k++)sum+=src[off+k*jump];
    for(let k=0;k<n;k++){
      if(k+r<n)sum+=src[off+(k+r)*jump];
      if(k>r)sum-=src[off+(k-r-1)*jump];
      dst[off+k*jump]=Math.round(sum/(r*2+1));
    }
  }
}
export function lightField(mesh){
  const n=mesh.t.length>300000?56:88;
  const span=Math.max(...mesh.size)*1.26;
  let a=density(mesh,n,span),b=new Uint8Array(a.length);
  const pixels=new Uint8Array(a.length*4);
  for(const [j,r] of [2,5,10].entries()){
    for(const step of [1,n,n*n]){
      blur(a,b,n,r,step);
      [a,b]=[b,a];
    }
    for(let k=0;k<a.length;k++)pixels[k*4+j]=a[k];
  }
  const texture=new Data3DTexture(pixels,n,n,n);
  texture.magFilter=LinearFilter;texture.minFilter=LinearFilter;
  texture.format=RGBAFormat;texture.needsUpdate=true;
  return {texture,span,unit:1/n};
}
