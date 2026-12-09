// The drone viewer (work/drone/). Moved out of the page so all three scripts can be
// deferred and the CSP needs no inline hash.
(function(){
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.getElementById('stage');
let renderer;
try{
  renderer = new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
}catch(e){document.getElementById('err').style.display='grid';return;}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32,1,0.1,100);
const controls = new THREE.OrbitControls(camera,renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = .08;
controls.enablePan = false; controls.minDistance = 4; controls.maxDistance = 22;
controls.target.set(0,0.55,0);
controls.autoRotate = !reduce; controls.autoRotateSpeed = 0.8;

/* lights */
scene.add(new THREE.HemisphereLight(0xffffff,0x9aa3ab,0.75));
const key = new THREE.DirectionalLight(0xffffff,1.6);
key.position.set(4,8,5); key.castShadow = true;
key.shadow.mapSize.set(2048,2048);
Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:1,far:25});
key.shadow.radius = 6; key.shadow.bias = -0.0005;
scene.add(key);
const rim = new THREE.DirectionalLight(0xdfe8ff,0.6); rim.position.set(-6,3,-5); scene.add(rim);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.ShadowMaterial({opacity:.16}));
floor.rotation.x = -Math.PI/2; floor.position.y = -0.62; floor.receiveShadow = true; scene.add(floor);

/* materials */
const M = {
  shell:new THREE.MeshStandardMaterial({color:new THREE.Color(0x3b424b).convertSRGBToLinear(),roughness:.45,metalness:.15}),
  shellDark:new THREE.MeshStandardMaterial({color:new THREE.Color(0x262b32).convertSRGBToLinear(),roughness:.55}),
  black:new THREE.MeshStandardMaterial({color:0x202326,roughness:.5,metalness:.2}),
  metal:new THREE.MeshStandardMaterial({color:new THREE.Color(0xb9c1c9).convertSRGBToLinear(),roughness:.25,metalness:.9}),
  copper:new THREE.MeshStandardMaterial({color:0xb87333,roughness:.35,metalness:.9}),
  pcb:new THREE.MeshStandardMaterial({color:0x1d4f3a,roughness:.55}),
  pcbBlue:new THREE.MeshStandardMaterial({color:0x1d3550,roughness:.55}),
  chip:new THREE.MeshStandardMaterial({color:0x151719,roughness:.4}),
  gold:new THREE.MeshStandardMaterial({color:0xd4a64a,roughness:.3,metalness:.9}),
  orange:new THREE.MeshStandardMaterial({color:new THREE.Color(0xa855f7).convertSRGBToLinear(),roughness:.4}),
  lens:new THREE.MeshStandardMaterial({color:0x0b1a2a,roughness:.05,metalness:.6}),
  battery:new THREE.MeshStandardMaterial({color:new THREE.Color(0x565e69).convertSRGBToLinear(),roughness:.45}),
  led:new THREE.MeshStandardMaterial({color:0x58d68d,emissive:0x2ecc71,emissiveIntensity:.8}),
  wire:new THREE.MeshStandardMaterial({color:0xc0392b,roughness:.6}),
  wire2:new THREE.MeshStandardMaterial({color:0x222222,roughness:.6}),
  navG:new THREE.MeshStandardMaterial({color:0x0b1a12,emissive:new THREE.Color(0x19ff86).convertSRGBToLinear(),emissiveIntensity:2.2,roughness:.3}),
  navR:new THREE.MeshStandardMaterial({color:0x1a0b0b,emissive:new THREE.Color(0xff2d55).convertSRGBToLinear(),emissiveIntensity:2.2,roughness:.3}),
  navW:new THREE.MeshStandardMaterial({color:0x151719,emissive:new THREE.Color(0xc9b7ff).convertSRGBToLinear(),emissiveIntensity:2.6,roughness:.3}),
  mai:(()=>{const t=new THREE.TextureLoader().load('mai-logo.webp');t.encoding=THREE.sRGBEncoding;t.anisotropy=4;
    return new THREE.MeshStandardMaterial({map:t,transparent:true,roughness:.5,metalness:0,depthWrite:false});})()
};

