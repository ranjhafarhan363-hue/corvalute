import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface HeroHardware3DProps {
  fallbackImage: string;
  fallbackAlt: string;
}

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /swiftshader|llvmpipe|software|mesa offscreen|subzero/i.test(renderer);
  } catch {
    return false;
  }
}

function createPcbTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0d131d';
    ctx.fillRect(0, 0, 512, 256);

    // Subtle matte fiberglass grid
    ctx.strokeStyle = 'rgba(40, 120, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 512; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    for (let y = 0; y < 256; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }

    // Circuit trace buses
    for (let i = 0; i < 18; i++) {
      const y = 24 + i * 11;
      ctx.strokeStyle = i % 4 === 0 ? 'rgba(40, 120, 255, 0.5)' : 'rgba(165, 180, 200, 0.22)';
      ctx.lineWidth = i % 4 === 0 ? 1.6 : 1;
      ctx.beginPath();
      ctx.moveTo(16, y);
      ctx.lineTo(140 + (i % 5) * 18, y);
      ctx.lineTo(168 + (i % 5) * 18, y + (i % 2 === 0 ? 8 : -8));
      ctx.lineTo(486, y + (i % 2 === 0 ? 8 : -8));
      ctx.stroke();
    }

    // Solder pads & vias
    for (let i = 0; i < 42; i++) {
      const px = 34 + ((i * 73) % 440);
      const py = 28 + ((i * 47) % 200);
      ctx.fillStyle = i % 3 === 0 ? '#c8a654' : '#64748b';
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Backplate silkscreen branding
    ctx.fillStyle = 'rgba(220, 230, 245, 0.72)';
    ctx.font = '600 18px sans-serif';
    ctx.fillText('COREVAULT', 28, 224);
    ctx.fillStyle = '#2878FF';
    ctx.font = '500 11px monospace';
    ctx.fillText('3D SHOWCASE // DUAL-FAN ARCHITECTURE', 148, 222);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createCpuIhsTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#cfd6e0');
    grad.addColorStop(0.5, '#a8b2c1');
    grad.addColorStop(1, '#dce3ec');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle brushed metal lines
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    for (let y = 0; y < 256; y += 3) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }

    // Etched marking
    ctx.fillStyle = '#182030';
    ctx.font = '700 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CV', 128, 108);
    ctx.font = '600 13px monospace';
    ctx.fillStyle = '#1e3a8a';
    ctx.fillText('COREVAULT', 128, 134);
    ctx.font = '500 11px monospace';
    ctx.fillStyle = '#334155';
    ctx.fillText('HARDWARE SERIES', 128, 158);
    ctx.fillText('PKR // TESTED', 128, 178);

    // Inner chamfer frame
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 216, 216);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createShadowPlaneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
    grad.addColorStop(0, 'rgba(40, 120, 255, 0.22)');
    grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.45)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildFanGroup(
  radius: number,
  bladeMat: THREE.Material,
  hubMat: THREE.Material,
  capMat: THREE.Material
): THREE.Group {
  const fan = new THREE.Group();
  const hubGeo = new THREE.CylinderGeometry(radius * 0.28, radius * 0.3, 0.12, 24);
  const hub = new THREE.Mesh(hubGeo, hubMat);
  hub.rotation.x = Math.PI / 2;
  fan.add(hub);

  const capGeo = new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, 0.135, 24);
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.rotation.x = Math.PI / 2;
  fan.add(cap);

  const bladeGeo = new THREE.BoxGeometry(radius * 0.62, radius * 0.22, 0.028);
  const bladeCount = 9;
  for (let i = 0; i < bladeCount; i++) {
    const angle = (i / bladeCount) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.rotation.z = angle;
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.set(radius * 0.56, 0, 0);
    blade.rotation.x = 0.46;
    blade.rotation.y = 0.12;
    pivot.add(blade);
    fan.add(pivot);
  }
  return fan;
}

