// Magnetism view for element-viewer-dark-glass.html (Particle rebuild).
// The viewer calls createMagnetism(ctx) once and uses the returned makeMagnet(parent) through factories.magnet.
// ctx must provide: THREE, RoundedBoxGeometry, TAU, PI, vec, mix, ramp, random, gaussian, direction,
//   physical, mesh, group, instances, place, contact, chips, $, families,
//   element(), fieldStrength(), polarity(), compact(), setAnchors(list).
// Astra's sample arrows (makeSampleArrows), inlined unchanged from run 01a28200.
function makeSampleArrows(THREE, {
  type,
  sampleGroup,
  compact = false,
  reducedMotion = false
}) {
  const group = new THREE.Group();
  group.name = "sample-magnetic-arrows";
  group.renderOrder = 100;
  sampleGroup.add(group);

  const result = {
    group,
    drift: 0,
    lineBend: 0,
    update
  };

  const TAU = Math.PI * 2;
  const up = new THREE.Vector3(0, 1, 0);
  const direction = new THREE.Vector3();
  const target = new THREE.Quaternion();
  const arrows = [];

  let seed = 719331;
  let initialized = false;
  let strength = 0;
  let signedStrength = 0;

  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function enamel(color) {
    return new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0.12,
      roughness: 0.27,
      clearcoat: 0.65,
      clearcoatRoughness: 0.19,
      sheen: 0.15,
      sheenColor: new THREE.Color(color),
      emissive: new THREE.Color(color),
      emissiveIntensity: 0.12,
      transparent: true,
      opacity: 1,
      depthTest: false,
      depthWrite: false
    });
  }

  const visible = ["ferro", "antiferro", "para"].includes(type);

  if (visible) {
    const porcelain = enamel(0xeef3ff);
    const cyan = enamel(0x6fe3ee);
    const coral = enamel(0xff8f8b);
    const lavender = enamel(0xbca8f0);

    const small = type === "para";
    const scale = compact ? 1.22 : 1;

    const length = (small ? 0.116 : 0.158) * scale;
    const shaftRadius = (small ? 0.013 : 0.0175) * scale;
    const headRadius = shaftRadius * 2.05;
    const headLength = length * 0.36;
    const shaftLength = length - headLength;

    const shaftGeometry = new THREE.CylinderGeometry(
      shaftRadius,
      shaftRadius,
      shaftLength,
      16
    );

    const headGeometry = new THREE.ConeGeometry(
      headRadius,
      headLength,
      20
    );

    const heelGeometry = new THREE.SphereGeometry(
      shaftRadius,
      16,
      10
    );

    function part(parent, geometry, material, height, order) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.y = height;
      mesh.renderOrder = order;
      parent.add(mesh);
    }

    function addArrow(x, y, z, body, tip, angle, tilt) {
      const arrow = new THREE.Group();
      arrow.position.set(x, y, z);
      arrow.renderOrder = 100;
      group.add(arrow);

      part(arrow, shaftGeometry, body, -headLength / 2, 101);
      part(arrow, heelGeometry, body, -length / 2, 101);
      part(arrow, headGeometry, tip, shaftLength / 2, 102);

      const rest = new THREE.Vector3(
        Math.cos(angle) * Math.cos(tilt),
        Math.sin(angle) * Math.cos(tilt),
        Math.sin(tilt)
      ).normalize();

      arrow.quaternion.setFromUnitVectors(up, rest);

      arrows.push({
        arrow,
        rest,
        phase: random() * TAU,
        speed: 0.85 + random() * 0.45,
        response: 0.88 + random() * 0.12,
        turnSide: rest.y >= 0 ? 1 : -1
      });
    }

    if (type === "antiferro") {
      const spacing = compact ? 0.145 : 0.135;

      for (let row = 0; row < 2; row++) {
        for (let column = 0; column < 4; column++) {
          const positive = (column + row) % 2 === 0;
          const color = positive ? coral : cyan;

          addArrow(
            (column - 1.5) * spacing,
            row === 0 ? 0.125 : -0.125,
            row === 0 ? 0.035 : -0.035,
            color,
            color,
            positive ? Math.PI / 2 : -Math.PI / 2,
            0
          );
        }
      }

      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 160;

      const context = canvas.getContext("2d");
      context.fillStyle = "rgba(10,12,31,.90)";
      context.strokeStyle = "rgba(188,168,240,.60)";
      context.lineWidth = 3;
      context.beginPath();
      context.roundRect(5, 5, 502, 150, 38);
      context.fill();
      context.stroke();

      context.fillStyle = "#eef3ff";
      context.font = "64px Georgia, serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText("net ≈ 0", 256, 82);

      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;

      const label = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: texture,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          toneMapped: false
        })
      );

      const labelWidth = compact ? 0.88 : 0.67;
      label.scale.set(labelWidth, labelWidth * 160 / 512, 1);
      label.position.set(0, -0.52, 0.08);
      label.renderOrder = 105;
      label.name = "antiferromagnetic-net-zero";
      group.add(label);
    } else {
      const positions = [
        [-0.172,  0.180,  0.038],
        [ 0.014,  0.191, -0.062],
        [ 0.186,  0.157,  0.042],
        [-0.112,  0.009, -0.036],
        [ 0.112, -0.005,  0.068],
        [-0.182, -0.172,  0.046],
        [ 0.002, -0.187, -0.064],
        [ 0.180, -0.165,  0.032]
      ];

      positions.forEach(([x, y, z], index) => {
        const angle = index * 2.39996323 + random() * 0.48;
        const tilt = (random() - 0.5) * 0.92;

        addArrow(
          x, y, z,
          small ? lavender : porcelain,
          cyan,
          angle,
          tilt
        );
      });
    }
  }

  function update(fieldStrength0to1, polaritySign, t = 0, dt = 0) {
    const field = THREE.MathUtils.clamp(
      Number.isFinite(fieldStrength0to1) ? fieldStrength0to1 : 0,
      0,
      1
    );

    const sign = polaritySign < 0 ? -1 : 1;
    const step = Math.max(0, Math.min(dt, 0.1));
    const settle = reducedMotion || !initialized;
    const follow = settle ? 1 : 1 - Math.exp(-step * 6.5);

    strength += (field - strength) * follow;
    signedStrength += (field * sign - signedStrength) * follow;

    result.drift =
      type === "para" ? 0.042 * signedStrength :
      type === "dia" ? -0.03 * signedStrength :
      0;

    result.lineBend = type === "para" ? 0.72 * strength : 0;

    if (type !== "ferro" && type !== "para") {
      initialized = true;
      return;
    }

    const ferro = type === "ferro";

    for (const item of arrows) {
      const { arrow, rest, phase, speed, response, turnSide } = item;

      const alignment = ferro
        ? THREE.MathUtils.smoothstep(strength, 0, response)
        : strength * (0.46 + response * 0.12);

      const wobble = reducedMotion || ferro
        ? 0
        : 0.105 * Math.sin(t * speed * 1.65 + phase);

      const secondary = reducedMotion || ferro
        ? 0
        : 0.072 * Math.cos(t * speed * 1.21 + phase);

      const fieldDirection = strength > 0.00001
        ? THREE.MathUtils.clamp(signedStrength / strength, -1, 1)
        : sign;

      const swing = Math.sqrt(
        Math.max(0, 1 - fieldDirection * fieldDirection)
      );

      direction.set(
        rest.x * (1 - alignment) + alignment * fieldDirection,
        rest.y * (1 - alignment) + alignment * swing * turnSide + wobble,
        rest.z * (1 - alignment) + secondary
      );

      if (direction.lengthSq() < 0.000001) {
        direction.set(0, turnSide, 0);
      }

      direction.normalize();
      target.setFromUnitVectors(up, direction);

      if (settle) {
        arrow.quaternion.copy(target);
      } else {
        arrow.quaternion.slerp(
          target,
          1 - Math.exp(-step * (ferro ? 10 : 7) * speed)
        );
      }
    }

    initialized = true;
  }

  return result;
}

