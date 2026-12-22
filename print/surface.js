import * as T from 'three';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export function buffer(mesh,smooth=true) {
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(mesh.v,3));
  g.setIndex(new T.BufferAttribute(mesh.t,1));
  if(smooth && mesh.t.length<180000){
    const result=toCreasedNormals(g,.52);g.dispose();return result;
  }
  g.computeVertexNormals();
  return g;
}

import {lightField} from './occlusion.js';

export const pigments={
  blue:[[.046,.121,.326],[.177,.438,.849],[.57,.796,1.03]],
  teal:[[.01,.212,.235],[.01,.603,.625],[.47,.87,.788]],
  amber:[[.505,.19,.028],[.974,.496,.085],[1,.784,.374]],
  graphite:[[.083,.11,.144],[.318,.374,.445],[.69,.755,.826]],
  white:[[.39,.45,.55],[.824,.865,.913],[.996,1,1]]
};
export function printMaterial(mesh,config,color){
  const a=lightField(mesh);
  const uniforms={
    atlas:{value:a.texture},unit:{value:a.unit},span:{value:a.span},
    mid:{value:mesh.size[2]/2},pitch:{value:config.layer},alpha:{value:1},
    ceiling:{value:1e9},ink:{value:pigments[color].map(v=>V(...v))}
  };
  const mat=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`varying vec3 pos,norm;
      void main(){
        pos=position;norm=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 pos,norm;
      uniform highp sampler3D atlas;
      uniform float unit;
      uniform vec3 ink[3];
      uniform float pitch,span,mid,ceiling,alpha;
      void main(){
        if(pos.z>ceiling)discard;
        vec3 n=normalize(norm)*(gl_FrontFacing?1.:-1.);
        vec3 v=normalize(vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]));
        vec3 point=(pos-vec3(0,0,mid))/span+.5;
        float closeAO=texture(atlas,point+n*(.92*unit)).r;
        float midAO=texture(atlas,point+n*(2.45*unit)).g;
        float farAO=texture(atlas,point+n*(5.85*unit)).b;
        float occ=.41*closeAO+.82*midAO+.69*farAO;
        float ambient=clamp(1.37-occ,.40,1.11);
        ambient*=.81+.19*smoothstep(0.,.068,pos.z/span);
        float f=pos.z/pitch;
        float fade=1.-smoothstep(.12,.43,fwidth(f));
        float wall=1.-abs(n.z);
        float ridge=cos(6.2831853*f);
        n=normalize(n+vec3(0.,0.,.076*sin(6.2831853*f)*wall*fade));
        vec3 sun=normalize(vec3(-.55,-.58,.98));
        vec3 fill=normalize(vec3(.9,-.53,.24));
        vec3 back=normalize(vec3(.44,.91,.46));
        float lit=.19+.64*dot(n,sun)+.21*dot(n,fill)+.19*max(dot(n,back),0.)+.095*n.z;
        lit+=.09*(pos.z-mid)/span+.04*dot(n,v);
        vec3 col=mix(ink[0],ink[1],smoothstep(-.35,.60,lit));
        col=mix(col,ink[2],smoothstep(.50,1.18,lit));
        float spec=.26*pow(max(dot(n,normalize(v+sun)),0.),24.);
        spec+=.25*pow(max(dot(n,normalize(v+back)),0.),25.);
        float grazing=pow(1.-max(0.,dot(n,v)),3.);
        col=col*(1.-wall*fade*(.042+.046*ridge))+spec+grazing*vec3(.12,.165,.196);
        if(!gl_FrontFacing)col*=.72;
        gl_FragColor=vec4(col*ambient,alpha);
      }`
  });
  mat.addEventListener('dispose',()=>a.texture.dispose());
  return mat;
}

