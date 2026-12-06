
import { useEffect, useRef } from "react";
import * as THREE from "three";

function Scene() {
  const mountRef = useRef(null);

  useEffect(() => {
    const mount = mountRef.current;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      75, 1, 0.1, 100
    );

    camera.position.z = 4;

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
    });

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, 2)
    );

    mount.appendChild(renderer.domElement);

    const geometry = new THREE.TorusKnotGeometry(
      1, 0.35, 180, 32
    );

    const material = new THREE.MeshBasicMaterial({
      color: 0xcaff45,
      wireframe: true,
    });

    const object = new THREE.Mesh(geometry, material);

    scene.add(object);

    let mouseX = 0;
    let mouseY = 0;
    let frame;

    function handleMouse(event) {
      mouseX = event.clientX / window.innerWidth - 0.5;
      mouseY = event.clientY / window.innerHeight - 0.5;
    }

    function resize() {
      const width = mount.clientWidth;
      const height = mount.clientHeight;

      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    window.addEventListener("pointermove", handleMouse);
    window.addEventListener("resize", resize);

    resize();

    function animate() {
      frame = requestAnimationFrame(animate);

      object.rotation.x += 0.005;
      object.rotation.y += 0.008;

      scene.rotation.x +=
        (mouseY - scene.rotation.x) * 0.05;

      scene.rotation.y +=
        (mouseX - scene.rotation.y) * 0.05;

      renderer.render(scene, camera);
    }

    animate();

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", handleMouse);
      window.removeEventListener("resize", resize);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div className="scene" ref={mountRef} />;
}

export default Scene;