function roundedSlab(w,d,h,r,mat){
  const s = new THREE.Shape(), x=-w/2, y=-d/2;
  s.moveTo(x+r,y); s.lineTo(x+w-r,y); s.quadraticCurveTo(x+w,y,x+w,y+r);
  s.lineTo(x+w,y+d-r); s.quadraticCurveTo(x+w,y+d,x+w-r,y+d);
  s.lineTo(x+r,y+d); s.quadraticCurveTo(x,y+d,x,y+d-r);
  s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y);
  const bev = Math.min(h*0.35,0.06);
  const g = new THREE.ExtrudeGeometry(s,{depth:h-bev*2,bevelEnabled:true,bevelThickness:bev,bevelSize:bev,bevelSegments:10,curveSegments:32});
  g.translate(0,0,-(h-bev*2)/2); g.rotateX(-Math.PI/2);
  return mesh(g,mat);
}
function mesh(g,m){const o=new THREE.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;return o;}
function box(w,h,d,m){return mesh(new THREE.BoxGeometry(w,h,d),m);}
function cyl(rt,rb,h,m,seg=56){return mesh(new THREE.CylinderGeometry(rt,rb,h,seg),m);}

const parts = [];
const pickables = [];
function addPart(name,desc,base,offset,build,labelOffset){
  const g = new THREE.Group();
  build(g);
  g.userData = {name,base:new THREE.Vector3(...base),off:new THREE.Vector3(...offset),
    label:new THREE.Vector3(...(labelOffset||[0,0.3,0])),key:name};
  g.position.copy(g.userData.base);
  scene.add(g);
  g.traverse(o=>{if(o.isMesh){o.userData.part=g;pickables.push(o);}});
  parts.push({group:g,name,desc});
  return g;
}

/* ---- main frame / lower shell (fixed) ---- */
addPart('Main frame','Lower shell that carries the arms, boards and battery bay.',[0,0,0],[0,0,0],g=>{
  const b = roundedSlab(1.5,2.3,0.34,0.32,M.shell); b.position.y = 0; g.add(b);
  const vent = box(0.9,0.02,0.5,M.shellDark); vent.position.set(0,-0.17,0.1); g.add(vent);
  // front sensors
  [-0.35,0.35].forEach(x=>{const s=cyl(0.075,0.075,0.05,M.lens,24); s.rotation.x=Math.PI/2; s.position.set(x,0.02,1.16); g.add(s);});
  // arm hinges
  [[1,1],[-1,1],[1,-1],[-1,-1]].forEach(([sx,sz])=>{const h=cyl(0.11,0.11,0.3,M.shellDark,20);h.position.set(sx*0.68,0,sz*0.95);g.add(h);});
},[0,-0.1,0.3]);

/* ---- ESC board ---- */
addPart('ESC board','Electronic speed controllers that drive the four brushless motors.',[0,0.2,0.15],[0,0.85,0],g=>{
  const b = box(1.05,0.035,1.1,M.pcbBlue); g.add(b);
  for(let i=0;i<4;i++){const c=box(0.16,0.05,0.16,M.chip);c.position.set(i%2?0.3:-0.3,0.04,i<2?0.3:-0.3);g.add(c);}
  for(let i=0;i<8;i++){const c=box(0.05,0.04,0.09,M.metal);c.position.set(-0.42+i*0.12,0.035,-0.47);g.add(c);}
  // power wires to battery bay
  const w1=cyl(0.025,0.025,0.6,M.wire,10); w1.rotation.x=Math.PI/2; w1.position.set(0.1,0.02,-0.8); g.add(w1);
  const w2=cyl(0.025,0.025,0.6,M.wire2,10); w2.rotation.x=Math.PI/2; w2.position.set(-0.1,0.02,-0.8); g.add(w2);
});