export default function HeroHardware3D({ fallbackImage, fallbackAlt }: HeroHardware3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Respect prefers-reduced-motion: render clean static studio photo
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setFallbackMode(true);
      return;
    }

    let width = container.clientWidth || 560;
    let height = container.clientHeight || 420;

    let renderer: THREE.WebGLRenderer;
    try {
      const testCanvas = document.createElement('canvas');
      const testGl =
        testCanvas.getContext('webgl2') ||
        testCanvas.getContext('webgl') ||
        testCanvas.getContext('experimental-webgl');
      if (!testGl) {
        setFallbackMode(true);
        return;
      }
      const isSwTest = detectSoftwareWebGL(testGl as WebGLRenderingContext);

      renderer = new THREE.WebGLRenderer({
        antialias: !isSwTest,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallbackMode(true);
      return;
    }

    const isSoftwareGl = detectSoftwareWebGL(renderer.getContext());
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    if (!isSoftwareGl) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'pan-y';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setFallbackMode(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const scene = new THREE.Scene();

    // Environment lighting (identical intensities on all devices)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 50);
    camera.position.set(0.35, 1.35, 6.2);
    camera.lookAt(0, -0.05, 0);

    // Three-point studio lighting + electric-blue rim
    const hemi = new THREE.HemisphereLight(0xd4e2ff, 0x0c111b, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.25);
    keyLight.position.set(4.2, 5.4, 4.8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 16;
      const d = 3.6;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.025;
    }
    scene.add(keyLight);

    const rimBlue = new THREE.DirectionalLight(0x2878ff, 2.1);
    rimBlue.position.set(-4.5, 1.8, -3.2);
    scene.add(rimBlue);

    const counterRim = new THREE.DirectionalLight(0xcfe0ff, 0.75);
    counterRim.position.set(3.5, -1.6, -3.8);
    scene.add(counterRim);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const pcbTex = createPcbTexture(maxAniso);
    const ihsTex = createCpuIhsTexture(maxAniso);
    const shadowTex = createShadowPlaneTexture();

    // Shared PBR materials
    const shroudMat = new THREE.MeshStandardMaterial({
      color: 0x1a202c,
      metalness: 0.78,
      roughness: 0.28,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x0f141e,
      metalness: 0.72,
      roughness: 0.42,
    });
    const silverMetalMat = new THREE.MeshStandardMaterial({
      color: 0xc5cbd5,
      metalness: 0.9,
      roughness: 0.22,
    });
    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xc27b4b,
      metalness: 0.92,
      roughness: 0.25,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd9b355,
      metalness: 0.94,
      roughness: 0.24,
    });
    const ledBlueMat = new THREE.MeshStandardMaterial({
      color: 0x2878ff,
      emissive: new THREE.Color(0x2878ff),
      emissiveIntensity: 1.85,
      roughness: 0.2,
      metalness: 0.1,
    });
    const pcbMat = new THREE.MeshStandardMaterial({
      map: pcbTex,
      roughness: 0.55,
      metalness: 0.25,
    });
    const cpuSubstrateMat = new THREE.MeshStandardMaterial({
      color: 0x12322b,
      roughness: 0.52,
      metalness: 0.2,
    });
    const cpuIhsMat = new THREE.MeshStandardMaterial({
      map: ihsTex,
      metalness: 0.88,
      roughness: 0.24,
    });

    // Root hero showcase rig
    const heroRig = new THREE.Group();
    scene.add(heroRig);

    // --- 1. GPU ASSEMBLY ---
    const gpu = new THREE.Group();
    gpu.position.set(-0.22, -0.1, 0);
    gpu.rotation.set(0.18, -0.44, 0.08);
    heroRig.add(gpu);

    // Extruded beveled shroud with dual fan cutouts
    const shroudShape = new THREE.Shape();
    const sw = 3.5;
    const sh = 1.48;
    const r = 0.14;
    shroudShape.moveTo(-sw / 2 + r, -sh / 2);
    shroudShape.lineTo(sw / 2 - r, -sh / 2);
    shroudShape.quadraticCurveTo(sw / 2, -sh / 2, sw / 2, -sh / 2 + r);
    shroudShape.lineTo(sw / 2, sh / 2 - r);
    shroudShape.quadraticCurveTo(sw / 2, sh / 2, sw / 2 - r, sh / 2);
    shroudShape.lineTo(-sw / 2 + r, sh / 2);
    shroudShape.quadraticCurveTo(-sw / 2, sh / 2, -sw / 2, sh / 2 - r);
    shroudShape.lineTo(-sw / 2, -sh / 2 + r);
    shroudShape.quadraticCurveTo(-sw / 2, -sh / 2, -sw / 2 + r, -sh / 2);

    const fanHole1 = new THREE.Path();
    fanHole1.absarc(-0.78, 0, 0.54, 0, Math.PI * 2, true);
    shroudShape.holes.push(fanHole1);

    const fanHole2 = new THREE.Path();
    fanHole2.absarc(0.78, 0, 0.54, 0, Math.PI * 2, true);
    shroudShape.holes.push(fanHole2);

    const shroudGeo = new THREE.ExtrudeGeometry(shroudShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.04,
      bevelThickness: 0.04,
    });
    shroudGeo.center();
    const shroudMesh = new THREE.Mesh(shroudGeo, shroudMat);
    shroudMesh.position.z = 0.16;
    shroudMesh.castShadow = !isSoftwareGl;
    shroudMesh.receiveShadow = !isSoftwareGl;
    gpu.add(shroudMesh);

    // Silver machined chamfer rings around fans
    const ringGeo = new THREE.TorusGeometry(0.555, 0.024, 14, 48);
    [-0.78, 0.78].forEach((fx) => {
      const ring = new THREE.Mesh(ringGeo, silverMetalMat);
      ring.position.set(fx, 0, 0.34);
      gpu.add(ring);
    });

    // Inner blue accent ring glow
    const blueRingGeo = new THREE.TorusGeometry(0.51, 0.01, 10, 48);
    [-0.78, 0.78].forEach((fx) => {
      const bRing = new THREE.Mesh(blueRingGeo, ledBlueMat);
      bRing.position.set(fx, 0, 0.29);
      gpu.add(bRing);
    });

    // Dual spinning axial fans
    const fanLeft = buildFanGroup(0.51, darkMetalMat, silverMetalMat, ledBlueMat);
    fanLeft.position.set(-0.78, 0, 0.22);
    gpu.add(fanLeft);

    const fanRight = buildFanGroup(0.51, darkMetalMat, silverMetalMat, ledBlueMat);
    fanRight.position.set(0.78, 0, 0.22);
    gpu.add(fanRight);

    // Heatsink core fin array (instanced)
    const finGeo = new THREE.BoxGeometry(0.022, 1.24, 0.24);
    const finCount = 34;
    const fins = new THREE.InstancedMesh(finGeo, silverMetalMat, finCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < finCount; i++) {
      dummy.position.set(-1.58 + i * (3.16 / (finCount - 1)), 0, -0.05);
      dummy.updateMatrix();
      fins.setMatrixAt(i, dummy.matrix);
    }
    fins.instanceMatrix.needsUpdate = true;
    gpu.add(fins);

    // Copper heatpipes curving along top edge
    [-0.18, 0, 0.18].forEach((offset, idx) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.35, 0.56 + offset * 0.22, -0.06),
        new THREE.Vector3(-0.6, 0.8 + idx * 0.04, -0.04),
        new THREE.Vector3(0.6, 0.8 + idx * 0.04, -0.04),
        new THREE.Vector3(1.38, 0.56 + offset * 0.22, -0.06),
      ]);
      const pipeGeo = new THREE.TubeGeometry(curve, 32, 0.036, 12, false);
      const pipe = new THREE.Mesh(pipeGeo, idx === 1 ? silverMetalMat : copperMat);
      gpu.add(pipe);
    });

    // PCB board with custom canvas trace texture
    const pcbGeo = new THREE.BoxGeometry(3.42, 1.38, 0.065);
    const pcb = new THREE.Mesh(pcbGeo, pcbMat);
    pcb.position.set(0, 0, -0.22);
    pcb.castShadow = !isSoftwareGl;
    gpu.add(pcb);

    // Electric-blue LED side accent bar
    const ledBarGeo = new THREE.BoxGeometry(1.72, 0.055, 0.065);
    const ledBar = new THREE.Mesh(ledBarGeo, ledBlueMat);
    ledBar.position.set(-0.22, 0.78, 0.22);
    gpu.add(ledBar);

    // 8-pin PCIe power connector block
    const pwrGeo = new THREE.BoxGeometry(0.46, 0.19, 0.24);
    const pwr = new THREE.Mesh(pwrGeo, darkMetalMat);
    pwr.position.set(1.16, 0.76, 0.06);
    gpu.add(pwr);

    // Gold PCIe x16 edge fingers
    const pcieGeo = new THREE.BoxGeometry(1.86, 0.14, 0.04);
    const pcie = new THREE.Mesh(pcieGeo, goldMat);
    pcie.position.set(-0.32, -0.76, -0.22);
    gpu.add(pcie);

    // Stainless rear I/O mounting bracket
    const ioGeo = new THREE.BoxGeometry(0.08, 1.88, 0.42);
    const ioBracket = new THREE.Mesh(ioGeo, silverMetalMat);
    ioBracket.position.set(-1.82, -0.06, -0.04);
    gpu.add(ioBracket);

    const ioTabGeo = new THREE.BoxGeometry(0.32, 0.06, 0.42);
    const ioTab = new THREE.Mesh(ioTabGeo, silverMetalMat);
    ioTab.position.set(-1.95, 0.85, -0.04);
    gpu.add(ioTab);

    // --- 2. FLOATING CPU CORE MODULE ---
    const cpuGroup = new THREE.Group();
    cpuGroup.position.set(1.62, 0.86, 0.62);
    cpuGroup.rotation.set(0.32, -0.58, -0.18);
    heroRig.add(cpuGroup);

    const subGeo = new THREE.BoxGeometry(1.06, 1.06, 0.07);
    const substrate = new THREE.Mesh(subGeo, cpuSubstrateMat);
    substrate.castShadow = !isSoftwareGl;
    cpuGroup.add(substrate);

    // Gold pin-1 indicator triangle corner
    const pinMarkGeo = new THREE.BoxGeometry(0.11, 0.11, 0.078);
    const pinMark = new THREE.Mesh(pinMarkGeo, goldMat);
    pinMark.position.set(-0.43, -0.43, 0);
    cpuGroup.add(pinMark);

    // Nickel-plated brushed IHS lid
    const ihsGeo = new THREE.BoxGeometry(0.84, 0.84, 0.11);
    const ihs = new THREE.Mesh(ihsGeo, [
      silverMetalMat,
      silverMetalMat,
      silverMetalMat,
      silverMetalMat,
      cpuIhsMat,
      silverMetalMat,
    ]);
    ihs.position.z = 0.07;
    cpuGroup.add(ihs);

    // Thin electric-blue perimeter glow ring behind CPU
    const cpuRingGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.12, 1.12, 0.08));
    const cpuRingMat = new THREE.LineBasicMaterial({
      color: 0x2878ff,
      transparent: true,
      opacity: 0.65,
    });
    const cpuEdge = new THREE.LineSegments(cpuRingGeo, cpuRingMat);
    cpuGroup.add(cpuEdge);

    // Soft studio contact shadow plane beneath rig
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 3.6),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, -1.62, 0);
    scene.add(shadowPlane);

    // Pointer parallax & gentle drag orbit (never traps page scroll)
    let pointerX = 0;
    let pointerY = 0;
    let smoothPtrX = 0;
    let smoothPtrY = 0;
    let dragActive = false;
    let dragLastX = 0;
    let dragOffsetY = 0;
    let targetDragY = 0;

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      if (dragActive) {
        targetDragY += (e.clientX - dragLastX) * 0.008;
        dragLastX = e.clientX;
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      dragActive = true;
      dragLastX = e.clientX;
    };
    const onPointerUp = () => {
      dragActive = false;
    };
    const onPointerLeave = () => {
      dragActive = false;
      pointerX = 0;
      pointerY = 0;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointerleave', onPointerLeave);

    // Resize observer to stay crisp & zero-CLS
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      width = container.clientWidth || 560;
      height = container.clientHeight || 420;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    });
    resizeObserver.observe(container);

    // Animation loop with delta clamping, cinematic arrival, & software-GL pacing
    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let prevTime = performance.now();
    let elapsed = 0;

    // Start rig slightly pulled back & tilted for a smooth reveal settle
    heroRig.scale.setScalar(0.92);
    heroRig.position.y = -0.22;

    const afterDraw = (cb: FrameRequestCallback) => {
      if (isSoftwareGl) {
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = window.requestAnimationFrame(cb);
        }, 42);
      } else {
        rafId = window.requestAnimationFrame(cb);
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;
      elapsed += dt;

      // Smooth arrival progress (0 -> 1 over ~1.15s, cubic ease-out)
      const introRaw = Math.min(1, elapsed / 1.15);
      const introEase = 1 - Math.pow(1 - introRaw, 3);
      const fanRamp = 0.25 + 0.75 * introEase;

      // Spin axial GPU fans smoothly with initial ramp-up
      fanLeft.rotation.z -= dt * 4.2 * fanRamp;
      fanRight.rotation.z -= dt * 4.55 * fanRamp;

      // Smooth pointer tracking & damped drag orbit
      const damp = 1 - Math.exp(-5.2 * dt);
      smoothPtrX += (pointerX - smoothPtrX) * damp;
      smoothPtrY += (pointerY - smoothPtrY) * damp;
      dragOffsetY += (targetDragY - dragOffsetY) * damp;
      if (!dragActive) {
        targetDragY *= Math.exp(-0.55 * dt);
      }

      // Scale & floating drift
      const scaleTarget = 0.92 + 0.08 * introEase;
      heroRig.scale.setScalar(scaleTarget);
      heroRig.position.y = (1 - introEase) * -0.22 + Math.sin(elapsed * 1.1) * 0.085;

      gpu.rotation.y += (-0.44 + smoothPtrX * 0.28 + dragOffsetY - gpu.rotation.y) * damp;
      gpu.rotation.x += (0.18 + smoothPtrY * 0.16 - gpu.rotation.x) * damp;
      gpu.rotation.z += (0.08 - smoothPtrX * 0.03 - gpu.rotation.z) * damp;

      // Floating CPU secondary orbit
      cpuGroup.position.y = 0.86 + Math.sin(elapsed * 1.45 + 1.1) * 0.13;
      cpuGroup.position.x = 1.62 + Math.cos(elapsed * 0.85) * 0.06;
      cpuGroup.rotation.y = -0.58 + elapsed * 0.26 + smoothPtrX * 0.22;
      cpuGroup.rotation.x = 0.32 + Math.sin(elapsed * 0.9) * 0.09 + smoothPtrY * 0.12;

      // Subtle living electric-blue rim pulse & LED breathing
      const breath = 0.5 + 0.5 * Math.sin(elapsed * 1.9);
      ledBlueMat.emissiveIntensity = 1.55 + breath * 0.6;
      rimBlue.intensity = 1.85 + breath * 0.55;
      cpuRingMat.opacity = 0.5 + breath * 0.32;

      // Mouse-responsive studio key light glint across machined metal
      keyLight.position.x = 4.2 + smoothPtrX * 1.6;
      keyLight.position.y = 5.4 - smoothPtrY * 1.1;

      // Subtle camera parallax depth
      camera.position.x = 0.35 + smoothPtrX * 0.28;
      camera.position.y = 1.35 - smoothPtrY * 0.18;
      camera.lookAt(0, -0.05, 0);

      renderer.render(scene, camera);
      afterDraw(tick);
    };

    renderer.render(scene, camera);
    afterDraw(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointerleave', onPointerLeave);
      dom.removeEventListener('webglcontextlost', onContextLost);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry?.dispose();
          const mat = obj.material;
          if (Array.isArray(mat)) {
            mat.forEach((m) => m.dispose());
          } else if (mat) {
            mat.dispose();
          }
        }
      });
      pcbTex.dispose();
      ihsTex.dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  if (fallbackMode) {
    return (
      <img
        src={fallbackImage}
        alt={fallbackAlt}
        className="w-full h-full object-cover"
      />
    );
  }

  return (
    <div
      ref={containerRef}
      className="w-full h-full cursor-grab active:cursor-grabbing"
      aria-label="Interactive 3D CoreVault hardware showcase visual"
    />
  );
}
