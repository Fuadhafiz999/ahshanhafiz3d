import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { PortfolioWork } from '../types/portfolio';
import { distributeWorksIntoRings } from '../utils/portfolioStore';
import { createPanelTexture } from '../utils/cardTexture';
import { createDesignerCharacter } from '../utils/createDesignerCharacter';
import {
  createArenaWallTexture,
  createCurvedPanelGeometry,
  createMartianTerrainTextures,
  createRockyMoundGeometry
} from '../utils/martianTextures';

export type ScenePhase = 'intro' | 'diving' | 'arena';

interface ThreeGallerySceneProps {
  works: PortfolioWork[];
  phase: ScenePhase;
  onPhaseChange: (phase: ScenePhase) => void;
  onSelectWork: (work: PortfolioWork, slotIndex: number) => void;
  paused?: boolean;
}

interface PanelItem {
  row: 1 | 2 | 3;
  slot: number;
  baseTheta: number;
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  work: PortfolioWork;
  hoverAmount: number;
}

const SLOTS_PER_ROW = 12;
const ARENA_RADIUS = 13.4;
const ROW_HEIGHTS: Record<1 | 2 | 3, number> = { 1: 8.55, 2: 5.1, 3: 1.68 };
const ROW_PHASE_OFFSET: Record<1 | 2 | 3, number> = { 1: 0, 2: Math.PI / 12, 3: 0 };

// Exact overhead projection radii at camY = 34 so concentric rings leave generous clear space for the center typography
const INTRO_RING_CFG: Record<1 | 2 | 3, { radius: number; y: number; tilt: number; scaleX: number; scaleY: number }> = {
  1: { radius: 5.35, y: 12.2, tilt: -1.36, scaleX: 0.44, scaleY: 0.41 },
  2: { radius: 3.55, y: 11.4, tilt: -1.36, scaleX: 0.30, scaleY: 0.29 },
  3: { radius: 5.35, y: 10.6, tilt: -1.36, scaleX: 0.42, scaleY: 0.39 }
};

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuart(t: number): number {
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
}