/* ---- flight controller ---- */
addPart('Flight controller','Main processor with IMU, gyro and barometer. Keeps the drone level.',[0,0.28,0.15],[0,1.6,0],g=>{
  g.add(box(0.95,0.035,1.0,M.pcb));
  const soc=box(0.3,0.05,0.3,M.chip); soc.position.set(0,0.04,0.05); g.add(soc);
  const imu=box(0.12,0.04,0.12,M.chip); imu.position.set(0.3,0.035,-0.25); g.add(imu);
  const sh=box(0.32,0.06,0.22,M.metal); sh.position.set(-0.24,0.045,-0.25); g.add(sh);
  const led=box(0.04,0.03,0.04,M.led); led.position.set(0.38,0.04,0.38); g.add(led);
  for(let i=0;i<6;i++){const p=box(0.03,0.02,0.07,M.gold);p.position.set(-0.4+i*0.07,0.03,0.43);g.add(p);}
});

/* ---- GPS ---- */
addPart('GPS + compass','Satellite positioning for hover hold and return-to-home.',[0,0.38,0.35],[0,2.3,0],g=>{
  const b=box(0.48,0.06,0.48,M.pcb); g.add(b);
  const ant=box(0.34,0.06,0.34,M.gold); ant.position.y=0.06; g.add(ant);
  const cer=box(0.26,0.04,0.26,M.shellDark); cer.position.y=0.1; g.add(cer);
});

/* ---- top shell ---- */
const navLights = [];
let navT = 0;
function navLight(parent,mat,pos,r){
  const m = new THREE.Mesh(new THREE.SphereGeometry(r||0.055,28,20),mat);
  m.position.set(...pos); parent.add(m);
  const halo = new THREE.PointLight(mat.emissive.getHex(),0,2.4,2); halo.position.copy(m.position); parent.add(halo);
  navLights.push({mesh:m,halo:halo,base:mat.emissiveIntensity});
  return m;
}

addPart('Top cover','Protective shell with cooling channels and status light.',[0,0.38,0],[0,3.05,0],g=>{
  const t = roundedSlab(1.42,2.2,0.2,0.3,M.shell); g.add(t);
  const ridge = roundedSlab(0.8,1.3,0.06,0.2,M.shellDark); ridge.position.y=0.11; g.add(ridge);
  const l=box(0.14,0.02,0.04,M.led); l.position.set(0,0.12,-0.9); g.add(l);
  const badge=new THREE.Mesh(new THREE.PlaneGeometry(0.52,0.52),M.mai);
  badge.rotation.x=-Math.PI/2; badge.position.set(0,0.1425,0.12); g.add(badge);
  [[0.56,0.86],[0.56,-0.86],[-0.56,0.86],[-0.56,-0.86]].forEach(([x,z])=>{
    navLight(g, x>0?M.navG:M.navR, [x,0.105,z], 0.055);
  });
},[0,0.35,0]);

/* ---- battery ---- */
addPart('_strobe','', [0,0,0],[0,0,0], g=>{ navLight(g, M.navW, [0,-0.02,1.12], 0.045); });

addPart('Battery','Swappable LiPo pack that slides into the rear bay.',[0,0.12,-1.05],[0,0.15,-2.2],g=>{
  const b = roundedSlab(0.95,0.75,0.36,0.12,M.battery); g.add(b);
  for(let i=0;i<4;i++){const d=box(0.1,0.02,0.04,i<3?M.led:M.shellDark);d.position.set(-0.2+i*0.13,0.19,-0.25);g.add(d);}
  const grip=box(0.5,0.03,0.08,M.shellDark); grip.position.set(0,0.19,0.15); g.add(grip);
});

