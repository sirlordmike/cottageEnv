import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const canvas = document.querySelector('canvas.webgl');
let mixer;
const Timer = new THREE.Timer();

//scene
const scene = new THREE.Scene();

const loader = new GLTFLoader();
loader.load('/cottageEnv Complete.glb', (gltf) => {
const cotEnv = gltf.scene;
cotEnv.scale.set(.3,.3,.3);
cotEnv.position.y = -3.4;
cotEnv.position.z = .9;
cotEnv.position.x = 0;
  cotEnv.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;

      if (child.material?.map) {
        child.material.map.anisotropy = 16; // Sharpens angled textures
      }
    }
  });
  scene.add(cotEnv);

  const d = 1.42;
dLight.shadow.camera.left = -d;
dLight.shadow.camera.right = d;
dLight.shadow.camera.top = 1.89;
dLight.shadow.camera.bottom = -1.85;
dLight.shadow.camera.near = 1;
dLight.shadow.camera.far = 35;
dLight.shadow.camera.updateProjectionMatrix();

dLight.shadow.mapSize.set(2048, 2048);

 // Initialize the AnimationMixer on the loaded root scene/model
  mixer = new THREE.AnimationMixer(cotEnv);

  // Play the first animation clip (or find a specific clip by name)
  if (gltf.animations.length > 0) {
    const clip = gltf.animations[0]; 
    // Or: const clip = THREE.AnimationClip.findByName(gltf.animations, 'Idle');
    const action = mixer.clipAction(clip);
    action.play();
  }

});

//cheap global illumination
const hemiLight = new THREE.HemisphereLight(0x87ceeb, 0x222222, 1);
scene.add(hemiLight);

//lighting
const dLight = new THREE.DirectionalLight(0xffffff, 6);
const ambient = new THREE.AmbientLight(0xffffff, 1);
const Lhelper = new THREE.DirectionalLightHelper(dLight);
const Chelper = new THREE.CameraHelper(dLight.shadow.camera);
dLight.castShadow = true;
dLight.position.y = 1;
dLight.shadow.bias = -.0001;
scene.add(dLight, ambient);

// //box
// const box = new THREE.Mesh(
//     new THREE.BoxGeometry(1,1,1),
//     new THREE.MeshStandardMaterial({color: 0xffffff, metalness: .04, roughness: .03})
// );
// box.position.y = -1;
// box.castShadow = true;
// scene.add(box);

// //floor
// const floor = new THREE.Mesh(
//     new THREE.PlaneGeometry(4,4),
//     new THREE.MeshStandardMaterial({color: 0xffffff, metalness: .04, roughness: .03})
// );
// floor.rotation.x = -Math.PI/2;
// floor.receiveShadow = true;
// floor.position.y = -3;
// scene.add(floor);

//camera
const camera = new THREE.PerspectiveCamera(window.innerWidth/window.innerHeight, 1, 100);
camera.position.z = 200;
scene.add(camera);

//renderer
const renderer = new THREE.WebGLRenderer({canvas: canvas});
renderer.shadowMap.enabled = true;
renderer.render(scene, camera);


//resize viewport
window.addEventListener('resize', () => {
    //camera
    camera.aspect = window.innerWidth/window.innerHeight;
    camera.updateProjectionMatrix();
    //renderer
    renderer.setSize(window.innerWidth, window.innerHeight);
})

//controls
const controls = new OrbitControls(camera, canvas);

//animate 
Timer.update();
const delta = Timer.getDelta();
const animate = () => {   
  if (mixer) {
    mixer.update(delta*.6); // Advances the animation timeline
  }
    renderer.render(scene, camera);
    controls.update;
    controls.enableDamping = true;
    Chelper.update();
    //box.rotation.y += .009;
    requestAnimationFrame(animate);
}
animate();