export function createMagnetism(ctx){
const {THREE,RoundedBoxGeometry,TAU,PI,vec,mix,random,direction,physical,mesh,group,instances,place,contact,chips,$}=ctx;
function makeMagnet(parent){
  /* ============================================================ *
   *  "Inside the Atom" — MAGNETISM mode
   *  Two modelled pole pieces, an element sample in the gap,
   *  and a picture that changes with element.magnetic.
   * ============================================================ */

  const CORAL_C=0xff8f8b,CYAN_C=0x6fe3ee,LAV_C=0xbca8f0;
  const CORAL_S="#ff9a95",CYAN_S="#7be9f1",LAV_S="#c6afff";
  const FONT='"Inter",system-ui,-apple-system,"Segoe UI",sans-serif';

  const KNOWN=["ferro","antiferro","para","dia"];
  const mode=(ctx.element()&&KNOWN.indexOf(ctx.element().magnetic)>=0)?ctx.element().magnetic:"unknown";
  const elName=(ctx.element()&&ctx.element().name)||"This element";
  const elSym=(ctx.element()&&ctx.element().sym)||"?";
  const PX=2.04,FACE=1.24;

  const clamp=(v,a,b)=>v<a?a:(v>b?b:v);
  const smooth=(e0,e1,x)=>{const t=clamp((x-e0)/(e1-e0),0,1);return t*t*(3-2*t);};

  const response={ferro:1,antiferro:.16,para:.52,dia:.36,unknown:0}[mode];
  const alignMax={ferro:1,antiferro:1,para:.34,dia:.30,unknown:0}[mode];
  const driftOf ={ferro:.16,antiferro:.015,para:.135,dia:-.11,unknown:0}[mode];
  const glowOf  ={ferro:1,antiferro:.02,para:.20,dia:.02,unknown:0}[mode];

  /* ---------------------- canvas text ---------------------- */
  function canvasTex(draw,w,h){
    const c=document.createElement("canvas");
    c.width=w;c.height=h;
    const g=c.getContext("2d");
    g.clearRect(0,0,w,h);
    draw(g,w,h);
    const tex=new THREE.CanvasTexture(c);
    tex.colorSpace=THREE.SRGBColorSpace;
    tex.anisotropy=4;
    tex.needsUpdate=true;
    return tex;
  }
  /* one big letter, "pole" beneath — clearly readable on a 4:3 plate */
  function poleTex(letter,color){
    return canvasTex(function(g,w,h){
      g.textAlign="center";g.textBaseline="middle";
      g.fillStyle=color;
      g.font="700 "+Math.round(h*0.46)+"px "+FONT;
      g.fillText(letter,w*0.5,h*0.36);
      g.globalAlpha=.88;
      g.font="600 "+Math.round(h*0.17)+"px "+FONT;
      g.fillText("pole",w*0.5,h*0.74);
    },512,384);
  }
  /* large crisp element symbol, small label beneath */
  function symbolTex(sym){
    return canvasTex(function(g,w,h){
      g.textAlign="center";g.textBaseline="middle";
      g.fillStyle="#eef3ff";
      g.font="700 "+Math.round(h*0.50)+"px "+FONT;
      g.fillText(sym,w*0.5,h*0.38);
      g.globalAlpha=.62;
      g.fillStyle="#9fb0cd";
      g.font="500 "+Math.round(h*0.145)+"px "+FONT;
      g.fillText("sample",w*0.5,h*0.82);
    },512,320);
  }
  function noteTex(title,l1,l2){
    return canvasTex(function(g,w,h){
      g.textAlign="center";g.textBaseline="middle";
      g.fillStyle="#eaf1ff";
      g.font="600 "+Math.round(h*0.22)+"px "+FONT;
      g.fillText(title,w*0.5,h*0.24);
      g.fillStyle="#a9bce0";
      g.font="500 "+Math.round(h*0.145)+"px "+FONT;
      g.fillText(l1,w*0.5,h*0.55);
      g.fillText(l2,w*0.5,h*0.80);
    },1024,420);
  }

  /* ---------------------- materials ---------------------- */
  const steel    =physical(0x8d9bb4,.86,.34,{clearcoat:.3});
  const darkSteel=physical(0x66748f,.92,.44,{clearcoat:.16});
  const glass    =physical(0x0c1233,.18,.22,{clearcoat:1,clearcoatRoughness:.06,transparent:true,opacity:.95});
  const faceCoral=physical(CORAL_C,.30,.20,{clearcoat:.9,clearcoatRoughness:.10,emissive:new THREE.Color(CORAL_C),emissiveIntensity:.15});
  const faceCyan =physical(CYAN_C ,.30,.20,{clearcoat:.9,clearcoatRoughness:.10,emissive:new THREE.Color(CYAN_C ),emissiveIntensity:.15});

  /* ---------------------- pole pieces ---------------------- */
  const poles=[];
  for(const side of [-1,1]){
    const g=group(parent);

    const body=mesh(g,new RoundedBoxGeometry(.64,1.02,.92,5,.10),steel);
    body.position.x=side*PX;

    const flange=mesh(g,new THREE.CylinderGeometry(.45,.45,.14,44),darkSteel);
    flange.rotation.z=PI/2;
    flange.position.x=side*(PX-.37);

    const shoe=mesh(g,new THREE.CylinderGeometry(.30,.37,.34,44,1),steel);
    shoe.rotation.z=side*PI/2;
    shoe.position.x=side*(FACE+.17);

    const cap=mesh(g,new THREE.CylinderGeometry(.303,.303,.07,44),faceCoral);
    cap.rotation.z=side*PI/2;
    cap.position.x=side*(FACE+.015);

    const ring=mesh(g,new THREE.TorusGeometry(.318,.026,10,44),faceCyan);
    ring.rotation.y=PI/2;
    ring.position.x=side*(FACE+.045);

    for(let i=0;i<4;i++){
      const bolt=mesh(g,new THREE.CylinderGeometry(.036,.036,.04,6),darkSteel);
      bolt.rotation.x=PI/2;
      bolt.position.set(side*PX+((i%2)?.19:-.19),(i<2?.32:-.32),.455);
    }
    poles.push({g,cap,ring});
  }

  /* ---------------------- pole labels ---------------------- *
   *  A plate well in front of the pole (z=0.60 > pole front
   *  0.46) so the letter is never hidden behind the pole face. */
  const texN=poleTex("N",CORAL_S), texS=poleTex("S",CYAN_S);
  const labelGroups=[];
  for(const side of [-1,1]){
    const g=group(parent);
    mesh(g,new RoundedBoxGeometry(.74,.56,.05,4,.06),glass);
    const pN=mesh(g,new THREE.PlaneGeometry(.66,.495),
      new THREE.MeshBasicMaterial({map:texN,transparent:true,depthWrite:false}));
    const pS=mesh(g,new THREE.PlaneGeometry(.66,.495),
      new THREE.MeshBasicMaterial({map:texS,transparent:true,depthWrite:false}));
    pN.position.z=.032; pS.position.z=.032;
    g.position.set(side*PX,.04,.60);
    pS.visible=false;
    labelGroups.push({pN,pS});
  }

  /* ---------------------- plinth + sample ---------------------- */
  const plinth=mesh(parent,new RoundedBoxGeometry(5.2,.14,2.0,4,.06),glass);
  plinth.position.y=-.58;

  const post=mesh(parent,new THREE.CylinderGeometry(.05,.065,.20,16),steel);
  post.position.y=-.42;

  contact(parent,-.665,6.4,3.2);

  /* clearer glass for the ordered samples so the arrows read */
  const sampleOpacity={ferro:.20,antiferro:.20,para:.30,dia:.28,unknown:.12}[mode];

  const sampleRoot=group(parent);
  const sampleMat=physical(0xdfe8fa,.06,.20,{
    transparent:true,opacity:sampleOpacity,
    clearcoat:1,clearcoatRoughness:.05,side:THREE.DoubleSide,
    depthWrite:false,envMapIntensity:1.15
  });
  const crystal=mesh(sampleRoot,new THREE.CylinderGeometry(.34,.42,.64,6,1),sampleMat);
  crystal.rotation.y=PI/6;
  crystal.renderOrder=4;

  const coreColor={ferro:CYAN_C,antiferro:LAV_C,para:LAV_C,dia:CORAL_C,unknown:LAV_C}[mode];
  const coreMat=physical(coreColor,.15,.4,{
    transparent:true,opacity:mode==="unknown"?.05:.10,depthWrite:false,
    emissive:new THREE.Color(coreColor),emissiveIntensity:.6
  });
  const core=mesh(sampleRoot,new THREE.CylinderGeometry(.21,.25,.56,6,1),coreMat);
  core.rotation.y=PI/6; core.renderOrder=3;

  /* specimen tag — big, crisp, clearly in front of the sample */
  const tag=group(sampleRoot);
  mesh(tag,new RoundedBoxGeometry(.60,.38,.05,4,.05),glass);
  const tagText=mesh(tag,new THREE.PlaneGeometry(.54,.3375),
    new THREE.MeshBasicMaterial({map:symbolTex(elSym),transparent:true,depthWrite:false}));
  tagText.position.z=.032;
  tag.position.set(0,-.40,.62);

  /* induced-pole glows */
  const glowMatC=physical(CYAN_C,.1,.3,{emissive:new THREE.Color(CYAN_C),emissiveIntensity:0,transparent:true,opacity:0,depthWrite:false});
  const glowMatR=physical(CORAL_C,.1,.3,{emissive:new THREE.Color(CORAL_C),emissiveIntensity:0,transparent:true,opacity:0,depthWrite:false});
  const glowGeo=new THREE.SphereGeometry(1,16,12);
  const glowCyan=mesh(sampleRoot,glowGeo,glowMatC);
  const glowCoral=mesh(sampleRoot,glowGeo,glowMatR);
  glowCyan.scale.set(.13,.27,.22); glowCoral.scale.set(.13,.27,.22);
  glowCyan.visible=false; glowCoral.visible=false;

  /* ---------------------- interior domains / spins ---------------------- *
   *  Bigger, brighter arrows. Rows alternate (parity from iy) so the
   *  antiferromagnetic pattern is unmistakable. Rendered above the
   *  glass (renderOrder 6) so they are never buried in haze.            */
  /* Astra's sample arrows replace the old pale domain arrows. */
  const arrows=makeSampleArrows(THREE,{type:mode,sampleGroup:sampleRoot,compact:ctx.compact(),
    reducedMotion:typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches});

  /* ---------------------- field lines ---------------------- */
  const lineMat=new THREE.ShaderMaterial({
    uniforms:{
      dirn:{value:1},time:{value:0},strength:{value:1},
      colA:{value:new THREE.Color(CORAL_C)},
      colB:{value:new THREE.Color(CYAN_C)}
    },
    vertexShader:`
      varying vec2 vUV;
      void main(){ vUV=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }
    `,
    fragmentShader:`
      varying vec2 vUV;
      uniform float dirn,time,strength;
      uniform vec3 colA,colB;
      void main(){
        float t = vUV.x;
        float tf = dirn>0.0 ? t : 1.0-t;
        vec3 tint = mix(colA,colB,smoothstep(0.0,1.0,tf));
        float pulse = 0.72+0.28*pow(0.5+0.5*cos(26.0*tf-time*2.4),6.0);
        float ends = smoothstep(0.0,0.10,t)*smoothstep(0.0,0.10,1.0-t);
        gl_FragColor = vec4(tint, strength*pulse*ends*0.62);
      }
    `,
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending
  });

  const lineGroup=group(parent);
  const arrowMat=new THREE.MeshBasicMaterial({
    transparent:true,depthWrite:false,
    blending:THREE.AdditiveBlending,toneMapped:false
  });
  const maxArrows=(ctx.compact()?8:9)*(ctx.compact()?3:4)*3;
  const arrowBatch=instances(parent,new THREE.ConeGeometry(.038,.105,6),arrowMat,maxArrows);

  const arrowData=[];
  (function buildLines(){
    if(mode==="unknown"){ arrowBatch.count=0; return; }
    const az=ctx.compact()?8:9;
    const radii=ctx.compact()?[.22,.52,.82]:[.16,.39,.63,.87];
    const SEG=ctx.compact()?34:44;
    for(let a=0;a<az;a++){
      const phi=a/az*TAU+0.24;
      for(let r=0;r<radii.length;r++){
        const R=radii[r], pts=[];
        for(let i=0;i<=SEG;i++){
          const t=i/SEG;
          const x=-FACE+0.03+(2*FACE-0.06)*t;
          const pinch=Math.exp(-(x*x)/(0.62*0.62));
          let rad=R*Math.pow(Math.sin(PI*t),0.85);
          if(mode==="ferro")      rad*=(1-0.80*pinch);
          else if(mode==="para")  rad*=(1-0.72*pinch);   /* Astra lineBend 0.72 at full field (was 0.70) */   /* clearly bends inward, still < ferro */
          else if(mode==="dia")   rad*=(1+0.92*pinch);
          else if(mode==="antiferro") rad*=0.42*(1-0.22*pinch);
          pts.push(vec(x,Math.cos(phi)*rad,Math.sin(phi)*rad));
        }
        const curve=new THREE.CatmullRomCurve3(pts);
        mesh(lineGroup,new THREE.TubeGeometry(curve,SEG,0.0075,5,false),lineMat);
        const n=3;
        for(let k=0;k<n;k++){
          const t=(k+0.5)/n;
          arrowData.push({
            p:curve.getPointAt(t),
            tan:curve.getTangentAt(t).normalize(),
            t:t
          });
        }
      }
    }
    arrowBatch.count=arrowData.length;
  })();

  /* ---------------------- iron filings ---------------------- */
  const filingCount=ctx.compact()?200:440;
  const filingMat=physical(0x9db0c8,.8,.35,{clearcoat:.2});
  const filingBatch=instances(parent,new THREE.BoxGeometry(1,1,1),filingMat,filingCount);
  filingBatch.visible=(mode!=="unknown");

  const spikes=[];
  for(let i=0;i<9;i++){
    const s=i%2?1:-1;
    spikes.push(vec(s,(random()-.5)*1.6,(random()-.5)*1.6).normalize());
  }
  const filings=[];
  for(let i=0;i<filingCount;i++){
    const rest=vec((random()-.5)*4.4,-.505+random()*.014,(random()-.5)*1.5);
    const sp=spikes[Math.floor(random()*spikes.length)];
    const dist=.46+Math.pow(random(),1.6)*.40;
    const attach=vec(sp.x*dist,sp.y*dist*.8,sp.z*dist*.8).addScaledVector(direction(),.035);
    filings.push({
      rest,attach,spin:direction(),phase:random()*TAU,thr:random(),
      len:.05+random()*.07,wid:.012+random()*.012
    });
    const shade=.48+random()*.46;
    filingBatch.setColorAt(i,new THREE.Color(shade*.86,shade*.92,shade));
  }

  /* ---------------------- unknown plaque ---------------------- */
  if(mode==="unknown"){
    const pg=group(parent);
    mesh(pg,new RoundedBoxGeometry(2.08,.90,.05,4,.06),glass);
    const txt=mesh(pg,new THREE.PlaneGeometry(1.98,.812),
      new THREE.MeshBasicMaterial({
        map:noteTex(elName+" ("+elSym+")",
                     "exists for only a moment,",
                     "or is too rare to be measured."),
        transparent:true,depthWrite:false
      }));
    txt.position.z=.032;
    pg.position.set(0,.82,.30);
  }

  /* ---------------------- anchors / chips / caption ---------------------- */
  ctx.setAnchors([vec(-PX,.02,.60),vec(0,.0,.55),vec(PX,.02,.60)]);

  const plainWord={
    ferro:"strongly magnetic",
    antiferro:"opposing spins cancel",
    para:"weakly attracted",
    dia:"weakly repelled",
    unknown:"not measured"
  }[mode];

  function chipSet(){
    chips([
      ["Left pole",ctx.polarity()>0?"N":"S",ctx.polarity()>0?"#ff9692":"#7be9f1"],
      ["Sample",elSym+" · "+plainWord,"#c6afff"],
      ["Right pole",ctx.polarity()>0?"S":"N",ctx.polarity()>0?"#7be9f1":"#ff9692"]
    ]);
  }
  chipSet();

  $("explanation").textContent={
    ferro:elName+" is pulled strongly toward the magnet. Its tiny magnetic regions line up and it becomes a magnet itself.",
    para:elName+" is pulled toward the magnet, but only weakly.",
    dia:elName+" is pushed away slightly. Its electrons resist the magnet's field.",
    antiferro:"Inside "+elName+", neighboring magnetic atoms point opposite ways and cancel out, so it barely reacts.",
    unknown:elName+" exists for only a moment, or is too rare, so its magnetism has never been measured."
  }[mode];

  /* ---------------------- update ---------------------- */
  let fieldNow=ctx.fieldStrength(), signNow=ctx.polarity(), lastPolarity=ctx.polarity(), sampleX=0;
  const q=new THREE.Quaternion(), up=vec(0,1,0);
  const tmpA=vec(), target=vec(), align=vec();
  const cr=((CORAL_C>>16)&255)/255, cg=((CORAL_C>>8)&255)/255, cb=(CORAL_C&255)/255;
  const dr=((CYAN_C>>16)&255)/255, dg=((CYAN_C>>8)&255)/255, db=(CYAN_C&255)/255;

  return function update(time,dt,pose){
    const step=Math.min(dt>0?dt:0,0.1);
    const k=pose?1:1-Math.exp(-step*7);
    fieldNow+=(ctx.fieldStrength()-fieldNow)*k;
    signNow+=(ctx.polarity()-signNow)*k;

    const f=clamp(fieldNow,0,1);
    const dirSign=ctx.polarity()>0?1:-1;      // field runs +x when the left pole is N
    const effective=f*response;
    const dim=(mode==="unknown")?.45:1;

    if(lastPolarity!==ctx.polarity()){ lastPolarity=ctx.polarity(); chipSet(); }

    /* pole labels & enamel faces */
    labelGroups[0].pN.visible=ctx.polarity()>0; labelGroups[0].pS.visible=ctx.polarity()<0;
    labelGroups[1].pN.visible=ctx.polarity()<0; labelGroups[1].pS.visible=ctx.polarity()>0;
    poles[0].cap.material = ctx.polarity()>0?faceCoral:faceCyan;
    poles[1].cap.material = ctx.polarity()>0?faceCyan:faceCoral;
    const glowI=(.10+.6*f)*dim;
    faceCoral.emissiveIntensity=glowI;
    faceCyan.emissiveIntensity=glowI;

    /* field lines */
    lineMat.uniforms.dirn.value=signNow>=0?1:-1;
    lineMat.uniforms.time.value=pose?0:time;
    lineMat.uniforms.strength.value=(mode==="unknown")?0:f*(.7+.5*Math.min(1,response*.9));

    /* arrowheads */
    for(let i=0;i<arrowData.length;i++){
      const d=arrowData[i];
      tmpA.copy(d.tan).multiplyScalar(dirSign);
      q.setFromUnitVectors(up,tmpA);
      place(arrowBatch,i,d.p,1,q);
      const tf=dirSign>0?d.t:1-d.t;
      const m=smooth(0,1,tf);
      arrowBatch.setColorAt(i,new THREE.Color(
        cr+(dr-cr)*m, cg+(dg-cg)*m, cb+(db-cb)*m
      ));
    }
    if(arrowData.length){
      arrowBatch.instanceMatrix.needsUpdate=true;
      if(arrowBatch.instanceColor) arrowBatch.instanceColor.needsUpdate=true;
    }
    arrowMat.opacity=(mode==="unknown")?0:clamp(f*1.1,0,1);
    arrowBatch.visible=(mode!=="unknown"&&f>0.01);

    /* interior arrows (Astra) */
    arrows.update(f,ctx.polarity(),pose?0:time,pose?0:step);

    /* sample drift */
    const targetX=(mode==="para"||mode==="dia")?-arrows.drift:-dirSign*driftOf*f;
    sampleX+=(targetX-sampleX)*(pose?1:1-Math.exp(-step*4.5));
    sampleRoot.position.x=sampleX;

    /* induced pole glow */
    const endGlow=glowOf*f;
    glowCyan.position.x=-dirSign*.40;
    glowCoral.position.x= dirSign*.40;
    glowMatC.emissiveIntensity=endGlow*1.8;
    glowMatR.emissiveIntensity=endGlow*1.8;
    glowMatC.opacity=Math.min(.95,endGlow);
    glowMatR.opacity=Math.min(.95,endGlow);
    glowCyan.visible=glowCoral.visible=endGlow>0.01;


    /* iron filings */
    if(filingBatch.visible){
      for(let i=0;i<filings.length;i++){
        const it=filings[i];
        let amount=0;
        if(mode==="ferro"){
          amount=clamp((effective*1.35-it.thr*.5)*1.7,0,1);
        }
        tmpA.copy(it.rest);
        if(amount>0){
          target.copy(it.attach); target.x+=sampleX;
          tmpA.lerp(target,amount);
          if(!pose) tmpA.y+=Math.sin(time*2.2+it.phase)*.008*amount;
          align.copy(it.attach).normalize();
          align.y*=.55; align.normalize();
          align.lerp(it.spin,0.12).normalize();
        }else{
          const lean=(mode==="para"?.6:mode==="ferro"?.45:mode==="dia"?.14:mode==="antiferro"?.3:0)*f;
          align.copy(it.spin).lerp(vec(dirSign,0,0),lean).normalize();
          align.y*=.25; align.normalize();
        }
        q.setFromUnitVectors(up,align);
        target.set(it.wid,it.len,it.wid);
        place(filingBatch,i,tmpA,target,q);
      }
      filingBatch.instanceMatrix.needsUpdate=true;
    }
  };
}


return {makeMagnet};
}
