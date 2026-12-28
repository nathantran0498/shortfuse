import {loadModel,modelURL} from '../../core/game-assets.js';
import * as THREE from 'three';
import { GLTFLoader } from '../../../vendor/GLTFLoader.js';
import { createHandMotion } from '../../agents/hand-motion.js';

const canvas = document.querySelector('canvas');
const form = document.querySelector('form');
const status = document.querySelector('#load');
const mode = document.querySelector('#mode');
const actions = document.querySelector('#actions');
const slow = document.querySelector('#slow');
const download = document.querySelector('a');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, .01, 5);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
scene.add(new THREE.HemisphereLight(0xfff5e8, 0xdeb5a6, 1.4));
const key = new THREE.DirectionalLight(0xfff2e3, 1.75);
key.position.set(-.35, .45, .35);
const rim = new THREE.DirectionalLight(0xc1eeff, 1.5);
rim.position.set(0, -.05, -.45);
scene.add(key, rim);

const focus = new THREE.Vector3(0, 0, -.04);
const orbit = new THREE.Spherical(.56, .29, 0);
const joints = [];
const helpers = [];
const radians = THREE.MathUtils.degToRad;
let previewRadius = .38;

function render() {
  camera.position.setFromSpherical(orbit).add(focus);
  camera.lookAt(focus);
  renderer.render(scene, camera);
}

function pose() {
  for (const { bone, rest, part, side, segment } of joints) {
    const value = form.elements[part].valueAsNumber;
    bone.quaternion.copy(rest);
    if (part === 'forearm') {
      bone.rotateY(side * radians(value));
    } else if (part === 'wrist') {
      bone.rotateX(-radians(value));
    } else if (part === 'thumb') {
      const amount = value / 100;
      bone.rotateX(-radians([22, 26, 18][segment]) * amount);
      bone.rotateZ(-side * radians([29, 22, 16][segment]) * amount);
    } else {
      bone.rotateX(-radians([65, 88, 51][segment]) * value / 100);
    }
  }
  for (const helper of helpers) helper.visible = !form.hidden && form.elements.bones.checked;
  render();
}

function fit() {
  const { clientWidth, clientHeight } = canvas;
  renderer.setSize(clientWidth, clientHeight, false);
  camera.aspect = clientWidth / clientHeight;
  camera.updateProjectionMatrix();
  orbit.radius = form.hidden ? previewRadius * Math.max(1, 1 / camera.aspect) : Math.max(.56, .59 / camera.aspect);
  render();
}
new ResizeObserver(fit).observe(canvas);

try {
  const loader = new GLTFLoader();
  const [{ scene: hands }, gripAsset] = await Promise.all([
    loadModel(loader,renderer,'Hands-Base'),
    loadModel(loader,renderer,'Hands'),
  ]);
  const grip = gripAsset.scene;
  const motion = createHandMotion(gripAsset);
  scene.add(hands, grip);
  let animationFrame, previousTime;
  function animate(now) {
    const elapsed = Math.max(0, (now - previousTime) / 1000);
    motion.advance(Math.min(.1, elapsed) * (slow.checked ? .25 : 1));
    previousTime = now;
    render();
    if (motion.active) animationFrame = requestAnimationFrame(animate);
  }
  for (const button of actions.querySelectorAll('button')) {
    button.onclick = () => {
      cancelAnimationFrame(animationFrame);
      const clip = button.dataset.clip;
      if (clip === 'Fire') {
        focus.set(.13, -.125, -.536);
        previewRadius = .245;
        orbit.set(previewRadius, 1.52, 1.77);
      } else {
        focus.set(.066, -.176, -.49);
        previewRadius = .555;
        orbit.set(previewRadius, 1.49, -1.18);
      }
      motion.play(clip);
      fit();
      previousTime = performance.now();
      animationFrame = requestAnimationFrame(animate);
    };
  }
  hands.traverse(bone => {
    if (!bone.isBone) return;
    const [, part, digit, suffix] = bone.name.match(/^([a-z]+?)(0[123]|meta)?([LR])$/);
    if (digit === 'meta') return;
    const side = suffix === 'R' ? 1 : -1;
    joints.push({ bone, part, side, segment: Number(digit) - 1, rest: bone.quaternion.clone() });
    if (part === 'forearm') {
      const helper = new THREE.SkeletonHelper(bone);
      helper.material.vertexColors = false;
      helper.material.color.set(0x9effed);
      helper.material.depthTest = false;
      helper.renderOrder = 10;
      const markers = new THREE.Points(helper.geometry, new THREE.PointsMaterial({
        color: 0x19665e, size: .004, depthTest: false,
      }));
      markers.renderOrder = 11;
      helper.add(markers);
      helpers.push(helper);
      scene.add(helper);
    }
  });
  function switchView() {
    cancelAnimationFrame(animationFrame);
    motion.reset();
    const showGrip = location.hash === '#grip';
    actions.hidden = !showGrip;
    grip.visible = showGrip;
    hands.visible = !showGrip;
    form.hidden = showGrip;
    if (showGrip) {
      previewRadius = .38;
      mode.textContent = 'Thử khung xương tay';
      download.href = modelURL('Hands');
      download.textContent = 'Tải tay cầm USP (.glb)';
      focus.set(.13, -.137, -.51);
      orbit.set(.38, 1.29, -1.08);
    } else {
      mode.textContent = 'Xem tay cầm USP';
      download.href = modelURL('Hands-Base');
      download.textContent = 'Tải mẫu tay có rig (.glb)';
      focus.set(0, 0, -.04);
      orbit.set(.56, .29, 0);
    }
    fit();
    pose();
  }
  mode.onclick = () => { location.hash = grip.visible ? 'rig' : 'grip'; };
  window.addEventListener('hashchange', switchView);
  switchView();
  mode.disabled = false;
  status.hidden = true;
} catch (error) {
  status.textContent = 'Không tải được mô hình. Hãy tải lại trang.';
  console.error(error);
}
form.addEventListener('input', pose);
form.addEventListener('reset', () => {
  orbit.set(.56, .29, 0);
  requestAnimationFrame(() => { fit(); pose(); });
});
canvas.onpointerdown = event => canvas.setPointerCapture(event.pointerId);
canvas.onpointermove = event => {
  if (!canvas.hasPointerCapture(event.pointerId)) return;
  orbit.theta -= event.movementX * .008;
  orbit.phi = THREE.MathUtils.clamp(orbit.phi - event.movementY * .008, .02, Math.PI - .02);
  render();
};
canvas.onwheel = event => {
  event.preventDefault();
  orbit.radius = THREE.MathUtils.clamp(orbit.radius * Math.exp(event.deltaY * .001), .16, 1.8);
  render();
};
