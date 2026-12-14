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

// --- PARTICLE SYSTEM ---
const particleCount = 150;
const particleGeometry = new THREE.BufferGeometry();
const particlePositions = new Float32Array(particleCount * 3);

for (let i = 0; i < particleCount * 3; i += 3) {
  particlePositions[i]     = (Math.random() - 0.5) * 6; // X spread around cottage
  particlePositions[i + 1] = Math.random() * 3;         // Y height
  particlePositions[i + 2] = (Math.random() - 0.5) * 6; // Z spread
}

particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));

const particleMaterial = new THREE.PointsMaterial({
  color: 0xffe066,
  size: 0.08,
  transparent: true,
  opacity: 0.85
});

const particleSystem = new THREE.Points(particleGeometry, particleMaterial);
particleSystem.visible = false; // Starts off until user flips Particle switch ON
scene.add(particleSystem);

window.particleSpeedMultiplier = 1;

// --- PROCEDURAL AMBIENT SOUND SYSTEM ---
let audioCtx = null;
let oscillator = null;
let gainNode = null;

function updateCottageAudio({ enabled, presetIndex, pitch }) {
  if (!enabled) {
    if (gainNode && audioCtx) {
      gainNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.1);
    }
    return;
  }

  // Initialize Web Audio context on first user switch
  if (!audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContext();
    oscillator = audioCtx.createOscillator();
    gainNode = audioCtx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    oscillator.start();
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  // Map Sound Type slider (0-3) to waveform presets
  const waveforms = ['sine', 'triangle', 'sawtooth', 'square'];
  oscillator.type = waveforms[presetIndex % waveforms.length] || 'sine';

  // Map Pitch slider (e.g., 0–100) to audible frequency (110Hz – 660Hz)
  const baseFreq = 110 + (pitch * 5.5);
  oscillator.frequency.setTargetAtTime(baseFreq, audioCtx.currentTime, 0.05);

  // Keep volume gentle
  gainNode.gain.setTargetAtTime(0.08, audioCtx.currentTime, 0.1);
}


  // Animate particles when visible
  if (particleSystem.visible) {
    const positions = particleSystem.geometry.attributes.position.array;
    for (let i = 1; i < positions.length; i += 3) {
      positions[i] += 0.005 * window.particleSpeedMultiplier;
      if (positions[i] > 3.5) positions[i] = 0; // Reset particle to ground
    }
    particleSystem.geometry.attributes.position.needsUpdate = true;
  }



// Renderer
const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

// Listen for parameter updates from WordPress
window.addEventListener('message', (event) => {
  // Security check: only accept messages from your WordPress site
  if (!event.data || event.data.type !== 'COTTAGE_ENV_UPDATE') return;

  const { light, sound, particles } = event.data;

  // --- 1. UPDATE LIGHT ---
  if (typeof dLight !== 'undefined') {
    dLight.visible = light.on;

    // Convert 0–360 range slider value into an HSL color
    dLight.color.setHSL(light.color / 360, 0.8, 0.55);

    // Move directional light in an arc based on angle slider (0–180 deg)
    const rad = THREE.MathUtils.degToRad(light.angle);
    const radius = 5;
    dLight.position.x = Math.cos(rad) * radius;
    dLight.position.y = Math.sin(rad) * radius;
  }

  // --- 2. UPDATE SOUND ---
  // Hook into your audio controller / Web Audio API / THREE.Audio object
  if (typeof updateCottageAudio === 'function') {
    updateCottageAudio({
      enabled: sound.on,
      presetIndex: Math.round(sound.type),
      pitch: sound.pitch
    });
  }

  // --- 3. UPDATE PARTICLES ---
  // Hook into your THREE.Points particle system & speed variable
  if (typeof particleSystem !== 'undefined') {
    particleSystem.visible = particles.on;
    if (particleSystem.material?.color) {
      particleSystem.material.color.setHSL(particles.color / 360, 0.85, 0.6);
    }
  }
  if (typeof window.particleSpeedMultiplier !== 'undefined') {
    window.particleSpeedMultiplier = particles.speed;
  }
});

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