/* ---- gimbal + camera ---- */
addPart('Gimbal camera','3-axis stabilised camera that keeps footage smooth.',[0,-0.18,1.25],[0,-0.25,1.7],g=>{
  const yoke=box(0.5,0.08,0.12,M.black); yoke.position.y=0.12; g.add(yoke);
  [-0.22,0.22].forEach(x=>{const s=box(0.06,0.24,0.12,M.black);s.position.set(x,0,0);g.add(s);});
  const cam=roundedSlab(0.36,0.32,0.3,0.1,M.black); cam.position.set(0,-0.02,0.03); g.add(cam);
  const lens=cyl(0.11,0.12,0.08,M.metal,32); lens.rotation.x=Math.PI/2; lens.position.set(0,-0.02,0.22); g.add(lens);
  const glass=cyl(0.085,0.085,0.02,M.lens,32); glass.rotation.x=Math.PI/2; glass.position.set(0,-0.02,0.27); g.add(glass);
},[0,0.35,0]);

/* ---- arms, motors, props ---- */
const arms = [[1,1,'front right'],[-1,1,'front left'],[1,-1,'rear right'],[-1,-1,'rear left']];
const props = [];
arms.forEach(([sx,sz,lab],i)=>{
  const A = new THREE.Vector3(sx*0.68,0,sz*0.95);
  const dir = new THREE.Vector3(sx*1,0,sz*0.72).normalize();
  const L = 1.55;
  const tip = A.clone().addScaledVector(dir,L);
  const ang = Math.atan2(-dir.z,dir.x);

  addPart(i===0?'Folding arms':'_arm'+i,'Lightweight arms that fold flat for transport.',[A.x,A.y,A.z],[dir.x*0.55,0,dir.z*0.55],g=>{
    const arm = box(L,0.11,0.17,M.shell); arm.position.copy(dir.clone().multiplyScalar(L/2)); arm.rotation.y=ang; g.add(arm);
    if(sz>0){const leg=box(0.08,0.42,0.1,M.shell); leg.position.copy(dir.clone().multiplyScalar(L-0.05)); leg.position.y=-0.3; leg.rotation.y=ang; g.add(leg);}
    else{const leg=box(0.08,0.38,0.1,M.shellDark); leg.position.copy(dir.clone().multiplyScalar(L*0.55)); leg.position.y=-0.24; leg.rotation.y=ang; g.add(leg);}
  },[dir.x*0.8,0.25,dir.z*0.8]);

  addPart(i===0?'Brushless motors':'_motor'+i,'Four high-efficiency outrunner motors.',[tip.x,0.12,tip.z],[dir.x*1.2,0.45,dir.z*1.2],g=>{
    const bell=cyl(0.17,0.17,0.2,M.black,56); g.add(bell);
    const ring=cyl(0.175,0.175,0.05,M.copper,56); ring.position.y=-0.05; g.add(ring);
    const cap=cyl(0.06,0.08,0.06,M.metal,40); cap.position.y=0.13; g.add(cap);
  },[0,0.3,0]);

  addPart(i===0?'Propellers':'_prop'+i,'Quick-release props, tuned for quiet flight.',[tip.x,0.29,tip.z],[dir.x*1.5,1.3,dir.z*1.5],g=>{
    const rot = new THREE.Group(); g.add(rot);
    const hub=cyl(0.07,0.07,0.06,M.black,40); rot.add(hub);
    [0,Math.PI].forEach(a=>{
      const bl=new THREE.Group(); bl.rotation.y=a;
      const blade=box(0.62,0.018,0.12,M.black); blade.position.x=0.36; blade.rotation.x=(sx*sz>0?1:-1)*0.18; bl.add(blade);
      const t=box(0.1,0.02,0.12,M.orange); t.position.x=0.65; t.rotation.x=blade.rotation.x; bl.add(t);
      rot.add(bl);
    });
    props.push({rot,dirSign:(sx*sz>0?1:-1)});
  },[0,0.25,0]);
});

/* list + labels for named parts */
const named = parts.filter(p=>!p.name.startsWith('_'));
const listEl = document.getElementById('list');
const labelsEl = document.getElementById('labels');
named.forEach(p=>{
  const li=document.createElement('li'); li.innerHTML=`<b>${p.name}</b><span>${p.desc}</span>`;
  li.addEventListener('mouseenter',()=>setHot(p.name)); li.addEventListener('mouseleave',()=>setHot(null));
  listEl.appendChild(li); p.li=li;
  const t=document.createElement('div'); t.className='tag'; t.textContent=p.name; labelsEl.appendChild(t); p.tag=t;
});
function groupKey(g){const n=g.userData.name;return n.startsWith('_arm')?'Folding arms':n.startsWith('_motor')?'Brushless motors':n.startsWith('_prop')?'Propellers':n;}

