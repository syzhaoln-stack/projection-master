import {Vector3,Matrix4} from 'three';
import {motionAt,poseAt} from './catalog.js';
const vec=a=>new Vector3(...a);
function about(pivot,axis,angle,delta){
  const matrix=new Matrix4().makeRotationAxis(vec(axis),angle);
  const position=pivot.clone().sub(pivot.clone().applyMatrix4(matrix)).add(vec(delta));
  return matrix.setPosition(position);
}
export function partPose(data,step,withdrawn){
  const {axis,offset,angle}=poseAt(step,withdrawn);
  return about(data.parts.get(step.key).pivot,axis,angle,offset);
}
export function workingPose(data,key,value){
  const motion=motionAt(data.key,data.mechanism,value);
  if(motion.rotation.includes(key))return about(vec(motion.pivot),motion.axis,motion.angle,[0,0,0]);
  return new Matrix4().makeTranslation(0,0,motion.translation.includes(key)?motion.mm:0);
}
