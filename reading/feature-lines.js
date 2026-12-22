import {LineMaterial} from 'three/addons/lines/LineMaterial.js';
import {LineSegments2} from 'three/addons/lines/LineSegments2.js';
import {LineSegmentsGeometry} from 'three/addons/lines/LineSegmentsGeometry.js';

// A native WebGL line has a fixed one-pixel width on many devices. These
// segments use CSS pixels, stay depth-tested and never participate in picking.
export function featureLines(source, bold=false) {
  const segments=source.index ? source.toNonIndexed() : source;
  const geometry=new LineSegmentsGeometry().setPositions(segments.getAttribute('position').array);
  if (segments!==source) segments.dispose();
  source.dispose();
  const material=new LineMaterial({
    color:0x10386e,transparent:true,depthTest:true,depthWrite:false,alphaToCoverage:false
  });
  const mesh=new LineSegments2(geometry,material);
  mesh.userData.featureLines=true;
  mesh.userData.excludeFromProjection=true;
  mesh.raycast=()=>{};
  setLineWeight(mesh,bold);
  return mesh;
}
export function setLineWeight(mesh,bold,transparent=false){
  mesh.material.linewidth=bold?2.05:1.35;
  mesh.material.opacity=transparent ? .54 : bold ? .88 : .68;
}