let hot=null;
function setHot(name){
  if(hot===name)return; hot=name;
  parts.forEach(p=>{
    const on = name && groupKey(p.group)===name;
    p.group.traverse(o=>{ if(o.isMesh){
      if(!o.userData.baseEm){o.userData.baseEm=o.material;}
      if(on){ if(!o.userData.hotMat){o.userData.hotMat=o.userData.baseEm.clone();o.userData.hotMat.emissive=new THREE.Color(0xc084fc);o.userData.hotMat.emissiveIntensity=.35;} o.material=o.userData.hotMat; }
      else o.material=o.userData.baseEm;
    }});
  });
  named.forEach(p=>{const on=p.name===name;p.li.classList.toggle('hot',on);p.tag.classList.toggle('hot',on);});
}

/* explode state */
const slider = document.getElementById('explode');
const toggle = document.getElementById('toggle');
let e = reduce?0:1, target = 0;
slider.value = e;
slider.addEventListener('input',()=>{target=+slider.value; if(reduce)e=target;});
toggle.addEventListener('click',()=>{target = target>0.5?0:1; if(reduce)e=target;});
let showNames=true;
const namesBtn=document.getElementById('names');
namesBtn.addEventListener('click',()=>{showNames=!showNames;namesBtn.setAttribute('aria-pressed',showNames);});
const spinBtn=document.getElementById('spin');
spinBtn.setAttribute('aria-pressed',controls.autoRotate);
spinBtn.addEventListener('click',()=>{controls.autoRotate=!controls.autoRotate;spinBtn.setAttribute('aria-pressed',controls.autoRotate);});

const ease = t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;

/* hover picking. A touch screen has no hover, so there a tap names the part
   (a drag still turns the drone), and the name stays until the next tap. */
const ray=new THREE.Raycaster(), mouse=new THREE.Vector2();
function pick(ev){
  const r=renderer.domElement.getBoundingClientRect();
  mouse.set(((ev.clientX-r.left)/r.width)*2-1,-((ev.clientY-r.top)/r.height)*2+1);
  ray.setFromCamera(mouse,camera);
  const hit=ray.intersectObjects(pickables,false)[0];
  setHot(hit?groupKey(hit.object.userData.part):null);
  return hit;
}
renderer.domElement.addEventListener('pointermove',ev=>{
  if(ev.pointerType==='touch') return;
  renderer.domElement.style.cursor=pick(ev)?'pointer':'grab';
});
renderer.domElement.addEventListener('pointerleave',ev=>{ if(ev.pointerType!=='touch') setHot(null); });
let tapStart=null;
renderer.domElement.addEventListener('pointerdown',ev=>{ tapStart=ev.pointerType==='touch'?[ev.clientX,ev.clientY]:null; });
renderer.domElement.addEventListener('pointerup',ev=>{
  if(tapStart && Math.hypot(ev.clientX-tapStart[0],ev.clientY-tapStart[1])<8) pick(ev);
  tapStart=null;
});

