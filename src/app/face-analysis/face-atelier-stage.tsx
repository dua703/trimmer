"use client";

import { Component, Suspense, useLayoutEffect, useRef, type ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, PresentationControls, useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";

const FEMALE_URL = "/models/female-head/female-head.glb";
const MALE_URL = "/models/lee-perry-smith/LeePerrySmith.glb";
const MALE_COLOR = "/models/lee-perry-smith/Map-COL.jpg";
const MALE_SPEC = "/models/lee-perry-smith/Map-SPEC.jpg";
const MALE_NORMAL = "/models/lee-perry-smith/Infinite-Level_02_Tangent_SmoothUV.jpg";

class RenderFallback extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function FaceAtelierStage({
  portrait,
  analyzing,
}: {
  portrait: "female" | "male";
  analyzing: boolean;
}) {
  const label = portrait === "female" ? "Female 3D head" : "Male 3D head";

  return (
    <div className="atelier-stage" aria-label={label}>
      <Canvas
        camera={{ position: [0, 0.18, 3.55], fov: 28, near: 0.1, far: 20 }}
        dpr={[1, 1.6]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        shadows
      >
        <color attach="background" args={["#2b1224"]} />
        <fog attach="fog" args={["#2b1224", 4.8, 8.4]} />
        <ambientLight intensity={0.46} color="#ffe8dc" />
        <spotLight
          position={[1.8, 2.2, 2.1]}
          angle={0.46}
          penumbra={0.88}
          intensity={36}
          color="#fff6ef"
          castShadow
        />
        <spotLight position={[-2.2, 0.7, 1.5]} angle={0.5} penumbra={0.9} intensity={16} color="#d4a07a" />
        <directionalLight position={[0.15, 0.35, 2.8]} intensity={1.15} color="#e8a0a8" />
        <Suspense fallback={null}>
          <RenderFallback fallback={null}>
            <PresentationControls
              snap
              cursor
              speed={1.05}
              polar={[-Math.PI / 12, Math.PI / 10]}
              azimuth={[-Math.PI / 6, Math.PI / 6]}
            >
              <group position={[0, -0.3, 0]}>
                {portrait === "female" ? <FemaleHead /> : <MaleHead />}
                <ScanBeam analyzing={analyzing} />
              </group>
            </PresentationControls>
          </RenderFallback>
        </Suspense>
        <ContactShadows opacity={0.34} scale={4.6} blur={2.4} far={2} color="#14080f" />
      </Canvas>
    </div>
  );
}

function FemaleHead() {
  const gltf = useGLTF(FEMALE_URL);

  useLayoutEffect(() => {
    gltf.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) {
        return;
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const previous = mesh.material as THREE.MeshStandardMaterial;
      const map = previous?.map ?? null;
      const normalMap = previous?.normalMap ?? null;
      mesh.material = new THREE.MeshPhysicalMaterial({
        map,
        normalMap,
        color: new THREE.Color("#e8b496"),
        roughness: 0.44,
        metalness: 0,
        sheen: 0.32,
        sheenColor: new THREE.Color("#c45c6a"),
        sheenRoughness: 0.62,
        clearcoat: 0.05,
        clearcoatRoughness: 0.58,
        normalScale: new THREE.Vector2(0.7, 0.7),
      });
      if (map) {
        map.colorSpace = THREE.SRGBColorSpace;
        map.needsUpdate = true;
      }
    });
    fitHead(gltf.scene, 1.12);
  }, [gltf.scene]);

  return <primitive object={gltf.scene} />;
}

function MaleHead() {
  const gltf = useGLTF(MALE_URL);
  const colorMap = useTexture(MALE_COLOR);
  const specMap = useTexture(MALE_SPEC);
  const normalMap = useTexture(MALE_NORMAL);

  useLayoutEffect(() => {
    colorMap.colorSpace = THREE.SRGBColorSpace;
    colorMap.flipY = false;
    specMap.flipY = false;
    normalMap.flipY = false;
    colorMap.needsUpdate = true;

    gltf.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) {
        return;
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.material = new THREE.MeshStandardMaterial({
        map: colorMap,
        roughnessMap: specMap,
        roughness: 0.5,
        metalness: 0.04,
        normalMap,
        normalScale: new THREE.Vector2(0.78, 0.78),
      });
    });
    fitHead(gltf.scene, 1.08);
  }, [colorMap, gltf.scene, normalMap, specMap]);

  return <primitive object={gltf.scene} />;
}

function fitHead(scene: THREE.Object3D, targetHeight: number) {
  scene.position.set(0, 0, 0);
  scene.rotation.set(0, 0, 0);
  scene.scale.set(1, 1, 1);
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  scene.position.sub(center);
  scene.scale.setScalar(targetHeight / Math.max(size.y, 0.001));
  scene.position.multiplyScalar(scene.scale.x);
}

function ScanBeam({ analyzing }: { analyzing: boolean }) {
  const ref = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!ref.current) {
      return;
    }
    const speed = analyzing ? 2.3 : 1.1;
    const t = (Math.sin(state.clock.elapsedTime * speed) + 1) / 2;
    ref.current.position.y = THREE.MathUtils.lerp(0.52, -0.5, t);
    const material = ref.current.material as THREE.MeshBasicMaterial;
    material.opacity = analyzing ? 0.36 : 0.2;
  });

  return (
    <mesh ref={ref} position={[0, 0.18, 0.28]}>
      <planeGeometry args={[1.28, 0.055]} />
      <meshBasicMaterial color="#d4a07a" transparent opacity={0.2} depthWrite={false} />
    </mesh>
  );
}

useGLTF.preload(FEMALE_URL);
useGLTF.preload(MALE_URL);
