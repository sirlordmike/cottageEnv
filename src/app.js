import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const canvas = document.querySelector('canvas.webgl');
let mixer;
const timer = new THREE.Timer();

// Scene
const scene = new THREE.Scene();

// Camera (Added 45° FOV as the first argument!)
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 1.5, 6); // Adjust distance (6) closer or further as needed
scene.add(camera);

// Controls
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;

// Lighting
const hemiLight = new THREE.HemisphereLight(0x87ceeb, 0x222222, 1);
scene.add(hemiLight);

const dLight = new THREE.DirectionalLight(0xffffff, 6);
dLight.castShadow = true;
dLight.position.set(2, 4, 2);
dLight.shadow.bias = -0.0001;

const d = 1.42;
dLight.shadow.camera.left = -d;
dLight.shadow.camera.right = d;
dLight.shadow.camera.top = 1.89;
dLight.shadow.camera.bottom = -1.85;
dLight.shadow.camera.near = 1;
dLight.shadow.camera.far = 35;
dLight.shadow.camera.updateProjectionMatrix();
dLight.shadow.mapSize.set(2048, 2048);

const ambient = new THREE.AmbientLight(0xffffff, 1);
scene.add(dLight, ambient);

// Load GLB Model
const loader = new GLTFLoader();
loader.load('cottageEnv.glb', (gltf) => {
  const cotEnv = gltf.scene;

  // 1. Scale FIRST before measuring the bounding box
  cotEnv.scale.set(0.3, 0.3, 0.3);

  // 2. Calculate center AFTER scaling, then shift to (0, 0, 0)
  const box = new THREE.Box3().setFromObject(cotEnv);
  const center = box.getCenter(new THREE.Vector3());

  cotEnv.position.x -= center.x;
  cotEnv.position.y -= center.y;
  cotEnv.position.z -= center.z;

  // (Optional) Fine-tune vertical height slightly if needed:
  // cotEnv.position.y -= 0.5;

  cotEnv.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      if (child.material?.map) {
        child.material.map.anisotropy = 16;
      }
    }
  });

  scene.add(cotEnv);

  // Aim camera & OrbitControls directly at the centered model
  controls.target.set(0, 0, 0);
  controls.update();

  // Initialize AnimationMixer
  mixer = new THREE.AnimationMixer(cotEnv);
  if (gltf.animations.length > 0) {
    const action = mixer.clipAction(gltf.animations[0]);
    action.play();
  }
});

// Renderer
const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

// Responsive Resize Listener (Single clean listener)
window.addEventListener('resize', () => {
  const width = window.innerWidth;
  const height = window.innerHeight;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

// Animation Loop
const animate = () => {
  requestAnimationFrame(animate);

  timer.update();
  const delta = timer.getDelta();

  if (mixer) {
    mixer.update(delta * 0.6);
  }

  controls.update(); // Added missing () so damping works smoothly
  renderer.render(scene, camera);
};

animate();