/* sizing */
let fitSphere = null;
function measure(){
  scene.updateMatrixWorld(true);
  const b = new THREE.Box3();
  parts.forEach(p=>b.expandByObject(p.group));
  fitSphere = b.getBoundingSphere(new THREE.Sphere());
  return fitSphere;
}
// visFrac: the share of the screen height the drone can use (the rest is
// under the controls panel on a phone).
function fitDistance(aspect, visFrac=1){
  const s = fitSphere || measure();
  const vFov = camera.fov*Math.PI/180;
  const hFov = 2*Math.atan(Math.tan(vFov/2)*aspect);
  const vVis = 2*Math.atan(Math.tan(vFov/2)*visFrac);
  const f = Math.min(vVis,hFov);
  const margin = aspect/visFrac > 1.3 ? 1.12 : 1.5;
  return (s.radius/Math.sin(f/2))*margin;
}
function resize(){
  const w=innerWidth,h=innerHeight;
  renderer.setSize(w,h); camera.aspect=w/h;
  // On a phone the panel spans the bottom of the screen and used to cover the
  // drone. Fit the drone to the space above the panel and shift the view up so
  // it is centred there.
  const panel = document.querySelector('.panel').getBoundingClientRect();
  // A phone on its side has the panel down the left instead.
  const covered = panel.width > w*0.8 ? Math.max(0, h - panel.top) : 0;
  const coveredLeft = !covered && panel.height > h*0.6 ? panel.right : 0;
  if (covered || coveredLeft) camera.setViewOffset(w, h, -coveredLeft/2, covered/2, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  const d = fitDistance((w - coveredLeft)/h, (h - covered)/h);
  controls.maxDistance = d*2.2;
  controls.target.y = 0.55;
  // Set the target first, then place the camera along a fixed three-quarter
  // direction at the fitted distance. Doing it the other way round left the
  // camera measured against a target that then moved.
  const dir = new THREE.Vector3(0.62,0.47,0.77).normalize();
  camera.position.copy(controls.target).addScaledVector(dir,d);
  camera.lookAt(controls.target);
  controls.update();
}
camera.position.set(6,4.6,7.5);
addEventListener('resize',resize); resize();

/* The hint is for people who have not realised the drone is draggable. The
   first interaction of any kind proves they have, so it leaves. */
(function(){
  const hint=document.getElementById('hint'); if(!hint) return;
  let gone=false;
  const dismiss=()=>{ if(gone) return; gone=true; hint.classList.add('gone');
    setTimeout(()=>hint.remove(),400); };
  ['pointerdown','wheel','touchstart','keydown'].forEach(e=>addEventListener(e,dismiss,{once:true,passive:true}));
  setTimeout(dismiss,7000);
})();

/* loop */
const v3=new THREE.Vector3(), clock=new THREE.Clock();
function frame(){
  const dt=Math.min(clock.getDelta(),0.05);
  if(!reduce) e += (target-e)*Math.min(1,dt*3.2);
  if(Math.abs(target-e)<0.0005) e=target;
  if(document.activeElement!==slider) slider.value=e;
  toggle.textContent = target>0.5 ? 'Assemble' : 'Take apart';
  const k=ease(e);
  parts.forEach(p=>{const u=p.group.userData;p.group.position.copy(u.base).addScaledVector(u.off,k);});
  const spinRate = reduce?0:(e<0.02?28:2.2);
  props.forEach(p=>{p.rot.rotation.y += p.dirSign*spinRate*dt;});

  /* navigation lights */
  navT += dt;
  const arm = reduce ? 1 : (Math.sin(navT*Math.PI*2*1.1) > -0.2 ? 1 : 0.06);
  const ph = reduce ? 1 : (navT % 1.6);
  const strobe = reduce ? 1 : ((ph < 0.07 || (ph > 0.17 && ph < 0.24)) ? 1 : 0.04);
  navLights.forEach(n=>{
    const lvl = n.mesh.material === M.navW ? strobe : arm;
    n.mesh.material.emissiveIntensity = n.base * lvl;
    n.halo.intensity = 3.2 * lvl;
  });

  controls.update();
  renderer.render(scene,camera);

  const showTags = showNames && k>0.35;
  named.forEach(p=>{
    if(!showTags){p.tag.style.opacity=0;return;}
    v3.copy(p.group.userData.label).add(p.group.position).project(camera);
    const x=(v3.x*.5+.5)*innerWidth, y=(-v3.y*.5+.5)*innerHeight;
    p.tag.style.opacity = Math.min(1,(k-0.35)/0.3) * (v3.z<1?1:0);
    p.tag.style.transform=`translate(${x}px,${y}px) translate(-50%,-140%)`;
  });
  requestAnimationFrame(frame);
}
frame();
})();
