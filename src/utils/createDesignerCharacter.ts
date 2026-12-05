import * as THREE from 'three';

export interface DesignerCharacterRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  headGroup: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
}

function createLatheLimb(
  profile: Array<[number, number]>,
  material: THREE.Material,
  radialSegments = 24
): THREE.Mesh {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createDesignerCharacter(): DesignerCharacterRig {
  const root = new THREE.Group();

  // Studio-tuned PBR materials matching the iconic designer look
  const sweaterMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f1ece4'),
    roughness: 0.82,
    metalness: 0.02
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e2dbd0'),
    roughness: 0.86
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#282520'),
    roughness: 0.84,
    metalness: 0.04
  });
  const sneakerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f4f3ef'),
    roughness: 0.48,
    metalness: 0.04
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dcd9d0'),
    roughness: 0.65
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d29a76'),
    roughness: 0.62,
    metalness: 0.02
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4b3120'),
    roughness: 0.72,
    metalness: 0.06
  });

  // Hips positioned at exact leg height so sneaker soles rest squarely at y = 0
  const hips = new THREE.Group();
  hips.position.set(0, 0.92, 0);
  root.add(hips);

  // Pelvis / sweatshirt lower hem overlap
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.165, 24, 18), pantsMat);
  pelvis.scale.set(1.06, 0.78, 0.76);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // Torso (relaxed crewneck sweatshirt silhouette, origin at waist)
  const torso = new THREE.Group();
  torso.position.set(0, 0.03, 0);
  hips.add(torso);

  const torsoMesh = createLatheLimb(
    [
      [0.01, -0.04],
      [0.185, -0.02], // ribbed hem
      [0.175, 0.05],
      [0.172, 0.16],
      [0.198, 0.32],
      [0.215, 0.44], // chest
      [0.195, 0.52], // shoulder slope
      [0.088, 0.56], // collar base
      [0.01, 0.565]
    ],
    sweaterMat,
    28
  );
  torsoMesh.scale.set(1.08, 1.0, 0.72);
  torso.add(torsoMesh);

  // Crewneck collar ring
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.018, 12, 24), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.555, 0.012);
  collar.scale.set(1.05, 0.88, 1);
  torso.add(collar);

  // Neck & Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.56, 0.01);
  torso.add(headGroup);

  const neck = createLatheLimb(
    [
      [0.062, -0.02],
      [0.054, 0.05],
      [0.056, 0.11]
    ],
    skinMat,
    18
  );
  headGroup.add(neck);

  // Sculpted head
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.112, 28, 24), skinMat);
  skull.scale.set(0.88, 1.08, 0.96);
  skull.position.set(0, 0.21, 0.01);
  skull.castShadow = true;
  headGroup.add(skull);

  // Subtle jaw & nose contour
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 16), skinMat);
  jaw.scale.set(0.92, 0.86, 0.92);
  jaw.position.set(0, 0.148, 0.026);
  headGroup.add(jaw);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.042, 10), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.205, 0.112);
  headGroup.add(nose);

  // Neat trimmed beard & mustache contour
  const beard = new THREE.Mesh(new THREE.SphereGeometry(0.078, 20, 16), hairMat);
  beard.scale.set(0.92, 0.72, 0.9);
  beard.position.set(0, 0.145, 0.028);
  headGroup.add(beard);

  // Ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), skinMat);
    ear.scale.set(0.55, 1.1, 0.8);
    ear.position.set(side * 0.098, 0.205, 0.0);
    headGroup.add(ear);
  });

  // Sculpted wavy modern hair volume
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.116, 24, 20), hairMat);
  hairCap.scale.set(0.94, 0.92, 1.02);
  hairCap.position.set(0, 0.242, -0.008);
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  const hairClusters: Array<[number, number, number, number]> = [
    [0, 0.31, 0.045, 0.056],
    [-0.055, 0.298, 0.032, 0.048],
    [0.055, 0.298, 0.032, 0.048],
    [-0.078, 0.25, -0.02, 0.048],
    [0.078, 0.25, -0.02, 0.048],
    [0, 0.245, -0.072, 0.064],
    [0.025, 0.318, -0.015, 0.054]
  ];
  hairClusters.forEach(([hx, hy, hz, hr]) => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(hr, 16, 14), hairMat);
    puff.position.set(hx, hy, hz);
    puff.castShadow = true;
    headGroup.add(puff);
  });

  // Helper to build symmetrical arms (relaxed drop-shoulder sweatshirt sleeves + hands)
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.205, 0.47, 0);
    torso.add(shoulder);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.066, 18, 16), sweaterMat);
    shoulderCap.scale.set(0.92, 0.96, 0.88);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperArm = createLatheLimb(
      [
        [0.056, -0.27],
        [0.062, -0.14],
        [0.064, 0]
      ],
      sweaterMat,
      18
    );
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.27, 0);
    shoulder.add(elbow);

    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.056, 16, 14), sweaterMat);
    elbow.add(elbowCap);

    const foreArm = createLatheLimb(
      [
        [0.044, -0.25], // ribbed wrist cuff
        [0.054, -0.13],
        [0.056, 0]
      ],
      sweaterMat,
      18
    );
    elbow.add(foreArm);

    // Hand
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 12), skinMat);
    hand.scale.set(0.76, 1.25, 0.56);
    hand.position.set(0, -0.295, 0.01);
    hand.castShadow = true;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Helper to build symmetrical legs + crisp white sneakers
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.102, -0.02, 0);
    hips.add(hip);

    const thigh = createLatheLimb(
      [
        [0.068, -0.43],
        [0.082, -0.22],
        [0.092, 0]
      ],
      pantsMat,
      20
    );
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.43, 0);
    hip.add(knee);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 14), pantsMat);
    knee.add(kneeJoint);

    const shin = createLatheLimb(
      [
        [0.052, -0.39],
        [0.062, -0.18],
        [0.068, 0]
      ],
      pantsMat,
      20
    );
    knee.add(shin);

    // Sneaker group planted at ankle (-0.40 -> sole bottom at -0.47 => world y = 0.92 - 0.02 - 0.43 - 0.47 = 0.00!)
    const foot = new THREE.Group();
    foot.position.set(0, -0.41, 0.03);
    knee.add(foot);

    const upperShoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.125, 8, 16), sneakerMat);
    upperShoe.rotation.x = Math.PI / 2;
    upperShoe.scale.set(1.04, 1.0, 0.82);
    upperShoe.position.set(0, -0.015, 0.025);
    upperShoe.castShadow = true;
    foot.add(upperShoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.028, 0.23), soleMat);
    sole.position.set(0, -0.048, 0.026);
    sole.castShadow = true;
    sole.receiveShadow = true;
    foot.add(sole);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  return {
    root,
    hips,
    torso,
    headGroup,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee
  };
}
