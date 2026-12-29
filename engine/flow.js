import {BufferGeometry,BufferAttribute,Points,ShaderMaterial,Color} from 'three';

// Guide stations from the teaching animation. These are two paths through
// the cutaway, not a solution of the flow field or a measured velocity.
const stations=[-.74,0,.54,1,1.22,1.62,1.87,2.28,2.68,2.88,3.09,3.37,3.63,4.09,4.4,4.85,5.44,6.21];
const bypass=[.845,.815,.798,.773,.755,.779,.795,.798,.809,.827,.849,.859,.862,.823,.798,.755,.722,.700];
const core=[.410,.408,.408,.407,.402,.378,.340,.339,.334,.371,.361,.400,.430,.449,.403,.347,.302,.270];
function radius(x,r){
  let j=1;
  while(x>stations[j]&&j<stations.length-1)j++;
  return r[j-1]+(r[j]-r[j-1])*(x-stations[j-1])/(stations[j]-stations[j-1]);
}
export function streams(){
  const count=8*10*8;
  const pos=new BufferAttribute(new Float32Array(count*3),3);
  const rgb=new BufferAttribute(new Float32Array(count*3),3);
  const weights=new BufferAttribute(new Float32Array(count),1);
  const geometry=new BufferGeometry().setAttribute('position',pos).setAttribute('tint',rgb).setAttribute('weight',weights);
  const material=new ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{diameter:{value:6}},
    vertexShader:`attribute vec3 tint;attribute float weight;
      uniform float diameter;varying vec4 ink;
      void main(){
        ink=vec4(tint,weight);
        gl_PointSize=diameter*(.45+.55*weight);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec4 ink;
      void main(){
        float d=distance(gl_PointCoord,vec2(.5));
        gl_FragColor=vec4(ink.rgb,ink.a*(1.-smoothstep(.36,.5,d)));
        #include <colorspace_fragment>
      }`
  });
  const object=new Points(geometry,material);
  object.frustumCulled=false;object.renderOrder=4;
  const blue=new Color(0x1595ff),green=new Color(0x00b79e),amber=new Color(0xff831b);
  function update(t,size){
    material.uniforms.diameter.value=size;
    let i=0;
    for(let row=0;row<8;row++){
      const outer=row<4;
      const a=(outer?106+row*45:122+(row-4)*39)*Math.PI/180;
      for(let j=0;j<10;j++){
        for(let k=0;k<8;k++){
          const phase=(1+j*.1+row*.047+t*(outer?.175:.145)-k*.003)%1;
          const x=-.68+phase*(outer?6.16:6.83);
          const r=radius(x,outer?bypass:core);
          const color=outer?blue:x<2.78?green:amber;
          pos.setXYZ(i,x,r*Math.sin(a),-r*Math.cos(a));
          rgb.setXYZ(i,color.r,color.g,color.b);
          weights.setX(i++,1-k*.12);
        }
      }
    }
    pos.needsUpdate=rgb.needsUpdate=weights.needsUpdate=true;
  }
  return {object,update};
}
