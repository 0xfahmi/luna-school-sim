import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

const EXPRESSION_ALIASES = {
  joy: ['happy', 'joy'],
  fun: ['relaxed', 'fun'],
  angry: ['angry'],
  sorrow: ['sad', 'sorrow'],
  blink: ['blink'],
  a: ['aa', 'a'],
  i: ['ih', 'i'],
  u: ['ou', 'u'],
  e: ['ee', 'e'],
  o: ['oh', 'o'],
};

export class VrmCharacter {
  constructor(scene, url, options = {}) {
    this.scene = scene;
    this.url = url;
    this.root = new THREE.Group();
    this.root.position.copy(options.position || new THREE.Vector3());
    this.root.rotation.y = options.rotationY || 0;
    this.scene.add(this.root);

    this.vrm = null;
    this.baseY = 0;
    this.time = Math.random() * 10;
    this.blinkTimer = 1.5 + Math.random() * 3;
    this.isMoving = false;
    this.isRunning = false;
    this.isSitting = false;
    this.isTalking = false;
    this.emotion = 'neutral';
    this.targetYaw = this.root.rotation.y;
  }

  async load(onProgress) {
    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));

    const gltf = await loader.loadAsync(this.url, (xhr) => {
      if (onProgress && xhr.total) {
        onProgress(xhr.loaded / xhr.total);
      }
    });

    const vrm = gltf.userData.vrm;
    if (!vrm) throw new Error(`File ${this.url} bukan VRM yang valid.`);

    if (VRMUtils.removeUnnecessaryVertices) {
      VRMUtils.removeUnnecessaryVertices(gltf.scene);
    }
    if (VRMUtils.combineSkeletons) {
      VRMUtils.combineSkeletons(gltf.scene);
    }
    VRMUtils.rotateVRM0(vrm);

    vrm.scene.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
      }
    });

    if (this.vrm) {
      this.root.remove(this.vrm.scene);
      VRMUtils.deepDispose(this.vrm.scene);
    }

    this.vrm = vrm;
    this.root.add(vrm.scene);

    // Hitung bounding box agar telapak kaki menapak pas di lantai (y = 0)
    vrm.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(vrm.scene);
    this.baseY = isFinite(box.min.y) ? -box.min.y : 0;
    vrm.scene.position.y = this.baseY;

    return this;
  }

  async replaceFromFile(file) {
    const blobUrl = URL.createObjectURL(file);
    try {
      this.url = blobUrl;
      await this.load();
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  }

  setExpression(emotion) {
    this.emotion = emotion || 'neutral';
  }

  setTalking(talking) {
    this.isTalking = talking;
  }

  lookAtPoint(targetPos) {
    const dx = targetPos.x - this.root.position.x;
    const dz = targetPos.z - this.root.position.z;
    this.targetYaw = Math.atan2(dx, dz);
  }

  _setExpr(key, value) {
    if (!this.vrm?.expressionManager) return;
    const candidates = EXPRESSION_ALIASES[key] || [key];
    for (const name of candidates) {
      if (this.vrm.expressionManager.getExpression(name)) {
        this.vrm.expressionManager.setValue(name, value);
        return;
      }
    }
  }

  _bone(name) {
    return this.vrm?.humanoid?.getNormalizedBoneNode(name) || null;
  }

  update(dt) {
    if (!this.vrm) return;
    this.time += dt;

    // Smooth yaw turn
    let diff = this.targetYaw - this.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.root.rotation.y += diff * Math.min(1, dt * 10);

    // Pose & procedural animation (jangan sentuh hips.position agar tidak tenggelam)
    const spine = this._bone('spine');
    const head = this._bone('head');
    const lArm = this._bone('leftUpperArm');
    const rArm = this._bone('rightUpperArm');
    const lFore = this._bone('leftLowerArm');
    const rFore = this._bone('rightLowerArm');
    const lLeg = this._bone('leftUpperLeg');
    const rLeg = this._bone('rightUpperLeg');
    const lKnee = this._bone('leftLowerLeg');
    const rKnee = this._bone('rightLowerLeg');

    const speed = this.isRunning ? 10.5 : 6.5;
    const swing = this.isMoving ? Math.sin(this.time * speed) : 0;
    const amp = this.isMoving ? (this.isRunning ? 0.65 : 0.42) : 0;

    if (this.isSitting) {
      this.vrm.scene.position.y = this.baseY - 0.34;
      if (lLeg) lLeg.rotation.x = -1.45;
      if (rLeg) rLeg.rotation.x = -1.45;
      if (lKnee) lKnee.rotation.x = 1.45;
      if (rKnee) rKnee.rotation.x = 1.45;
      if (lArm) lArm.rotation.set(0.35, 0, 1.1);
      if (rArm) rArm.rotation.set(0.35, 0, -1.1);
    } else {
      this.vrm.scene.position.y = this.baseY + (this.isMoving ? Math.abs(Math.sin(this.time * speed)) * 0.035 : 0);
      if (lLeg) lLeg.rotation.x = swing * amp;
      if (rLeg) rLeg.rotation.x = -swing * amp;
      if (lKnee) lKnee.rotation.x = this.isMoving ? Math.max(0, -swing) * 0.45 : 0;
      if (rKnee) rKnee.rotation.x = this.isMoving ? Math.max(0, swing) * 0.45 : 0;

      const armSwing = this.isMoving ? swing * amp * 0.85 : Math.sin(this.time * 1.8) * 0.03;
      if (lArm) lArm.rotation.set(-armSwing, 0, 1.18);
      if (rArm) rArm.rotation.set(armSwing, 0, -1.18);
      if (lFore) lFore.rotation.x = this.isMoving ? -0.25 : -0.08;
      if (rFore) rFore.rotation.x = this.isMoving ? -0.25 : -0.08;
    }

    if (spine) {
      spine.rotation.x = this.isRunning ? 0.14 : Math.sin(this.time * 1.6) * 0.02;
    }
    if (head) {
      head.rotation.y = this.isTalking ? Math.sin(this.time * 3.2) * 0.06 : Math.sin(this.time * 0.9) * 0.03;
      head.rotation.x = this.isTalking ? Math.sin(this.time * 5.0) * 0.04 : 0;
    }

    // Automatic blink
    this.blinkTimer -= dt;
    let blinkVal = 0;
    if (this.blinkTimer <= 0) {
      if (this.blinkTimer > -0.14) {
        blinkVal = 1;
      } else {
        this.blinkTimer = 2.2 + Math.random() * 3.5;
      }
    }
    this._setExpr('blink', blinkVal);

    // Reset & apply emotion
    for (const emo of ['joy', 'fun', 'angry', 'sorrow']) {
      this._setExpr(emo, this.emotion === emo ? 0.85 : 0);
    }

    // Lip-sync vowel cycle when talking
    const vowels = ['a', 'i', 'u', 'e', 'o'];
    if (this.isTalking) {
      const idx = Math.floor(this.time * 11) % vowels.length;
      const mouthOpen = 0.35 + Math.abs(Math.sin(this.time * 16)) * 0.55;
      vowels.forEach((v, i) => this._setExpr(v, i === idx ? mouthOpen : 0));
    } else {
      vowels.forEach((v) => this._setExpr(v, 0));
    }

    this.vrm.update(dt);
  }
}