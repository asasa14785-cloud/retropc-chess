# Retro PC Chess — 3D Model

A retro-styled personal computer chess set, modeled as a single glTF binary (`.glb`) asset.

## الملف

| | |
|---|---|
| الملف | `retropc_chess.glb` |
| الصيغة | glTF 2.0 Binary (GLB) |
| الحجم | ~78.95 MiB (82.8 MB) |
| الاستخدام | Three.js / Babylon.js / Blender / أي محرك يدعم glTF |

## الاستخدام

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const gltf = await new GLTFLoader().loadAsync('retropc_chess.glb');
scene.add(gltf.scene);
```

## ملاحظة

الملف أكبر من 50 MiB، لذا ينصح باستخدام Git LFS عند إضافة تعديلات مستقبلية كبيرة،
أو تحميله مباشرة من صفحة الملف عبر زر **Download**.

## اللعبة الكاملة

داخل مجلد [`retropc-3d-chess-game/`](retropc-3d-chess-game/) توجد لعبة شطرنج ثلاثية
الأبعاد كاملة وقابلة للعب مبنية على هذا الموديل (React + Vite + Three.js + chess.js):

```bash
cd retropc-3d-chess-game
npm install
npm run dev      # http://localhost:5173
npm run build    # نسخة واحدة مستقلة dist/index.html
```

التفاصيل الكاملة في [README اللعبة](retropc-3d-chess-game/README.md).
