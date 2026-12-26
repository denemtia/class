// 3D 모델(Kenney CC0, assets/NOTICE.md). 불러오는 동안은 대신 그릴 도형(fallback)을 보여 주고, 다 불러오면 바꿔 끼운다.
import {GLTFLoader} from "./vendor/GLTFLoader.js";
const cache = {}; let loader;
const load = name => cache[name] ||= new Promise((ok, no) => (loader ||= new GLTFLoader()).load(new URL(`assets/${name}.glb`, import.meta.url).href, g => ok(g), undefined, no));
// name: "racing/vehicle-truck-red" 등. size: 가장 긴 변의 길이(월드 단위). rotY: 돌려 놓기. onLoad(모델, gltf)
export function asset(T, name, {size = 1, rotY = 0, fallback = null, onLoad = null, share = false} = {}) {
  const holder = new T.Group(); if (fallback) holder.add(fallback);
  load(name).then(g => { const m = share ? g.scene : g.scene.clone(true), box = new T.Box3().setFromObject(m), s = new T.Vector3(); box.getSize(s);
    const k = size / Math.max(s.x, s.y, s.z); m.scale.setScalar(k); m.position.set(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k);
    const turn = new T.Group(); turn.rotation.y = rotY; turn.add(m); if (fallback) holder.remove(fallback); holder.add(turn); onLoad && onLoad(m, g); }).catch(() => {});
  return holder;
}
