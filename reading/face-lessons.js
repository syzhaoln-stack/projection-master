// Pick examples by points on the actual surfaces in millimetres. The order
// of faces in an OpenCascade triangulation changes after a Boolean cut.
const sample=(name,x,y,z)=>({name,point:[x,y,z]});
const base=sample('底板上表面',-16,2,3.2),upright=sample('立板正面',-11,11.5,11);
const lip=sample('圆筒前端面',8,-16,20.5),rib=sample('肋板侧面',1.7,-8,7);
const plinth=sample('底板上表面',-12,0,9.5),rim=sample('圆筒顶面',-3.5,0,24.8);
const floor=sample('底槽下表面',-18,0,2.95);
const saddle=sample('拱槽弧面',5.5,9,15.5);
const first=sample('前方槽底面',5.5,-9,18.75);
const p=sample('P 斜面',-10,0,16.5),q=sample('前侧 Q 斜面',15,-10,18.177);
const lower=sample('底槽顶面',0,0,10.5);
const top=sample('棱柱顶面',10,0,27);
const center=75/Math.sqrt(2);

export function studyFaces(key,index=0,build=false){
 const n=build?index:4;
 const ear=/^textbook13[ABC]$/.test(key);
 if(ear)return [sample('耳板正面',43,0,1),sample('支座底面',15,9,0),
   sample('耳板孔壁',43,8,key==='textbook13B'?31:27),sample('肋板正面',19,16,12)];
 const examples={
   textbook51:[[base,sample('底板正面',0,-16,1.6)],[upright,base],[rib,lip,upright,base],
    [lip,base,rib,upright,sample('中心孔壁',0,3,26),sample('左底板孔壁',-13.7,-10.5,1.6)]][Math.min(n,3)],
   textbook55:[[top,sample('棱柱正面',0,-14,8)],[p,top],[q,p,top],
    [lower,q,p,top],[p,lower,q,top]][n],
   textbook56:[[rim,plinth],[floor,rim,plinth],[first,floor,rim,plinth],
    [saddle,first,floor,rim,plinth],[first,saddle,floor,rim,plinth]][n],
   textbookObliqueCylinder:[sample('斜截面',0,0,27.5),sample('圆柱面',15,0,8),sample('底面',0,0,0)],
   textbookSlotCylinder:[sample('上槽底面',0,0,39),sample('上槽侧壁',6,0,44),sample('下部台阶面',9,0,12),sample('下部侧壁',6,0,6)],
   textbookKeyedShaft:[sample('键槽底面',0,0,16.5),sample('键槽长侧壁',0,3,18),sample('键槽圆弧侧壁',10,0,18),sample('轴端面',20,0,10)],
   textbookFlange:[sample('轮盘上表面',32,-62,20),sample('沉孔台阶面',center+13,-center,17),sample('轮毂端面',40,0,80),sample('肋板侧面',6,-60,30)],
   textbookValveAdapter:[sample('法兰端面',57,-32,0),sample('圆管端面',0,0,19),sample('孔内台阶面',57,0,17),sample('法兰顶面',50,0,41)]
 };
 const list=examples[key]||[];
 if(!build&&list.length>1){
   if(key==='textbook51')return index?[rib,base,upright,lip]:list;
   if(key==='textbook55'&&!index)return [lower,p,q,top];
   if(key==='textbook56')return index?list:[saddle,first,rim,plinth];
   if(index===1)return [list[1],list[0],...list.slice(2)];
 }
 return list;
}

export function studySet(book,key,index,build){
 if(!book)return [];
 const rows=[];
 for(const sample of studyFaces(key,index,build)){
   const hit=book.nearest(sample.point);
   // Never attach a textbook name to another wall on a modified model.
   if(!hit||hit.distance>.04||rows.some(r=>r.group===hit.group))continue;
   rows.push({...hit,name:sample.name});
 }
 return rows;
}
export function normalName(n){
 if(!n)return '曲面';
 if(Math.abs(n[2])>.999999)return '水平面';
 if(Math.abs(n[1])>.999999)return '正平面';
 if(Math.abs(n[0])>.999999)return '侧平面';
 if(Math.abs(n[2])<.00001)return '铅垂面';
 if(Math.abs(n[1])<.00001)return '正垂面';
 if(Math.abs(n[0])<.00001)return '侧垂面';
 return '一般位置平面';
}
export function namePick(pick,list){
 const row=list.find(r=>r.group===pick.group);
 const type=normalName(pick.group.normal);
 return {...pick,name:row?.name||type,type};
}
