import * as THREE from 'three';

export class SchoolWorld {
  constructor(scene) {
    this.scene = scene;
    this.colliders = [];
    this.interactables = [];
    this.markerMeshes = [];
    this._buildCampus();
  }

  _addBox(w, h, d, x, y, z, color, collide = true) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.82 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    if (collide) {
      this.colliders.push({
        minX: x - w / 2 - 0.35,
        maxX: x + w / 2 + 0.35,
        minZ: z - d / 2 - 0.35,
        maxZ: z + d / 2 + 0.35,
      });
    }
    return mesh;
  }

  _addTree(x, z) {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.28, 1.8, 10),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
    );
    trunk.position.set(x, 0.9, z);
    trunk.castShadow = true;
    this.scene.add(trunk);

    const leaves = new THREE.Mesh(
      new THREE.SphereGeometry(1.35, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.8 })
    );
    leaves.position.set(x, 2.5, z);
    leaves.castShadow = true;
    this.scene.add(leaves);

    this.colliders.push({ minX: x - 0.6, maxX: x + 0.6, minZ: z - 0.6, maxZ: z + 0.6 });
  }

  addInteractable(id, label, position, radius = 2.3) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.56, 28),
      new THREE.MeshBasicMaterial({ color: 0xff6b9d, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(position.x, 0.03, position.z);
    this.scene.add(ring);
    this.markerMeshes.push(ring);

    this.interactables.push({ id, label, position: position.clone(), radius, ring });
  }

  _buildCampus() {
    // Ground (Yard + Grass)
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 70),
      new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.95 })
    );
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Stone walkway & floor
    this._addBox(30, 0.06, 26, 0, 0.02, -4, 0xe2e8f0, false);
    this._addBox(5, 0.06, 14, 0, 0.025, 13, 0xcbd5e1, false);

    // School Gate (Front)
    this._addBox(0.8, 3.2, 0.8, -3.2, 1.6, 19, 0x94a3b8);
    this._addBox(0.8, 3.2, 0.8, 3.2, 1.6, 19, 0x94a3b8);
    this._addBox(7.2, 0.6, 0.5, 0, 3.2, 19, 0x1e3a8a, false);

    // Trees along front yard
    [-9, -5.5, 5.5, 9].forEach((x) => this._addTree(x, 12));
    [-11, 11].forEach((x) => this._addTree(x, 6));

    // Classroom (Left Wing: x = -12 to -1, z = -15 to -3)
    this._addBox(12, 3.6, 0.35, -7, 1.8, -15, 0xfef3c7); // Back wall
    this._addBox(0.35, 3.6, 12, -13, 1.8, -9, 0xfef3c7); // Left wall
    this._addBox(4.5, 3.6, 0.35, -10.5, 1.8, -3, 0xfde68a); // Front wall left
    this._addBox(4.5, 3.6, 0.35, -3.5, 1.8, -3, 0xfde68a); // Front wall right (door gap at x=-7)

    // Blackboard & Teacher Desk
    this._addBox(4.4, 1.6, 0.15, -7, 1.8, -14.7, 0x14532d, false);
    this._addBox(2.2, 0.85, 0.9, -7, 0.42, -12.6, 0xb45309);

    // Student Desks
    [-9.5, -7, -4.5].forEach((dx) => {
      [-9.5, -6.8].forEach((dz) => {
        this._addBox(1.2, 0.72, 0.7, dx, 0.36, dz, 0xd97706);
        this._addBox(0.6, 0.42, 0.5, dx, 0.21, dz + 0.75, 0x92400e, false);
      });
    });

    // Bulletin Board in Corridor
    this._addBox(2.6, 1.6, 0.2, 0, 1.6, -3.2, 0x78350f);
    this._addBox(2.3, 1.3, 0.22, 0, 1.6, -3.15, 0xfef9c3, false);

    // Canteen (Right Wing: x = 3 to 13, z = -15 to -3)
    this._addBox(10, 3.6, 0.35, 8, 1.8, -15, 0xffedd5);
    this._addBox(0.35, 3.6, 12, 13, 1.8, -9, 0xffedd5);
    this._addBox(4.2, 1.0, 1.2, 8.5, 0.5, -13.2, 0xf97316); // Food counter
    this._addBox(4.2, 0.3, 1.4, 8.5, 2.7, -13.2, 0xfb7185, false); // Awning

    // Canteen Tables
    [6, 10].forEach((tx) => {
      this._addBox(1.5, 0.75, 1.1, tx, 0.37, -8, 0xfdba74);
    });

    // Interactive spots
    this.addInteractable('desk', 'Ikuti Pelajaran di Bangku', new THREE.Vector3(-7, 0, -6.1), 2.0);
    this.addInteractable('board', 'Baca Papan Pengumuman', new THREE.Vector3(0, 0, -2.2), 2.2);
    this.addInteractable('canteen', 'Beli Jajan Kantin (+Energi)', new THREE.Vector3(8.5, 0, -11.6), 2.4);
    this.addInteractable('gate', 'Pulang Lewat Gerbang', new THREE.Vector3(0, 0, 17.5), 2.5);
  }

  resolveCollision(pos) {
    pos.x = THREE.MathUtils.clamp(pos.x, -18, 18);
    pos.z = THREE.MathUtils.clamp(pos.z, -14.2, 20);

    for (const c of this.colliders) {
      if (pos.x > c.minX && pos.x < c.maxX && pos.z > c.minZ && pos.z < c.maxZ) {
        const dLeft = Math.abs(pos.x - c.minX);
        const dRight = Math.abs(c.maxX - pos.x);
        const dTop = Math.abs(pos.z - c.minZ);
        const dBot = Math.abs(c.maxZ - pos.z);
        const minD = Math.min(dLeft, dRight, dTop, dBot);

        if (minD === dLeft) pos.x = c.minX;
        else if (minD === dRight) pos.x = c.maxX;
        else if (minD === dTop) pos.z = c.minZ;
        else pos.z = c.maxZ;
      }
    }
  }

  update(time) {
    this.markerMeshes.forEach((ring, i) => {
      const s = 1 + Math.sin(time * 3 + i) * 0.08;
      ring.scale.set(s, s, 1);
    });
  }
}