// Soft contact and cast shadows use the actual silhouette, including holes.
export function shadowPlane(mesh){
  const {v,t,size}=mesh,span=Math.max(...size)*1.88;
  const dim=t.length>200000?320:640,k=dim/span,mid=dim/2;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=dim;
  const mask=canvas.cloneNode(),draw=mask.getContext('2d'),s=canvas.getContext('2d');
  for(const [dx,dy,blur,opacity] of [[.24,.28,16,.32],[0,.02,7,.30],[0,0,2,.25]]){
    draw.clearRect(0,0,dim,dim);
    draw.fillStyle='#2b4466';draw.beginPath();
    for(let i=0;i<t.length;i+=3){
      const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3;
      if(!dx && Math.min(v[a+2],v[b+2],v[c+2])>span*.018)continue;
      const ax=mid+(v[a]+v[a+2]*dx)*k,ay=mid-(v[a+1]+v[a+2]*dy)*k;
      const bx=mid+(v[b]+v[b+2]*dx)*k,by=mid-(v[b+1]+v[b+2]*dy)*k;
      const cx=mid+(v[c]+v[c+2]*dx)*k,cy=mid-(v[c+1]+v[c+2]*dy)*k;
      if((bx-ax)*(cy-ay)-(by-ay)*(cx-ax)<=0)continue;
      draw.moveTo(ax,ay);draw.lineTo(bx,by);draw.lineTo(cx,cy);draw.closePath();
    }
    draw.fill();s.globalAlpha=opacity;s.filter='blur('+blur*(dim/640)+'px)';s.drawImage(mask,0,0);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const plane=new T.Mesh(new T.PlaneGeometry(span,span),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  plane.position.z=-.002;plane.renderOrder=-1;return plane;
}

export function platform([w,d],fit){
  const group=new T.Group();
  const base=new T.Mesh(new T.BoxGeometry(w,d,2),new T.MeshStandardMaterial({color:fit?0x8190a8:0xed7755}));
  base.position.z=-1.055;group.add(base);
  const mat=new T.ShaderMaterial({
    uniforms:{edge:{value:fit?V(.55,.64,.77):V(.96,.32,.11)},size:{value:new T.Vector2(w,d)}},
    vertexShader:`varying vec2 point;
    void main(){point=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 point;
    uniform vec3 edge;uniform vec2 size;
    float grid(vec2 xy,float pitch){
      vec2 coord=xy/pitch;
      vec2 a=abs(fract(coord-.5)-.5)/max(fwidth(coord),vec2(.00001));
      return 1.-smoothstep(.08,.9,min(a.x,a.y));
    }
    void main(){
      vec2 a=abs(point);
      float border=min(size.x*.5-a.x,size.y*.5-a.y);
      float pixel=max(fwidth(point.x),fwidth(point.y));
      vec3 paper=vec3(.939,.953,.97);
      float fade=1.-smoothstep(.15,.88,length(a/size));
      float major=grid(point,10.)*.098;
      float minor=grid(point,2.)*.042*(1.-smoothstep(.22,.7,pixel));
      vec3 ink=paper-vec3(1.,.78,.52)*(major+minor)*(.4+.6*fade);
      if(border<.7)ink=edge;
      else if(border<3.&&grid(point,10.)>.4)ink=mix(ink,edge,.52);
      gl_FragColor=vec4(ink,1.);
    }`
  });
  const plate=new T.Mesh(new T.PlaneGeometry(w,d),mat);plate.position.z=-.035;group.add(plate);
  return group;
}
export function makeThumbnailRenderer(){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
  renderer.setSize(208,160);renderer.setClearAlpha(0);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.3,1.3,1,-1,.01,12000);
  const key=new T.DirectionalLight(0xffffff,2.25);
  key.position.set(-4,-6,9);
  const back=new T.DirectionalLight(0xd6e6ff,1.1);back.position.set(2,4,3);
  scene.add(key,back,new T.HemisphereLight(0xf4f7ff,0x576681,1.85));
  return {
    render(mesh,active=false){
      const g=buffer(mesh);
      const obj=new T.Mesh(g,new T.MeshStandardMaterial({color:active?0x2878f2:0x8194b5,roughness:.46,metalness:.19}));
      scene.add(obj);const s=Math.max(...mesh.size);
      obj.scale.setScalar(1/s);obj.position.z=-mesh.size[2]/(2*s);
      camera.position.set(.8,-1.4,.88).setLength(8);camera.up.set(0,0,1);camera.lookAt(0,0,0);
      camera.updateMatrixWorld();
      const box=new T.Box3();
      for(let i=0;i<mesh.v.length;i+=3)box.expandByPoint(V(mesh.v[i],mesh.v[i+1],mesh.v[i+2]-mesh.size[2]/2).multiplyScalar(1/s).applyMatrix4(camera.matrixWorldInverse));
      const center=box.getCenter(V()),size=box.getSize(V());
      const h=Math.max(size.x/1.3,size.y)*.56;
      camera.left=center.x-1.3*h;camera.right=center.x+1.3*h;
      camera.top=center.y+h;camera.bottom=center.y-h;camera.updateProjectionMatrix();
      renderer.render(scene,camera);const url=renderer.domElement.toDataURL();
      scene.remove(obj);g.dispose();obj.material.dispose();return url;
    },dispose(){renderer.dispose();renderer.forceContextLoss();}
  };
}
