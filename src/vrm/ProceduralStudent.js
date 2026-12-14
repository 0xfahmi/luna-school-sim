import * as THREE from 'three';

/**
 * Karakter 3D Anime-Style untuk Raka (Ketua Kelas),
 * dengan dukungan animasi idle, bicara, kedip, dan opsi ganti ke file .vrm asli.
 */
export class ProceduralStudent {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.position.copy(options.position || new THREE.Vector3());
    this.root.rotation.y = options.rotationY || 0;
    this.scene.add(this.root);

    this.time = Math.random() * 5;
    this.isTalking = false;
    this.targetYaw = this.root.rotation.y;
    this.vrmDelegate = null;

    this._buildMesh();
  }

  _buildMesh() {
    this.rig = new THREE.Group();
    this.root.add(this.rig);

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf6d5be, roughness: 0.7 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    const tieMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.6 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.65 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 });

    // Legs
    [-0.1, 0.1].forEach((x) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.72, 12), pantsMat);
      leg.position.set(x, 0.4, 0);
      leg.castShadow = true;
      this.rig.add(leg);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.2), shoeMat);
      shoe.position.set(x, 0.04, 0.03);
      shoe.castShadow = true;
      this.rig.add(shoe);
    });

    // Torso & Tie
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.5, 0.22), shirtMat);
    torso.position.y = 1.01;
    torso.castShadow = true;
    this.rig.add(torso);

    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.03), tieMat);
    tie.position.set(0, 1.03, 0.12);
    this.rig.add(tie);

    // Arms
    this.leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.48, 10), shirtMat);
    this.leftArm.position.set(-0.25, 1.0, 0);
    this.leftArm.rotation.z = 0.12;
    this.leftArm.castShadow = true;
    this.rig.add(this.leftArm);

    this.rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.48, 10), shirtMat);
    this.rightArm.position.set(0.25, 1.0, 0);
    this.rightArm.rotation.z = -0.12;
    this.rightArm.castShadow = true;
    this.rig.add(this.rightArm);

    // Head Group
    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 1.43;
    this.rig.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 16), skinMat);
    head.castShadow = true;
    this.headGroup.add(head);

    // Hair
    const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.182, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hairTop.rotation.x = -0.25;
    hairTop.position.y = 0.02;
    this.headGroup.add(hairTop);

    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.12), hairMat);
    hairBack.position.set(0, 0.02, -0.12);
    this.headGroup.add(hairBack);

    // Eyes & Mouth
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    this.leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.04, 0.01), eyeMat);
    this.leftEye.position.set(-0.06, 0.01, 0.16);
    this.rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.04, 0.01), eyeMat);
    this.rightEye.position.set(0.06, 0.01, 0.16);
    this.headGroup.add(this.leftEye, this.rightEye);

    const mouthMat = new THREE.MeshBasicMaterial({ color: 0xbe123c });
    this.mouth = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.01), mouthMat);
    this.mouth.position.set(0, -0.065, 0.16);
    this.headGroup.add(this.mouth);
  }

  attachVrm(vrmChar) {
    this.rig.visible = false;
    this.vrmDelegate = vrmChar;
    vrmChar.root.position.copy(this.root.position);
    vrmChar.root.rotation.copy(this.root.rotation);
  }

  setTalking(talking) {
    this.isTalking = talking;
    if (this.vrmDelegate) this.vrmDelegate.setTalking(talking);
  }

  setExpression(emo) {
    if (this.vrmDelegate) this.vrmDelegate.setExpression(emo);
  }

  lookAtPoint(targetPos) {
    const dx = targetPos.x - this.root.position.x;
    const dz = targetPos.z - this.root.position.z;
    this.targetYaw = Math.atan2(dx, dz);
    if (this.vrmDelegate) this.vrmDelegate.lookAtPoint(targetPos);
  }

  update(dt) {
    if (this.vrmDelegate) {
      this.vrmDelegate.update(dt);
      return;
    }

    this.time += dt;
    let diff = this.targetYaw - this.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.root.rotation.y += diff * Math.min(1, dt * 10);

    this.rig.position.y = Math.sin(this.time * 2) * 0.012;
    this.headGroup.rotation.y = this.isTalking ? Math.sin(this.time * 3.5) * 0.08 : Math.sin(this.time * 0.8) * 0.04;

    const blink = (this.time % 4) > 3.85 ? 0.15 : 1;
    this.leftEye.scale.y = blink;
    this.rightEye.scale.y = blink;

    this.mouth.scale.y = this.isTalking ? 1 + Math.abs(Math.sin(this.time * 14)) * 2.2 : 1;
  }
}
