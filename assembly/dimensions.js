import contract from './teaching-contract.json' with {type:'json'};

export const spec=Object.fromEntries(contract.parameters.filter(p=>p.role!=='derived').map(p=>[p.name,p.value]));
export const clearances=contract.parameters.find(p=>p.name==='hingeGap').choices;
export const affected={hinge:['left_leaf','right_leaf'],pulley:['clevis','wheel']};
export const defaultGap=key=>key==='hinge'?spec.hingeGap:spec.pulleyGap;
export const diameterFor=key=>key==='hinge'?spec.hingePin:spec.pulleyAxle;
export function dimensions(key,gap=defaultGap(key)){
  if(!Object.hasOwn(affected,key)||!clearances.includes(gap))throw new Error('未收录此教具或间隙，请选择给出的四档之一。');
  const h=key==='hinge',pin=diameterFor(key);
  const bore=+(pin+2*gap).toFixed(2);
  const axial=+(h?spec.fixedEnd-spec.movingEnd:spec.earInner-spec.wheelHalf).toFixed(2);
  const code=String(Math.round(gap*100));
  const suffix=gap===defaultGap(key)?'':'-g'+code;
  const hole=clearances.indexOf(gap)+1;
  return {key,gap,pin,bore,axial,code,suffix,hole};
}
export function stepPath(key,component,gap){
  const d=dimensions(key,gap);
  return './assembly/'+component+(affected[key].includes(component)?d.suffix:'')+'.step';
}
export function modelId(part){
  if(!part?.assembly)return part?.id;
  return part.assembly+'-'+part.component+dimensions(part.assembly,part.gap).suffix;
}
export function fitNotice(d){
  return 'Ø'+d.bore.toFixed(2)+' 孔配 Ø'+d.pin+' 轴，单边径向间隙 '+d.gap.toFixed(2)+' mm。轴向两侧各 '+d.axial.toFixed(2)+' mm。';
}
