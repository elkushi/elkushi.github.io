// The home page drone's little 3D scene: renderer, lights, model and camera.
// drone-escort.js runs it in a worker (drone-worker.js) when the browser can
// hand a canvas to one, and on the page when it can't. Either way the page
// keeps the flight physics and calls draw() with the pose for each frame.
//
//   const s = DroneScene.create(THREE, DroneModel, { canvas, size, lite, dpr, textureUrl });
//   s.footPx                          lowest drawn pixel of the drone, from the top
//   s.draw({ rx, ry, rz, py, spin, dt })
self.DroneScene = (function () {
  function create(THREE, DroneModel, o) {
    /* one small canvas that follows the drone, so the GPU only ever draws
       size x size px, never the whole page */
    const renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: !o.lite, alpha: true, powerPreference: o.lite ? "low-power" : "default" });
    renderer.setPixelRatio(Math.min(o.dpr, o.lite ? 1.5 : 2));
    renderer.setSize(o.size, o.size, false);   // the page sets the CSS size; a worker's canvas has no style
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa3ab, 0.85));
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(4, 8, 5); scene.add(key);
    const rim = new THREE.DirectionalLight(0xdfe8ff, 0.9); rim.position.set(-6, 3, -5); scene.add(rim);

    const drone = DroneModel.build(THREE, { textureUrl: o.textureUrl, segments: o.lite ? 12 : 24 });
    const body = new THREE.Group();     // yaw, pitch and roll live here
    body.rotation.order = "YXZ";
    body.add(drone.group);
    scene.add(body);
    const spin0 = drone.props.map((pr) => pr.rot.rotation.y);

    const bounds = new THREE.Box3().setFromObject(drone.group);
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    const dist = (sphere.radius / Math.sin((camera.fov * Math.PI / 180) / 2)) * 1.12;
    camera.position.copy(sphere.center).addScaledVector(new THREE.Vector3(0.62, 0.62, 0.8).normalize(), dist);
    camera.lookAt(sphere.center);
    camera.updateMatrixWorld();

    // The page works in "foot" coordinates: the lowest pixel of the drone as
    // drawn. From a three-quarter view that is a front leg, not the middle,
    // so take the lowest projected corner of the bounding box.
    let footPx = 0;
    for (let i = 0; i < 8; i++) {
      const c = new THREE.Vector3(i & 1 ? bounds.max.x : bounds.min.x,
        i & 2 ? bounds.max.y : bounds.min.y, i & 4 ? bounds.max.z : bounds.min.z).project(camera);
      footPx = Math.max(footPx, (-c.y * 0.5 + 0.5) * o.size);
    }

    function draw(s) {
      body.rotation.set(s.rx, s.ry, s.rz);
      body.position.y = s.py;
      drone.props.forEach((pr, i) => { pr.rot.rotation.y = spin0[i] + pr.dirSign * s.spin; });
      drone.blink(s.dt);
      renderer.render(scene, camera);
    }
    return { footPx, draw };
  }
  return { create };
})();
