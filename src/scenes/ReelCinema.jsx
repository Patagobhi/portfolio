import { useEffect, useMemo } from 'react';
import { CanvasTexture, MeshBasicMaterial, SRGBColorSpace } from 'three';
import { model } from './assets.js';
import { dress } from './Place.jsx';
import { places } from '../world/generated/index.js';
import { asset } from '../systems/asset.js';
import { GAMEPLAY_TRAILER_URL, TRAILER_POSTER } from '../data/config.js';

const { place, screen } = places.reel;
/** The Blender-built cinema, with the reel's title card on its screen. */
export default function ReelCinema() {
  const object = useMemo(() => dress(model('reel', 'PRJ_ReelCinema')), []);
  const { material, texture, draw } = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 576; const g = c.getContext('2d'), texture = new CanvasTexture(c); texture.colorSpace = SRGBColorSpace; texture.anisotropy = 4;
    const draw = (img) => {
      g.fillStyle = '#0b1230'; g.fillRect(0, 0, 1024, 576);
      if (img) { g.globalAlpha = 0.75; g.drawImage(img, 0, 0, 1024, 576); g.globalAlpha = 1; }
      const q = g.createLinearGradient(0, 0, 0, 576); q.addColorStop(0, 'rgba(11,14,44,.25)'); q.addColorStop(1, 'rgba(11,14,44,.92)'); g.fillStyle = q; g.fillRect(0, 0, 1024, 576);
      g.fillStyle = '#ffb45e'; g.beginPath(); g.arc(512, 226, 62, 0, 7); g.fill(); g.fillStyle = '#2a0f1e'; g.beginPath(); g.moveTo(494, 194); g.lineTo(494, 258); g.lineTo(546, 226); g.fill();
      g.textAlign = 'center'; g.fillStyle = '#fff0dc'; g.font = '700 88px "Bodoni Moda Variable", serif'; g.fillText('Gameplay Reel', 512, 420);
      g.font = '500 32px "Plus Jakarta Sans Variable", sans-serif'; g.fillStyle = '#ffd9a8'; g.fillText(GAMEPLAY_TRAILER_URL ? 'Step up and press E' : 'Premiering soon', 512, 482);
      texture.needsUpdate = true;
    };
    draw(); return { material: new MeshBasicMaterial({ map: texture, color: '#d8d8d8' }), texture, draw };
  }, []);
  useEffect(() => { const i = new Image(); i.onload = () => draw(i); i.src = asset(TRAILER_POSTER); return () => { i.onload = null; }; }, [draw]);
  useEffect(() => () => { texture.dispose(); material.dispose(); }, [texture, material]);
  return (
    <group position={[place.x, place.y, place.z]} rotation-y={place.yaw}>
      <primitive object={object} />
      <mesh position={[screen.p[0], screen.p[1], 0.09]} material={material}><planeGeometry args={[4.24, 2.385]} /></mesh>
    </group>
  );
}
