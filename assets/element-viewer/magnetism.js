// Magnetism view for element-viewer-dark-glass.html.
// Kept in its own module so it can be swapped cleanly: Particle will rebuild the Magnetism mode separately.
// The viewer calls createMagnetism(ctx) once and uses the returned makeMagnet(parent) through factories.magnet.
// ctx must provide: THREE, RoundedBoxGeometry, TAU, PI, vec, mix, ramp, random, gaussian, direction,
//   physical, mesh, group, instances, place, contact, chips, $, families,
//   element(), fieldStrength(), polarity(), compact(), setAnchors(list).
export function createMagnetism(ctx){
const {THREE,RoundedBoxGeometry,TAU,PI,vec,mix,ramp,random,gaussian,direction,physical,mesh,group,instances,place,contact,chips,$}=ctx;
const families=ctx.families;

function fieldVector(point){
 const north=vec(1.16,0,0),south=vec(-1.16,0,0);
 const first=point.clone().sub(north),second=point.clone().sub(south);
 return first.multiplyScalar(1/Math.pow(Math.max(.13,first.length()),3))
  .addScaledVector(second,-1/Math.pow(Math.max(.13,second.length()),3)).normalize();
}
function makeMagnet(parent){
 const response={ferro:1,antiferro:.15,para:.1,dia:.035,unknown:0}[ctx.element().magnetic]??0;
 const description={ferro:"Ferromagnetic",antiferro:"Antiferromagnetic",
  para:"Paramagnetic",dia:"Diamagnetic",unknown:"Unknown"}[ctx.element().magnetic]||"Unknown";
 const assembly=group(parent);assembly.rotation.set(-.12,.18,.10);
 const bodyMat=physical(0x8397b4,.83,.29,{clearcoat:.25});
 const body=mesh(assembly,new RoundedBoxGeometry(2.42,.72,.78,6,.15),bodyMat);
 const endMats=[physical(0xfa7e83,.25,.23),physical(0x66d6e5,.23,.2)];
 const endCaps=[];
 for(const side of [-1,1]){
  const end=mesh(assembly,new RoundedBoxGeometry(.42,.745,.805,6,.13),endMats[side>0?0:1]);
  end.position.x=side*1.1;endCaps.push(end);
  const seam=mesh(assembly,new RoundedBoxGeometry(.045,.748,.806,3,.017),physical(0xb7c7da,.88,.2));
  seam.position.x=side*.92;
 }
 const stripe=mesh(assembly,new RoundedBoxGeometry(1.53,.027,.16,3,.012),
  physical(families[ctx.element().cat][0],.45,.26));
 stripe.position.y=.362;
 const axis=vec(0,1,0),quaternion=new THREE.Quaternion();
 const filings=[],filingCount=ctx.compact()?900:1500;
 const filingMaterial=physical(0xa8b6ca,.86,.29,{clearcoat:.14});
 const filingBatch=instances(assembly,new RoundedBoxGeometry(1,1,1,2,.29),filingMaterial,filingCount);
 const clumps=Array.from({length:48},(_,index)=>{
  const side=index%2?1:-1;
  const angle=random()*TAU;
  const rad=.24+random()*.55;
  const center=vec(side*(1.3+random()*.6),Math.cos(angle)*rad,Math.sin(angle)*rad);
  return {center,axis:fieldVector(center),spread:.055+random()*.15,side};
 });
 for(let index=0;index<filingCount;index++){
  const clump=clumps[Math.floor(random()*clumps.length)];
  const position=clump.center.clone().addScaledVector(clump.axis,gaussian()*.22);
  position.x+=gaussian()*clump.spread;
  position.y+=gaussian()*clump.spread;
  position.z+=gaussian()*clump.spread;
  if(Math.abs(position.x)<1.35&&Math.abs(position.y)<.44&&Math.abs(position.z)<.47)
   position.x=clump.side*(1.35+random()*.19);
  const resting=vec(position.x+gaussian()*.37,-.83+random()*.12,position.z+gaussian()*.35);
  const initial=direction();initial.y*=.13;initial.normalize();
  const field=fieldVector(position).addScaledVector(direction(),.17).normalize();
  filings.push({position,resting,initial,field,length:.062+random()*.135,
   width:.012+random()*.018,phase:random()*TAU,threshold:random()});
  const shade=.46+random()*.5;
  filingBatch.setColorAt(index,new THREE.Color(shade*.85,shade*.93,shade));
 }
 const arcs=[];
 for(let index=0;index<25;index++){
  const angle=index*2.39996;
  const radius=.64+Math.pow((index+.5)/25,.83)*1.5;
  const points=[];
  for(let step=0;step<=64;step++){
   const fraction=step/64,theta=PI*fraction;
   const x=1.22*Math.cos(theta)+.58*radius*Math.sin(2*theta);
   const radial=.25+radius*Math.sin(theta);
   points.push(vec(x,Math.cos(angle)*radial,Math.sin(angle)*radial));
  }
  const geometry=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),72,.008,6,false);
  const material=new THREE.ShaderMaterial({
   uniforms:{strength:{value:1},distanceFade:{value:Math.exp(-radius*.76)},sign:{value:1},time:{value:0}},
   vertexShader:`varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 vUV;uniform float strength,distanceFade,sign,time;
    void main(){
     float t=sign>0.?vUV.x:1.-vUV.x;
     vec3 tint=mix(vec3(1.,.36,.39),vec3(.21,.84,.94),smoothstep(0.,1.,t));
     float pulse=.72+.28*pow(.5+.5*cos(18.85*t-time*2.2),5.);
     float edge=.32+.68*pow(abs(2.*t-1.),1.7);
     gl_FragColor=vec4(tint,strength*distanceFade*pulse*edge);
    }`,
   transparent:true,depthWrite:false,blending:THREE.AdditiveBlending
  });
  mesh(assembly,geometry,material);arcs.push(material);
 }
 const shadow=contact(parent,-1.02,6,3.2);
 const position=vec(),alignment=vec(),size=vec();
 let fieldNow=ctx.fieldStrength(),signNow=ctx.polarity();
 ctx.setAnchors([vec(-1.26,.25,.1),vec(1.26,.25,.1),vec(-1.63,-.6,.4)]);
 function magnetChips(){
  chips([["Applied pole",ctx.polarity()>0?"S":"N",ctx.polarity()>0?"#74e7ef":"#ff9692"],
   ["Applied pole",ctx.polarity()>0?"N":"S",ctx.polarity()>0?"#ff9692":"#74e7ef"],
   ["Response",({ferro:"Strong",antiferro:"Opposed",para:"Weak +",dia:"Weak −",unknown:"Unknown"})[ctx.element().magnetic]||"Unknown","#c6afff"]]);
 }
 magnetChips();
 $("explanation").textContent=`${description}. `+({
  ferro:"The sample can develop a strong magnetization. Iron filings trace the combined field.",
  antiferro:"Opposing magnetic moments largely cancel. The filings mainly trace the applied field.",
  para:"The sample weakly reinforces an applied field. The filings themselves are iron.",
  dia:"The sample weakly opposes an applied field. The filings mainly show the external field.",
  unknown:"The sample response is unavailable. Only the applied field is illustrated."
 }[ctx.element().magnetic]||"The applied field is illustrated.")+" Pole colors mark the external field, not permanent poles of every element.";
 return (time,dt,pose)=>{
  fieldNow=pose?ctx.fieldStrength():mix(fieldNow,ctx.fieldStrength(),1-Math.exp(-dt*5));
  signNow=pose?ctx.polarity():mix(signNow,ctx.polarity(),1-Math.exp(-dt*5));
  const effective=fieldNow*(.54+.46*response);
  const flipAmount=Math.abs(signNow);
  endCaps[0].material=signNow>0?endMats[1]:endMats[0];
  endCaps[1].material=signNow>0?endMats[0]:endMats[1];
  endMats.forEach(material=>{
   material.emissive.copy(material.color);material.emissiveIntensity=.12*fieldNow;
  });
  for(let index=0;index<filings.length;index++){
   const item=filings[index];
   const amount=ramp(effective*flipAmount,item.threshold*.49,item.threshold*.49+.36);
   position.copy(item.resting).lerp(item.position,amount);
   position.y+=.012*amount*Math.sin(item.phase+time*1.6);
   alignment.copy(item.initial).lerp(item.field,amount).normalize();
   quaternion.setFromUnitVectors(axis,alignment);
   size.set(item.width,item.length,item.width*.68);
   place(filingBatch,index,position,size,quaternion);
  }
  filingBatch.instanceMatrix.needsUpdate=true;
  for(const material of arcs){
   material.uniforms.strength.value=effective*flipAmount*1.65;
   material.uniforms.sign.value=signNow;material.uniforms.time.value=time;
  }
 };
}

return {makeMagnet};
}
