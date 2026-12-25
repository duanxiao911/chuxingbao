import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Placement, Suitcase } from '../core/types';
import { WorkspaceMode } from '../core/commercial';

interface Props {
  suitcase: Suitcase;
  placements: Placement[];
  activeStep: number | null;
  com: [number, number, number];
  workspaceMode?: WorkspaceMode;
  onSelectStep?: (step: number) => void;
}

export const Viewer3D: React.FC<Props> = ({
  suitcase,
  placements,
  activeStep,
  com,
  workspaceMode = 'travel',
  onSelectStep,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<{ x: number; y: number; item: Placement } | null>(null);
  const stateRef = useRef<{
    yaw: number;
    pitch: number;
    dist: number;
    dragging: boolean;
    moved: boolean;
    lastX: number;
    lastY: number;
  }>({ yaw: 0.72, pitch: 0.56, dist: 86, dragging: false, moved: false, lastX: 0, lastY: 0 });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 430;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.5, 500);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Studio Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    const keyLight = new THREE.DirectionalLight(0xffffff, 0.95);
    keyLight.position.set(55, 85, 60);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.45);
    rimLight.position.set(-50, 35, -45);
    scene.add(rimLight);
    const fillLight = new THREE.DirectionalLight(0xfde68a, 0.22);
    fillLight.position.set(0, -30, 40);
    scene.add(fillLight);

    const [L, W, H] = suitcase.dims;
    const cx = L / 2;
    const cz = W / 2;

    const root = new THREE.Group();
    scene.add(root);

    // Subtle Studio Grid Floor
    const gridSize = Math.max(L, W) * 1.9;
    const grid = new THREE.GridHelper(gridSize, 18, 0x334155, 0x1e293b);
    grid.position.set(0, -0.25, 0);
    root.add(grid);

    // Container Exterior & Theme by Workspace Mode
    const isCarton = workspaceMode === 'ecommerce';
    const isHardcase = workspaceMode === 'hardcase';

    const shellGeo = new THREE.BoxGeometry(L + 0.6, H + 0.6, W + 0.6);
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: isCarton ? 0xd97706 : isHardcase ? 0x0f172a : 0x3b82f6,
      transparent: true,
      opacity: isCarton ? 0.14 : isHardcase ? 0.24 : 0.08,
      roughness: isCarton ? 0.9 : 0.25,
      side: THREE.BackSide,
    });
    const shellMesh = new THREE.Mesh(shellGeo, shellMat);
    shellMesh.position.set(0, H / 2, 0);
    root.add(shellMesh);

    const shellLine = new THREE.LineSegments(
      new THREE.EdgesGeometry(shellGeo),
      new THREE.LineBasicMaterial({
        color: isCarton ? 0xfbbf24 : isHardcase ? 0x38bdf8 : 0x94a3b8,
        transparent: true,
        opacity: 0.85,
      })
    );
    shellLine.position.set(0, H / 2, 0);
    root.add(shellLine);

    // Floor Plate inside container
    const floorMat = new THREE.MeshStandardMaterial({
      color: isCarton ? 0x78350f : isHardcase ? 0x0b1220 : 0x1e293b,
      roughness: 0.92,
      side: THREE.DoubleSide,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(L, W), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.05, 0);
    root.add(floor);

    // Travel suitcase details: 4 wheels + metallic telescoping handle
    if (workspaceMode === 'travel') {
      const wheelGeo = new THREE.CylinderGeometry(2.3, 2.3, 1.3, 20);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, metalness: 0.35, roughness: 0.35 });
      for (const wz of [-W * 0.36, W * 0.36]) {
        for (const wy of [1.8, H - 1.8]) {
          const wMesh = new THREE.Mesh(wheelGeo, wheelMat);
          wMesh.rotation.x = Math.PI / 2;
          wMesh.position.set(L / 2 + 1.4, wy, wz);
          root.add(wMesh);
        }
      }
      // Telescoping dual-rail handle at handle end (-L/2)
      const railGeo = new THREE.CylinderGeometry(0.42, 0.42, 11, 12);
      const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.75, roughness: 0.25 });
      for (const rz of [-W * 0.2, W * 0.2]) {
        const rail = new THREE.Mesh(railGeo, railMat);
        rail.rotation.z = Math.PI / 2;
        rail.position.set(-L / 2 - 5.5, H * 0.5, rz);
        root.add(rail);
      }
      const grip = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 1.2, W * 0.46),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
      );
      grip.position.set(-L / 2 - 11.2, H * 0.5, 0);
      root.add(grip);

      if (suitcase.compartmentMode === 'dual') {
        const div = new THREE.Mesh(
          new THREE.PlaneGeometry(L, H * 0.94),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.08, side: THREE.DoubleSide })
        );
        div.position.set(0, H * 0.47, 0);
        root.add(div);
      }
    }

    // Packed Items + Raycast Registry + Fly-in target for activeStep
    const pickable: THREE.Mesh[] = [];
    let flyGroup: THREE.Group | null = null;
    let flyTargetY = 0;

    for (const p of placements) {
      const isFuture = activeStep !== null && p.step > activeStep;
      if (isFuture) continue;

      const isCurrent = activeStep !== null && p.step === activeStep;
      const isPast = activeStep !== null && p.step < activeStep;

      const [dx, dy, dz] = p.size;
      const [px, py, pz] = p.position;
      const gap = isHardcase ? 0.65 : 0.16;

      const geo = new THREE.BoxGeometry(
        Math.max(0.5, dx - gap),
        Math.max(0.5, dz - gap),
        Math.max(0.5, dy - gap)
      );
      const baseColor = isCurrent ? 0xf59e0b : new THREE.Color(p.color).getHex();
      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: p.rigidity === 'soft' ? 0.85 : 0.38,
        metalness: p.category === 'electronics' ? 0.28 : 0.08,
        transparent: isPast,
        opacity: isPast ? 0.24 : 0.96,
      });

      const itemGroup = new THREE.Group();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData = { placement: p };
      itemGroup.add(mesh);
      pickable.push(mesh);

      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({
          color: isCurrent ? 0xffffff : isPast ? 0x64748b : 0xe2e8f0,
          transparent: true,
          opacity: isCurrent ? 1 : isPast ? 0.28 : 0.6,
        })
      );
      itemGroup.add(edges);

      const tx = px + dx / 2 - cx;
      const ty = pz + dz / 2;
      const tz = py + dy / 2 - cz;
      itemGroup.position.set(tx, isCurrent ? ty + 20 : ty, tz);
      root.add(itemGroup);

      if (isCurrent) {
        flyGroup = itemGroup;
        flyTargetY = ty;
      }
    }

    // Center of Mass Marker (Glowing Yellow Sphere + Gravity Line)
    const comSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.25, 18, 18),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    comSphere.position.set(com[0] - cx, com[2], com[1] - cz);
    root.add(comSphere);

    const maxDim = Math.max(L, W, H);
    stateRef.current.dist = maxDim * 1.72;

    const updateCam = () => {
      const { yaw, pitch, dist } = stateRef.current;
      const targetY = H * 0.42;
      camera.position.set(
        dist * Math.cos(pitch) * Math.sin(yaw),
        targetY + dist * Math.sin(pitch),
        dist * Math.cos(pitch) * Math.cos(yaw)
      );
      camera.lookAt(0, targetY, 0);
    };
    updateCam();

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const dom = renderer.domElement;
    const onDown = (e: PointerEvent) => {
      stateRef.current.dragging = true;
      stateRef.current.moved = false;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
    };

    const onMove = (e: PointerEvent) => {
      const rect = dom.getBoundingClientRect();
      if (stateRef.current.dragging) {
        const dx = e.clientX - stateRef.current.lastX;
        const dy = e.clientY - stateRef.current.lastY;
        if (Math.abs(dx) + Math.abs(dy) > 3) stateRef.current.moved = true;
        stateRef.current.lastX = e.clientX;
        stateRef.current.lastY = e.clientY;
        stateRef.current.yaw -= dx * 0.009;
        stateRef.current.pitch = Math.max(0.12, Math.min(1.42, stateRef.current.pitch + dy * 0.008));
        updateCam();
        setHovered(null);
        return;
      }
      // Hover raycast
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickable, false);
      if (hits.length > 0 && hits[0].object.userData?.placement) {
        setHovered({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          item: hits[0].object.userData.placement as Placement,
        });
        dom.style.cursor = 'pointer';
      } else {
        setHovered(null);
        dom.style.cursor = 'grab';
      }
    };

    const onUp = (e: PointerEvent) => {
      const wasClick = stateRef.current.dragging && !stateRef.current.moved;
      stateRef.current.dragging = false;
      if (wasClick && onSelectStep) {
        const rect = dom.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(pickable, false);
        if (hits.length > 0 && hits[0].object.userData?.placement) {
          onSelectStep((hits[0].object.userData.placement as Placement).step);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      stateRef.current.dist = Math.max(36, Math.min(185, stateRef.current.dist + e.deltaY * 0.05));
      updateCam();
    };

    dom.addEventListener('pointerdown', onDown);
    dom.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 640;
      const nh = container.clientHeight || 430;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    // Smooth animation loop (handles fly-in easing + smooth rotation updates)
    let rafId = 0;
    const startTs = performance.now();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (flyGroup) {
        const t = Math.min(1, (performance.now() - startTs) / 420);
        const ease = 1 - Math.pow(1 - t, 3);
        flyGroup.position.y = flyTargetY + (1 - ease) * 20;
      }
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('pointerdown', onDown);
      dom.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [suitcase, placements, activeStep, com, workspaceMode, onSelectStep]);

  const activeItem = activeStep !== null ? placements.find((p) => p.step === activeStep) : null;

  return (
    <div className="viewer3d-wrap">
      <div ref={mountRef} style={{ width: '100%', height: '100%' }} />
      {hovered && (
        <div
          style={{
            position: 'absolute',
            left: Math.min(hovered.x + 14, 420),
            top: Math.max(12, hovered.y - 54),
            background: 'rgba(15, 23, 42, 0.94)',
            border: '1px solid #38bdf8',
            borderRadius: 9,
            padding: '6px 10px',
            color: '#f8fafc',
            fontSize: 11.5,
            pointerEvents: 'none',
            boxShadow: '0 8px 20px rgba(0,0,0,0.35)',
            zIndex: 10,
          }}
        >
          <div style={{ fontWeight: 700, color: '#fde68a' }}>
            #{hovered.item.step} {hovered.item.name}
          </div>
          <div className="tabular" style={{ color: '#cbd5e1', marginTop: 2 }}>
            {hovered.item.rawDims.join('×')}cm · {hovered.item.massKg.toFixed(2)}kg ·{' '}
            {hovered.item.layer === 'bottom' ? '底层' : hovered.item.layer === 'middle' ? '中层' : '顶层'}
          </div>
        </div>
      )}
      <div className="viewer3d-hud">
        <span className="viewer3d-pill">
          拖拽旋转 · 滚轮缩放 · 悬停/点击查件 ·{' '}
          {workspaceMode === 'travel' ? '蓝轮=滚轮端 · 黄点=质心' : workspaceMode === 'ecommerce' ? '最小选箱模式' : 'EVA 防撞泡棉模式'}
        </span>
        <span
          className="viewer3d-pill"
          style={{ borderColor: activeItem ? '#f59e0b' : undefined, color: activeItem ? '#fde68a' : undefined }}
        >
          {activeItem ? `飞入第 #${activeItem.step} 步：${activeItem.name}` : `全览 · 已装入 ${placements.length} 件`}
        </span>
      </div>
    </div>
  );
};
