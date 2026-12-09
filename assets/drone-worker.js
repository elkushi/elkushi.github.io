// Draws the home page drone off the main thread, on a canvas the page handed
// over. Parsing three.js (600 KB), building the model and drawing every frame
// all happen here, so none of it can hold up scrolling or a click. The page
// keeps the flight physics and posts the pose whenever it wants a frame.
let scene = null;
onmessage = (e) => {
  const m = e.data;
  if (m.init) {
    try {
      importScripts(m.init.three, m.init.model, m.init.scene);
      scene = DroneScene.create(self.THREE, self.DroneModel, m.init);
      postMessage({ ready: true, footPx: scene.footPx });
    } catch (err) {
      postMessage({ failed: String(err) });
    }
  } else if (scene) {
    scene.draw(m);
  }
};