export const ThreeGalleryScene: React.FC<ThreeGallerySceneProps> = ({
  works,
  phase,
  onPhaseChange,
  onSelectWork,
  paused = false
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const phaseRef = useRef<ScenePhase>(phase);
  const pausedRef = useRef<boolean>(paused);
  const onPhaseChangeRef = useRef(onPhaseChange);
  const onSelectWorkRef = useRef(onSelectWork);

  const [hoveredWork, setHoveredWork] = useState<{ title: string; category: string; x: number; y: number } | null>(null);

  phaseRef.current = phase;
  pausedRef.current = paused;
  onPhaseChangeRef.current = onPhaseChange;
  onSelectWorkRef.current = onSelectWork;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#131416');
    const arenaFog = new THREE.FogExp2('#241008', 0.01);

    const camera = new THREE.PerspectiveCamera(56, width / height, 0.1, 120);
    camera.position.set(0, 34.0, 0.01);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.appendChild(renderer.domElement);

    const arenaGroup = new THREE.Group();
    scene.add(arenaGroup);

    const ambientLight = new THREE.AmbientLight(0xffdfc8, 0.78);
    arenaGroup.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xffba8c, 0x3b1508, 1.2);
    arenaGroup.add(hemiLight);

    const heroSpot = new THREE.SpotLight(0xffe0c4, 88, 32, Math.PI * 0.34, 0.72, 1.15);
    heroSpot.position.set(2.4, 9.4, 5.8);
    heroSpot.castShadow = true;
    heroSpot.shadow.mapSize.set(1024, 1024);
    heroSpot.shadow.bias = -0.0004;
    arenaGroup.add(heroSpot);

    const rimLight = new THREE.PointLight(0xff7738, 86, 24, 1.15);
    rimLight.position.set(0, 3.8, -3.0);
    arenaGroup.add(rimLight);

    // Terracotta arena backdrop wall
    const wallTex = createArenaWallTexture();
    const wallGeo = new THREE.CylinderGeometry(14.7, 14.7, 18.5, 64, 1, true);
    const wallMat = new THREE.MeshBasicMaterial({
      map: wallTex,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0
    });
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.position.y = 7.4;
    arenaGroup.add(wallMesh);

    // Martian sandy ground floor
    const { map: groundMap, bumpMap: groundBump } = createMartianTerrainTextures();
    const groundGeo = new THREE.CircleGeometry(15.2, 72);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundMap,
      bumpMap: groundBump,
      bumpScale: 0.08,
      roughness: 0.9,
      metalness: 0.04,
      transparent: true,
      opacity: 0
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.receiveShadow = true;
    arenaGroup.add(groundMesh);

    // Seamless circular rocky mound
    const moundGeo = createRockyMoundGeometry(3.1, 0.84);
    const moundMat = new THREE.MeshStandardMaterial({
      map: groundMap,
      bumpMap: groundBump,
      bumpScale: 0.14,
      roughness: 0.86,
      metalness: 0.02,
      color: new THREE.Color('#f0a27a'),
      transparent: true,
      opacity: 0
    });
    const moundMesh = new THREE.Mesh(moundGeo, moundMat);
    moundMesh.receiveShadow = true;
    moundMesh.castShadow = true;
    arenaGroup.add(moundMesh);

    // Soft glowing ground spotlight disc beneath the mound
    const poolCanvas = document.createElement('canvas');
    poolCanvas.width = 256;
    poolCanvas.height = 256;
    const pCtx = poolCanvas.getContext('2d')!;
    const pGrad = pCtx.createRadialGradient(128, 128, 12, 128, 128, 128);
    pGrad.addColorStop(0, 'rgba(255, 138, 72, 0.55)');
    pGrad.addColorStop(0.5, 'rgba(220, 90, 32, 0.2)');
    pGrad.addColorStop(1, 'rgba(0,0,0,0)');
    pCtx.fillStyle = pGrad;
    pCtx.fillRect(0, 0, 256, 256);
    const poolTex = new THREE.CanvasTexture(poolCanvas);
    const poolMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(7.6, 7.6),
      new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })
    );
    poolMesh.rotation.x = -Math.PI / 2;
    poolMesh.position.y = 0.04;
    arenaGroup.add(poolMesh);

    // Sculpted articulated 3D Designer standing firmly on top of the rocky mound
    const designerRig = createDesignerCharacter();
    designerRig.root.position.set(0, 0.81, 0);
    arenaGroup.add(designerRig.root);

    // Build 3 curved cylindrical rows of panels (3 x 12 = 36 panels)
    const ringData = distributeWorksIntoRings(works, SLOTS_PER_ROW);
    const panelWidthAngle = ((Math.PI * 2) / SLOTS_PER_ROW) * 0.85;
    const panelGeo = createCurvedPanelGeometry(panelWidthAngle, 3.05, ARENA_RADIUS);
    const panels: PanelItem[] = [];
    const createdTextures: THREE.Texture[] = [];

    const galleryGroup = new THREE.Group();
    scene.add(galleryGroup);

    ([1, 2, 3] as const).forEach((row) => {
      const items = ringData[row];
      items.forEach((work, slot) => {
        const baseTheta = (slot / SLOTS_PER_ROW) * Math.PI * 2 + ROW_PHASE_OFFSET[row];
        const texture = createPanelTexture(work, slot);
        createdTextures.push(texture);

        const material = new THREE.MeshBasicMaterial({
          map: texture,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide
        });

        const pivot = new THREE.Group();
        const mesh = new THREE.Mesh(panelGeo, material);
        mesh.userData = { row, slot, work };
        pivot.add(mesh);
        galleryGroup.add(pivot);

        panels.push({
          row,
          slot,
          baseTheta,
          pivot,
          mesh,
          material,
          work,
          hoverAmount: 0
        });
      });
    });

    let introElapsed = 0;
    let diveElapsed = 0;
    const INTRO_DURATION = 2.0;
    const DIVE_DURATION = 1.35;

    const rowAngles: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 };
    const rowVels: Record<1 | 2 | 3, number> = { 1: 0.012, 2: -0.01, 3: 0.008 };
    let cameraYaw = 0;
    let cameraYawVel = 0;
    let cameraPitchOffset = 0;

    const pointerNDC = new THREE.Vector2(0, 0);
    let isPointerDown = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let totalDragDist = 0;
    let activeDragRow: 1 | 2 | 3 | null = null;
    let hoveredPanel: PanelItem | null = null;
    let charFacingAngle = 0.22;

    const raycaster = new THREE.Raycaster();
    const bgArenaColor = new THREE.Color('#301207');
    const bgIntroColor = new THREE.Color('#131416');
    const bgCurColor = new THREE.Color('#131416');

    const getRowAtPointer = (clientX: number, clientY: number): PanelItem | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(
        panels.map((p) => p.mesh),
        false
      );
      if (hits.length > 0) {
        const hitMesh = hits[0].object as THREE.Mesh;
        return panels.find((p) => p.mesh === hitMesh) || null;
      }
      return null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (isPointerDown && phaseRef.current === 'arena' && !pausedRef.current) {
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        totalDragDist += Math.hypot(dx, dy);
        dragStartX = e.clientX;
        dragStartY = e.clientY;

        if (activeDragRow) {
          rowVels[activeDragRow] += dx * 0.0014;
        } else {
          cameraYawVel -= dx * 0.0012;
          cameraPitchOffset = Math.max(-0.45, Math.min(0.45, cameraPitchOffset + dy * 0.002));
        }
      }

      if (phaseRef.current === 'arena' && !pausedRef.current) {
        const hit = getRowAtPointer(e.clientX, e.clientY);
        hoveredPanel = hit;
        if (hit) {
          renderer.domElement.style.cursor = isPointerDown ? 'grabbing' : 'pointer';
          setHoveredWork({
            title: hit.work.title,
            category: hit.work.category,
            x: e.clientX,
            y: e.clientY
          });
        } else {
          renderer.domElement.style.cursor = isPointerDown ? 'grabbing' : 'grab';
          setHoveredWork(null);
        }
      } else {
        renderer.domElement.style.cursor = phaseRef.current === 'intro' ? 'pointer' : 'default';
        hoveredPanel = null;
        setHoveredWork(null);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      isPointerDown = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      totalDragDist = 0;

      if (phaseRef.current === 'arena' && !pausedRef.current) {
        const hit = getRowAtPointer(e.clientX, e.clientY);
        activeDragRow = hit ? hit.row : null;
        renderer.domElement.style.cursor = 'grabbing';
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!isPointerDown) return;
      isPointerDown = false;
      activeDragRow = null;
      renderer.domElement.style.cursor = hoveredPanel ? 'pointer' : 'grab';

      if (pausedRef.current) return;

      if (phaseRef.current === 'intro' && totalDragDist < 8) {
        onPhaseChangeRef.current('diving');
        return;
      }

      if (phaseRef.current === 'arena' && totalDragDist < 7) {
        const hit = getRowAtPointer(e.clientX, e.clientY);
        if (hit) {
          const uniqueIdx = works.findIndex((w) => w.id === hit.work.id);
          onSelectWorkRef.current(hit.work, uniqueIdx >= 0 ? uniqueIdx : 0);
        }
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (pausedRef.current) return;
      if (phaseRef.current === 'intro') {
        e.preventDefault();
        onPhaseChangeRef.current('diving');
        return;
      }
      if (phaseRef.current === 'arena') {
        e.preventDefault();
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        const hit = getRowAtPointer(e.clientX, e.clientY);
        if (hit) {
          rowVels[hit.row] += delta * 0.00055;
        } else {
          rowVels[2] += delta * 0.0005;
          rowVels[1] += delta * 0.00022;
          rowVels[3] += delta * 0.00018;
        }
      }
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointermove', handlePointerMove);
    domEl.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);
    domEl.addEventListener('wheel', handleWheel, { passive: false });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;
      const curPhase = phaseRef.current;

      if (curPhase === 'intro') {
        introElapsed += dt;
        diveElapsed = 0;
        if (introElapsed >= INTRO_DURATION && !pausedRef.current) {
          onPhaseChangeRef.current('diving');
        }
      } else if (curPhase === 'diving') {
        diveElapsed += dt;
        const p = Math.min(1, diveElapsed / DIVE_DURATION);
        if (p >= 1) {
          onPhaseChangeRef.current('arena');
        }
      } else {
        introElapsed = INTRO_DURATION;
        diveElapsed = DIVE_DURATION;
      }

      const diveP = curPhase === 'intro' ? 0 : curPhase === 'diving' ? easeInOutQuart(Math.min(1, diveElapsed / DIVE_DURATION)) : 1;

      bgCurColor.copy(bgIntroColor).lerp(bgArenaColor, diveP);
      (scene.background as THREE.Color).copy(bgCurColor);
      scene.fog = diveP > 0.2 ? arenaFog : null;

      const arenaAlpha = Math.max(0, Math.min(1, (diveP - 0.04) / 0.44));
      wallMat.opacity = arenaAlpha;
      groundMat.opacity = arenaAlpha;
      moundMat.opacity = arenaAlpha;
      (poolMesh.material as THREE.MeshBasicMaterial).opacity = arenaAlpha * 0.9;

      designerRig.root.visible = arenaAlpha > 0.02;
      designerRig.root.scale.setScalar(0.35 + 0.65 * easeOutCubic(arenaAlpha));

      if (!pausedRef.current) {
        ([1, 2, 3] as const).forEach((r) => {
          const baseDrift = r === 2 ? -0.016 : r === 1 ? 0.011 : 0.008;
          rowAngles[r] += rowVels[r] * dt * 60 * 0.04 + baseDrift * dt;
          rowVels[r] *= Math.pow(0.91, dt * 60);
        });
        cameraYaw += cameraYawVel * dt * 60 * 0.04;
        cameraYawVel *= Math.pow(0.9, dt * 60);
      }

      panels.forEach((p) => {
        const introCfg = INTRO_RING_CFG[p.row];
        const targetHover = hoveredPanel === p && curPhase === 'arena' && !pausedRef.current ? 1 : 0;
        p.hoverAmount += (targetHover - p.hoverAmount) * Math.min(1, dt * 10);

        const curR = THREE.MathUtils.lerp(introCfg.radius, ARENA_RADIUS - p.hoverAmount * 0.42, diveP);
        const curY = THREE.MathUtils.lerp(introCfg.y, ROW_HEIGHTS[p.row], diveP);
        const curTilt = THREE.MathUtils.lerp(introCfg.tilt, 0, diveP);
        const curScaleX = THREE.MathUtils.lerp(introCfg.scaleX, 1 + p.hoverAmount * 0.04, diveP);
        const curScaleY = THREE.MathUtils.lerp(introCfg.scaleY, 1 + p.hoverAmount * 0.04, diveP);

        const theta = p.baseTheta + rowAngles[p.row] + (curPhase === 'intro' ? t * (p.row === 2 ? -0.08 : 0.06) : 0);

        p.pivot.position.set(0, curY, 0);
        p.pivot.rotation.y = theta;

        p.mesh.position.set(0, 0, -curR);
        p.mesh.rotation.x = curTilt;
        p.mesh.scale.set(curScaleX, curScaleY, 1);

        if (curPhase === 'intro') {
          const revealWindow = (p.slot / SLOTS_PER_ROW) * 0.42 + (p.row === 2 ? 0.06 : 0);
          const itemFade = Math.max(0, Math.min(1, (introElapsed - revealWindow) / 0.22));
          p.material.opacity = p.row === 3 ? 0 : itemFade;
        } else if (curPhase === 'diving') {
          const r3Fade = p.row === 3 ? Math.max(0, Math.min(1, (diveP - 0.1) / 0.35)) : 1;
          p.material.opacity = r3Fade;
        } else {
          p.material.opacity = 1;
        }
      });

      // Smooth Camera Dive Spline
      const parallaxX = curPhase === 'arena' && !pausedRef.current ? pointerNDC.x * 0.6 : 0;
      const parallaxY = curPhase === 'arena' && !pausedRef.current ? pointerNDC.y * 0.26 + cameraPitchOffset : 0;

      const camDist = THREE.MathUtils.lerp(0.01, 6.95, diveP);
      const camY =
        diveP < 0.55
          ? THREE.MathUtils.lerp(34.0, 4.4, easeOutCubic(diveP / 0.55))
          : THREE.MathUtils.lerp(4.4, 1.82, easeOutCubic((diveP - 0.55) / 0.45));

      const yaw = curPhase === 'intro' ? 0 : cameraYaw;
      const camX = Math.sin(yaw) * camDist + parallaxX;
      const camZ = Math.cos(yaw) * camDist;

      camera.position.set(camX, camY + parallaxY * 0.35, camZ);

      const lookTarget = new THREE.Vector3(
        -Math.sin(yaw) * THREE.MathUtils.lerp(0, 7.2, diveP) + parallaxX * 0.45,
        THREE.MathUtils.lerp(0, 3.75 + parallaxY * 1.0, diveP),
        -Math.cos(yaw) * THREE.MathUtils.lerp(0, 7.2, diveP)
      );
      camera.lookAt(lookTarget);

      // Natural standing, head tracking & turning walk motion on the mound
      const motionEnergy = Math.min(
        1,
        Math.abs(rowVels[1]) * 18 + Math.abs(rowVels[2]) * 18 + Math.abs(rowVels[3]) * 18 + Math.abs(cameraYawVel) * 20
      );
      const turnImpulse = (rowVels[2] + rowVels[1] * 0.5 - cameraYawVel) * 1.5;
      const targetFacing = 0.22 + yaw + pointerNDC.x * 0.25 + Math.max(-0.55, Math.min(0.55, turnImpulse));
      charFacingAngle += (targetFacing - charFacingAngle) * Math.min(1, dt * 4);
      designerRig.root.rotation.y = charFacingAngle;

      const walkCycle = t * (2.2 + motionEnergy * 3.8);
      const stride = 0.025 + motionEnergy * 0.26;

      designerRig.hips.position.y = 0.92 + Math.abs(Math.sin(walkCycle)) * stride * 0.06;
      designerRig.torso.rotation.x = 0.02 + Math.sin(t * 1.8) * 0.015;
      designerRig.headGroup.rotation.y = pointerNDC.x * 0.32;
      designerRig.headGroup.rotation.x = -pointerNDC.y * 0.16;

      // Natural relaxed downward hang at shoulders + slight elbow bend
      designerRig.leftShoulder.rotation.z = -0.14 - Math.sin(t * 1.6) * 0.015;
      designerRig.rightShoulder.rotation.z = 0.14 + Math.sin(t * 1.6) * 0.015;
      designerRig.leftShoulder.rotation.x = 0.04 + Math.sin(walkCycle) * stride * 1.1;
      designerRig.rightShoulder.rotation.x = 0.04 - Math.sin(walkCycle) * stride * 1.1;
      designerRig.leftElbow.rotation.x = -0.22 - Math.max(0, Math.sin(walkCycle)) * 0.15;
      designerRig.rightElbow.rotation.x = -0.22 - Math.max(0, -Math.sin(walkCycle)) * 0.15;

      // Grounded stance & stride
      designerRig.leftHip.rotation.x = -0.05 - Math.sin(walkCycle) * stride;
      designerRig.rightHip.rotation.x = 0.06 + Math.sin(walkCycle) * stride;
      designerRig.leftKnee.rotation.x = 0.06 + Math.max(0, Math.sin(walkCycle)) * stride * 0.8;
      designerRig.rightKnee.rotation.x = 0.06 + Math.max(0, -Math.sin(walkCycle)) * stride * 0.8;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      domEl.removeEventListener('pointermove', handlePointerMove);
      domEl.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      domEl.removeEventListener('wheel', handleWheel);
      window.removeEventListener('resize', handleResize);
      createdTextures.forEach((tx) => tx.dispose());
      panelGeo.dispose();
      wallGeo.dispose();
      groundGeo.dispose();
      moundGeo.dispose();
      groundMap.dispose();
      groundBump.dispose();
      wallTex.dispose();
      poolTex.dispose();
      renderer.dispose();
      if (domEl.parentNode === container) {
        container.removeChild(domEl);
      }
    };
  }, [works]);

  return (
    <div className="three-stage">
      <div ref={mountRef} className="three-canvas-host" />
      {hoveredWork && phase === 'arena' && !paused && (
        <div
          className="cursor-hover-pill"
          style={{
            left: `${hoveredWork.x + 16}px`,
            top: `${hoveredWork.y + 16}px`
          }}
        >
          <span className="cursor-hover-dot" />
          <span className="cursor-hover-title">{hoveredWork.title}</span>
          <span className="cursor-hover-cat">{hoveredWork.category}</span>
        </div>
      )}
    </div>
  );
};
