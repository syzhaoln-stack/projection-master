import * as T from 'three';
import {lightField} from '../print/occlusion.js';
import {shadowPlane} from '../print/surface.js';

// Surface shading only. Mesh positions, assembly trajectories and exports
// always come from the source faces, never from the lighting texture.
export function shadePart(material,item){
  const g=item.g,v=g.getAttribute('position').array,t=g.index?.array;
  if(!t)return;
  const center=item.center;
  const positions=new Float32Array(v.length);
  for(let j=0;j<v.length;j+=3){
    positions[j]=v[j]-center.x;positions[j+1]=v[j+1]-center.y;
    positions[j+2]=v[j+2]-g.boundingBox.min.z;
  }
  const map=lightField({v:positions,t,size:item.dims});
  material.onBeforeCompile=shader=>{
    shader.uniforms.aoField={value:map.texture};
    shader.uniforms.aoCenter={value:center};
    shader.uniforms.aoStep={value:map.unit};
    shader.uniforms.aoSpan={value:map.span};
    shader.vertexShader=`varying vec3 aoPosition, aoNormal;\n`+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n aoPosition=position;aoNormal=normal;');
    shader.fragmentShader=`uniform highp sampler3D aoField; uniform vec3 aoCenter;
      uniform float aoSpan, aoStep; varying vec3 aoPosition, aoNormal;\n`+
      shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 fieldPoint=(aoPosition-aoCenter)/aoSpan+.5;
        vec3 stepDir=normalize(aoNormal)*aoStep;
        float occlusion=texture(aoField,fieldPoint+stepDir*.98).r*.75
          +texture(aoField,fieldPoint+stepDir*2.55).g+texture(aoField,fieldPoint+stepDir*6.).b*.86;
        outgoingLight*=clamp(1.53-occlusion,.32,1.16);
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=> 'assembly-ao';
  material.addEventListener('dispose',()=>map.texture.dispose());
}
export function underBase(data){
  const base=data.parts.get(data.base);
  const g=base.g,{x,z}=base.center,y=g.boundingBox.min.y;
  const v=g.getAttribute('position').array,points=new Float32Array(v.length);
  for(let i=0;i<v.length;i+=3){
    points[i]=v[i]-x;points[i+1]=-v[i+2]+z;points[i+2]=v[i+1]-y;
  }
  const plane=shadowPlane({v:points,t:g.index.array,size:[base.dims[0],base.dims[2],base.dims[1]]});
  plane.rotation.x=-Math.PI/2;plane.position.set(x,y-.012,z);
  plane.renderOrder=0;
  return plane;
}
