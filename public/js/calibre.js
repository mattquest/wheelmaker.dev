/**
 * wheelmaker.dev — Calibre WM-26
 * Procedural 3D mechanical watch movement with realistic escapement kinematics,
 * PBR studio lighting, horological surface textures, and exploded-view architecture.
 */
import * as THREE from "./vendor/three.module.min.js";

const TWO_PI = Math.PI * 2;

/* ==================== PROCEDURAL PBR SURFACE TEXTURES ==================== */

function createPerlageTexture() {
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#7a7a7a";
    ctx.fillRect(0, 0, size, size);

    const step = 30;
    const radius = 20;
    for (let y = -step; y <= size + step; y += step * 0.78) {
        const offset = Math.round(y / (step * 0.78)) % 2 === 0 ? 0 : step * 0.5;
        for (let x = -step; x <= size + step; x += step) {
            const cx = x + offset;
            const cy = y;
            const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, radius);
            g.addColorStop(0.0, "rgba(230,230,230,0.45)");
            g.addColorStop(0.35, "rgba(85,85,85,0.45)");
            g.addColorStop(0.68, "rgba(210,210,210,0.42)");
            g.addColorStop(1.0, "rgba(110,110,110,0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, TWO_PI);
            ctx.fill();
        }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1.5, 1.5);
    return tex;
}

function createGenevaStripesTexture() {
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");

    const stripes = 8;
    const w = size / stripes;
    for (let i = 0; i < stripes; i++) {
        const x0 = i * w;
        const grad = ctx.createLinearGradient(x0, 0, x0 + w, 0);
        grad.addColorStop(0.0, "#4a4a4a");
        grad.addColorStop(0.14, "#b8b8b8");
        grad.addColorStop(0.55, "#e2e2e2");
        grad.addColorStop(0.92, "#9a9a9a");
        grad.addColorStop(1.0, "#383838");
        ctx.fillStyle = grad;
        ctx.fillRect(x0, 0, w, size);

        // Micro abrasive sweep lines within each Côte de Genève ribbon
        ctx.strokeStyle = "rgba(255,255,255,0.08)";
        ctx.lineWidth = 1;
        for (let y = 0; y < size; y += 5) {
            ctx.beginPath();
            ctx.moveTo(x0 + 2, y);
            ctx.quadraticCurveTo(x0 + w * 0.5, y + 6, x0 + w - 2, y);
            ctx.stroke();
        }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1.4, 1.4);
    return tex;
}

function createSunburstTexture() {
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    const cx = size / 2;
    const cy = size / 2;

    ctx.fillStyle = "#888";
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 360; i++) {
        const a = (i / 360) * TWO_PI;
        const v = Math.round(112 + 52 * Math.sin(a * 4) + (i % 3 === 0 ? 18 : -12));
        ctx.strokeStyle = `rgb(${v},${v},${v})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * size * 0.72, cy + Math.sin(a) * size * 0.72);
        ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
}

/* ==================== STUDIO SOFTBOX ENVIRONMENT ==================== */

function createStudioEnvironment(renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x060608);

    const addPanel = (colorHex, intensity, w, h, pos, lookTarget = [0, 0, 0]) => {
        const mat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(colorHex).multiplyScalar(intensity),
            side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
        mesh.position.set(pos[0], pos[1], pos[2]);
        mesh.lookAt(lookTarget[0], lookTarget[1], lookTarget[2]);
        envScene.add(mesh);
    };

    // Primary warm overhead horology softbox
    addPanel(0xfff6e8, 5.2, 14, 7, [0, 11, 4]);
    // Crisp white linear rim strip for razor-sharp bevel reflections
    addPanel(0xffffff, 7.5, 16, 1.8, [-9, 8, -6]);
    // Signature forge-copper grazing bounce panel
    addPanel(0xff8647, 4.8, 12, 5, [11, 3.5, 5]);
    // Cool titanium counter-fill for warm/cool metallic depth
    addPanel(0x9ec5ff, 2.8, 11, 5, [-11, 4, 7]);
    // Subtle lower warm under-bounce so exploded undersides gleam
    addPanel(0xe07a47, 2.2, 14, 14, [0, -9, 2]);
    // Subtle top circular halo ring
    const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xfff0db).multiplyScalar(3.6),
        side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.5, 5.6, 48), ringMat);
    ring.position.set(0, 12, 0);
    ring.rotation.x = Math.PI / 2;
    envScene.add(ring);

    const envRT = pmrem.fromScene(envScene, 0.035);
    pmrem.dispose();
    return envRT.texture;
}

/* ==================== PARAMETRIC HOROLOGICAL GEOMETRY ==================== */

function createGearGeometry({
    teeth = 36,
    module = 0.044,
    thickness = 0.08,
    spokes = 5,
    hubRatio = 0.28,
    rimRatio = 0.80,
    boreRadius = 0.06,
    bevel = 0.012,
}) {
    const pitchR = (module * teeth) / 2;
    const outerR = pitchR + module * 0.84;
    const rootR = Math.max(0.08, pitchR - module * 1.04);

    const shape = new THREE.Shape();
    const step = TWO_PI / teeth;

    for (let i = 0; i < teeth; i++) {
        const a0 = i * step;
        const a1 = a0 + step * 0.16;
        const a2 = a0 + step * 0.30;
        const a3 = a0 + step * 0.52;
        const a4 = a0 + step * 0.66;

        const pts = [
            [Math.cos(a0) * rootR, Math.sin(a0) * rootR],
            [Math.cos(a1) * rootR, Math.sin(a1) * rootR],
            [Math.cos(a2) * outerR, Math.sin(a2) * outerR],
            [Math.cos(a3) * outerR, Math.sin(a3) * outerR],
            [Math.cos(a4) * rootR, Math.sin(a4) * rootR],
        ];

        if (i === 0) shape.moveTo(pts[0][0], pts[0][1]);
        else shape.lineTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k++) {
            shape.lineTo(pts[k][0], pts[k][1]);
        }
    }
    shape.closePath();

    // Center arbor bore
    if (boreRadius > 0.01) {
        const bore = new THREE.Path();
        bore.absarc(0, 0, boreRadius, 0, TWO_PI, true);
        shape.holes.push(bore);
    }

    // Skeletonized spoke apertures
    const rIn = rootR * hubRatio;
    const rOut = rootR * rimRatio;
    if (spokes > 0 && rOut - rIn > 0.11) {
        const sector = TWO_PI / spokes;
        const halfGap = Math.min(0.18, 0.065 / Math.max(0.18, rIn));
        const outerGap = Math.min(0.12, 0.055 / Math.max(0.25, rOut));
        for (let s = 0; s < spokes; s++) {
            const startIn = s * sector + halfGap;
            const endIn = (s + 1) * sector - halfGap;
            const startOut = s * sector + outerGap;
            const endOut = (s + 1) * sector - outerGap;
            if (endIn <= startIn + 0.08 || endOut <= startOut + 0.08) continue;

            const hole = new THREE.Path();
            const segs = 12;
            hole.moveTo(Math.cos(startIn) * rIn, Math.sin(startIn) * rIn);
            hole.lineTo(Math.cos(startOut) * rOut, Math.sin(startOut) * rOut);
            for (let j = 1; j <= segs; j++) {
                const ang = startOut + ((endOut - startOut) * j) / segs;
                hole.lineTo(Math.cos(ang) * rOut, Math.sin(ang) * rOut);
            }
            hole.lineTo(Math.cos(endIn) * rIn, Math.sin(endIn) * rIn);
            for (let j = segs - 1; j >= 0; j--) {
                const ang = startIn + ((endIn - startIn) * j) / segs;
                hole.lineTo(Math.cos(ang) * rIn, Math.sin(ang) * rIn);
            }
            hole.closePath();
            shape.holes.push(hole);
        }
    }

    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel * 0.8,
        bevelSegments: 2,
        curveSegments: 10,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -thickness / 2, 0);
    return geo;
}

function createEscapeWheelGeometry({ teeth = 15, outerR = 0.54, rootR = 0.36, thickness = 0.065 }) {
    const shape = new THREE.Shape();
    const step = TWO_PI / teeth;

    for (let i = 0; i < teeth; i++) {
        const a = i * step;
        // Asymmetric raked Swiss club-tooth profile
        const p0 = [Math.cos(a) * rootR, Math.sin(a) * rootR];
        const p1 = [Math.cos(a + step * 0.14) * rootR, Math.sin(a + step * 0.14) * rootR];
        const p2 = [Math.cos(a + step * 0.42) * (outerR * 0.94), Math.sin(a + step * 0.42) * (outerR * 0.94)];
        const p3 = [Math.cos(a + step * 0.56) * outerR, Math.sin(a + step * 0.56) * outerR];
        const p4 = [Math.cos(a + step * 0.64) * (outerR * 0.84), Math.sin(a + step * 0.64) * (outerR * 0.84)];
        const p5 = [Math.cos(a + step * 0.52) * rootR, Math.sin(a + step * 0.52) * rootR];

        if (i === 0) shape.moveTo(p0[0], p0[1]);
        else shape.lineTo(p0[0], p0[1]);
        shape.lineTo(p1[0], p1[1]);
        shape.lineTo(p2[0], p2[1]);
        shape.lineTo(p3[0], p3[1]);
        shape.lineTo(p4[0], p4[1]);
        shape.lineTo(p5[0], p5[1]);
    }
    shape.closePath();

    // 3 skeleton apertures
    const rIn = 0.13;
    const rOut = rootR * 0.84;
    for (let s = 0; s < 3; s++) {
        const start = s * (TWO_PI / 3) + 0.24;
        const end = (s + 1) * (TWO_PI / 3) - 0.24;
        const hole = new THREE.Path();
        hole.moveTo(Math.cos(start) * rIn, Math.sin(start) * rIn);
        hole.lineTo(Math.cos(start) * rOut, Math.sin(start) * rOut);
        for (let j = 1; j <= 10; j++) {
            const ang = start + ((end - start) * j) / 10;
            hole.lineTo(Math.cos(ang) * rOut, Math.sin(ang) * rOut);
        }
        hole.lineTo(Math.cos(end) * rIn, Math.sin(end) * rIn);
        for (let j = 9; j >= 0; j--) {
            const ang = start + ((end - start) * j) / 10;
            hole.lineTo(Math.cos(ang) * rIn, Math.sin(ang) * rIn);
        }
        hole.closePath();
        shape.holes.push(hole);
    }

    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.008,
        bevelSegments: 2,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -thickness / 2, 0);
    return geo;
}

function createHairspringGeometry({ turns = 5.2, innerR = 0.11, outerR = 0.44, tubeR = 0.011 }) {
    const points = [];
    const totalSegs = 220;
    for (let i = 0; i <= totalSegs; i++) {
        const u = i / totalSegs;
        const ang = u * turns * TWO_PI;
        const r = innerR + (outerR - innerR) * u;
        points.push(new THREE.Vector3(Math.cos(ang) * r, 0, Math.sin(ang) * r));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    return new THREE.TubeGeometry(curve, 200, tubeR, 8, false);
}

function createMainspringCoilGeometry({ turns = 4.2, innerR = 0.24, outerR = 0.78 }) {
    const points = [];
    const segs = 180;
    for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const ang = u * turns * TWO_PI;
        const r = innerR + (outerR - innerR) * u;
        points.push(new THREE.Vector3(Math.cos(ang) * r, 0, Math.sin(ang) * r));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    return new THREE.TubeGeometry(curve, 160, 0.022, 6, false);
}

function createRubyJewelSetting(matGold, matRuby, scale = 1) {
    const group = new THREE.Group();
    const chaton = new THREE.Mesh(
        new THREE.TorusGeometry(0.105 * scale, 0.026 * scale, 12, 28),
        matGold
    );
    chaton.rotation.x = Math.PI / 2;
    group.add(chaton);

    const jewel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.086 * scale, 0.092 * scale, 0.055 * scale, 24),
        matRuby
    );
    group.add(jewel);

    const pivotHole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026 * scale, 0.026 * scale, 0.068 * scale, 16),
        matGold
    );
    group.add(pivotHole);
    return group;
}

function createBluedScrew(matBlued, matSlot, scale = 1) {
    const g = new THREE.Group();
    const head = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088 * scale, 0.082 * scale, 0.048 * scale, 20),
        matBlued
    );
    g.add(head);

    const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.082 * scale, 0.01 * scale, 8, 20),
        matBlued
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.022 * scale;
    g.add(rim);

    const slot = new THREE.Mesh(
        new THREE.BoxGeometry(0.16 * scale, 0.018 * scale, 0.022 * scale),
        matSlot
    );
    slot.position.y = 0.024 * scale;
    g.add(slot);
    return g;
}

function createSkeletonBridge(outlinePts, holes, thickness, material) {
    const shape = new THREE.Shape();
    shape.moveTo(outlinePts[0][0], outlinePts[0][1]);
    for (let i = 1; i < outlinePts.length; i++) {
        const pt = outlinePts[i];
        if (pt.length === 4) {
            shape.quadraticCurveTo(pt[0], pt[1], pt[2], pt[3]);
        } else {
            shape.lineTo(pt[0], pt[1]);
        }
    }
    shape.closePath();

    for (const h of holes) {
        const p = new THREE.Path();
        p.absarc(h[0], h[1], h[2], 0, TWO_PI, true);
        shape.holes.push(p);
    }

    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: true,
        bevelThickness: 0.022,
        bevelSize: 0.018,
        bevelSegments: 3,
        curveSegments: 24,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -thickness / 2, 0);
    return new THREE.Mesh(geo, material);
}

/* ==================== LAYER DEFINITIONS (6 CALIBRE LAYERS) ==================== */

export const CALIBRE_LAYERS = [
    {
        id: 1,
        code: "L-01",
        short: "Inference",
        part: "Mainspring & Mainplate",
        discipline: "Production Inference",
        summary: "Model routing, latency and cost budgets, streaming gateways, and graceful fallbacks under real traffic.",
        assembledY: -0.44,
        explodedY: -2.22,
        anchor: new THREE.Vector3(1.85, 0.08, 1.35),
    },
    {
        id: 2,
        code: "L-02",
        short: "Sensitive Data",
        part: "Gear Train & Bearings",
        discipline: "Sensitive Data & Grounding",
        summary: "Permission-scoped retrieval, strict data boundaries, and policy guardrails for AI working over private, individualized context.",
        assembledY: -0.14,
        explodedY: -1.16,
        anchor: new THREE.Vector3(-0.78, 0.06, 0.55),
    },
    {
        id: 3,
        code: "L-03",
        short: "AI Engineering",
        part: "Lever Escapement",
        discipline: "AI-Native Engineering",
        summary: "Spec-driven coding workflows, automated verification, and clear design standards that multiply team output.",
        assembledY: 0.08,
        explodedY: -0.26,
        anchor: new THREE.Vector3(0.42, 0.05, 0.72),
    },
    {
        id: 4,
        code: "L-04",
        short: "Evals",
        part: "Balance Wheel & Hairspring",
        discipline: "Eval-Driven Reliability",
        summary: "Golden datasets, automated graders, regression gates, and trace review to keep quality and safety steady across model updates.",
        assembledY: 0.24,
        explodedY: 0.66,
        anchor: new THREE.Vector3(-1.08, 0.08, 0.96),
    },
    {
        id: 5,
        code: "L-05",
        short: "Agent Harnesses",
        part: "Bridges & Screws",
        discipline: "Generalized Agent Harnesses",
        summary: "Reusable agent loops with typed tool contracts, clean context assembly, explicit state, and predictable recovery.",
        assembledY: 0.44,
        explodedY: 1.54,
        anchor: new THREE.Vector3(1.05, 0.08, 0.15),
    },
    {
        id: 6,
        code: "L-06",
        short: "Product Craft",
        part: "Sapphire Crystal & Bezel",
        discipline: "AI Product Craft",
        summary: "Streaming interfaces, verifiable outputs, and human-in-the-loop controls that make probabilistic models clear and easy to trust.",
        assembledY: 0.66,
        explodedY: 2.68,
        anchor: new THREE.Vector3(-1.15, 0.08, 2.05),
    },
];

/* ==================== MAIN CALIBRE CONTROLLER ==================== */

export function initCalibre(canvas, callbacks = {}) {
    if (!canvas) return null;

    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
        });
    } catch {
        return null;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.environment = createStudioEnvironment(renderer);

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
    camera.position.set(0.3, 6.2, 5.4);

    // Studio light rig complementing the PMREM softbox reflections
    const keyLight = new THREE.DirectionalLight(0xfff4e4, 2.4);
    keyLight.position.set(4.5, 9.5, 5.5);
    scene.add(keyLight);

    const copperLight = new THREE.PointLight(0xe07a47, 7.5, 18, 1.5);
    copperLight.position.set(4.2, 2.0, 4.0);
    scene.add(copperLight);

    const rimLight = new THREE.DirectionalLight(0xaac8ff, 1.4);
    rimLight.position.set(-7.0, 5.5, -5.0);
    scene.add(rimLight);

    const underLight = new THREE.PointLight(0xf08c55, 3.2, 16, 1.8);
    underLight.position.set(-1.5, -4.5, 3.5);
    scene.add(underLight);

    // Procedural PBR textures
    const perlageTex = createPerlageTexture();
    const genevaTex = createGenevaStripesTexture();
    const sunburstTex = createSunburstTexture();

    // Haute Horlogerie materials
    const matCase = new THREE.MeshStandardMaterial({
        color: 0x1e2027,
        metalness: 0.92,
        roughness: 0.28,
        envMapIntensity: 1.35,
    });
    const matMainplate = new THREE.MeshStandardMaterial({
        color: 0x191b22,
        metalness: 0.88,
        roughness: 0.36,
        bumpMap: perlageTex,
        bumpScale: 0.018,
        roughnessMap: perlageTex,
        envMapIntensity: 1.2,
    });
    const matBridge = new THREE.MeshStandardMaterial({
        color: 0x454a57,
        metalness: 0.92,
        roughness: 0.24,
        bumpMap: genevaTex,
        bumpScale: 0.016,
        roughnessMap: genevaTex,
        envMapIntensity: 1.45,
    });
    const matBrass = new THREE.MeshStandardMaterial({
        color: 0xd9af6c,
        metalness: 0.96,
        roughness: 0.21,
        bumpMap: sunburstTex,
        bumpScale: 0.008,
        envMapIntensity: 1.45,
    });
    const matCopper = new THREE.MeshStandardMaterial({
        color: 0xe07a47,
        metalness: 0.95,
        roughness: 0.20,
        bumpMap: sunburstTex,
        bumpScale: 0.008,
        envMapIntensity: 1.5,
    });
    const matSteel = new THREE.MeshStandardMaterial({
        color: 0xdce1eb,
        metalness: 0.97,
        roughness: 0.14,
        envMapIntensity: 1.55,
    });
    const matDarkSteel = new THREE.MeshStandardMaterial({
        color: 0x2c303a,
        metalness: 0.92,
        roughness: 0.30,
        envMapIntensity: 1.2,
    });
    const matBlued = new THREE.MeshPhysicalMaterial({
        color: 0x2968c8,
        metalness: 0.94,
        roughness: 0.15,
        clearcoat: 0.85,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.65,
    });
    const matSlot = new THREE.MeshStandardMaterial({
        color: 0x090b10,
        metalness: 0.5,
        roughness: 0.7,
    });
    const matRuby = new THREE.MeshPhysicalMaterial({
        color: 0xd4113b,
        emissive: 0x5c0416,
        emissiveIntensity: 0.65,
        metalness: 0.08,
        roughness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.8,
    });
    const matSapphire = new THREE.MeshPhysicalMaterial({
        color: 0xdce8ff,
        metalness: 0.05,
        roughness: 0.04,
        transparent: true,
        opacity: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        reflectivity: 1.0,
        depthWrite: false,
        envMapIntensity: 2.0,
    });

    // Root container (rotates subtly with drag / showcase angle)
    const root = new THREE.Group();
    scene.add(root);

    // 6 Layer Groups matching CALIBRE_LAYERS
    const layerGroups = CALIBRE_LAYERS.map((def) => {
        const g = new THREE.Group();
        g.position.y = def.assembledY;
        g.userData = { def };
        root.add(g);
        return g;
    });

    const [L1, L2, L3, L4, L5, L6] = layerGroups;

    /* ---- Exact Horological Axis Coordinates (module = 0.044) ---- */
    const M = 0.044;
    const AX = {
        center: { x: 0.0, z: 0.0 },
        barrel: { x: -0.98, z: -0.82 },
        third: { x: 0.973, z: -0.681 },
        fourth: { x: 1.007, z: 0.286 },
        escape: { x: 0.21, z: 0.665 },
        pallet: { x: -0.34, z: 0.88 },
        balance: { x: -1.04, z: 0.94 },
    };

    /* ================= LAYER 1: MAINPLATE & MAINSPRING BARREL ================= */
    {
        // Sculpted caseback ring + machined fluted winding crown at 3 o'clock
        const caseRing = new THREE.Mesh(
            new THREE.TorusGeometry(2.62, 0.14, 18, 84),
            matCase
        );
        caseRing.rotation.x = Math.PI / 2;
        caseRing.position.y = -0.06;
        L1.add(caseRing);

        const crownGroup = new THREE.Group();
        crownGroup.position.set(2.86, 0.12, 0);
        const crownStem = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.08, 0.34, 16),
            matSteel
        );
        crownStem.rotation.z = Math.PI / 2;
        crownStem.position.x = -0.14;
        const crownCollar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.19, 0.19, 0.08, 24),
            matCopper
        );
        crownCollar.rotation.z = Math.PI / 2;
        crownCollar.position.x = -0.03;
        const crownBody = new THREE.Mesh(
            new THREE.CylinderGeometry(0.24, 0.23, 0.22, 24),
            matCase
        );
        crownBody.rotation.z = Math.PI / 2;
        crownBody.position.x = 0.09;
        // Fluted grip ribs on crown
        for (let f = 0; f < 16; f++) {
            const fa = (f / 16) * TWO_PI;
            const rib = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.025), matSteel);
            rib.position.set(0.09, Math.cos(fa) * 0.238, Math.sin(fa) * 0.238);
            rib.rotation.x = fa;
            crownGroup.add(rib);
        }
        crownGroup.add(crownStem, crownCollar, crownBody);
        L1.add(crownGroup);

        // Mainplate with exhibition cutout beneath the balance wheel
        const plateShape = new THREE.Shape();
        plateShape.absarc(0, 0, 2.52, 0, TWO_PI, false);
        const balCut = new THREE.Path();
        balCut.absarc(AX.balance.x, -AX.balance.z, 0.72, 0, TWO_PI, true);
        plateShape.holes.push(balCut);
        const escCut = new THREE.Path();
        escCut.absarc(AX.escape.x, -AX.escape.z, 0.36, 0, TWO_PI, true);
        plateShape.holes.push(escCut);

        const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
            depth: 0.14,
            bevelEnabled: true,
            bevelThickness: 0.02,
            bevelSize: 0.02,
            bevelSegments: 2,
            curveSegments: 56,
        });
        plateGeo.rotateX(-Math.PI / 2);
        plateGeo.translate(0, -0.14, 0);
        L1.add(new THREE.Mesh(plateGeo, matMainplate));

        // 4 machined brass pillar posts around the perimeter
        const pillarAngles = [0.45, 2.15, 3.65, 5.25];
        for (const pa of pillarAngles) {
            const p = new THREE.Mesh(
                new THREE.CylinderGeometry(0.065, 0.075, 0.42, 16),
                matBrass
            );
            p.position.set(Math.cos(pa) * 2.26, 0.18, Math.sin(pa) * 2.26);
            L1.add(p);
        }

        // Mainspring Barrel assembly (skeletonized drum + coiled mainspring + toothed barrel rim)
        const barrelGroup = new THREE.Group();
        barrelGroup.position.set(AX.barrel.x, 0.16, AX.barrel.z);
        L1.add(barrelGroup);

        const barrelGear = new THREE.Mesh(
            createGearGeometry({
                teeth: 48,
                module: M,
                thickness: 0.16,
                spokes: 6,
                hubRatio: 0.24,
                rimRatio: 0.82,
                boreRadius: 0.14,
            }),
            matDarkSteel
        );
        barrelGroup.add(barrelGear);

        // Visible coiled blued/dark steel mainspring inside skeleton barrel
        const mainCoil = new THREE.Mesh(
            createMainspringCoilGeometry({ turns: 4.5, innerR: 0.22, outerR: 0.78 }),
            matSteel
        );
        mainCoil.position.y = 0.02;
        barrelGroup.add(mainCoil);

        // Ratchet cap & steel arbor
        const barrelArbor = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.14, 0.34, 24),
            matSteel
        );
        barrelGroup.add(barrelArbor);

        const ratchet = new THREE.Mesh(
            createGearGeometry({
                teeth: 26,
                module: 0.028,
                thickness: 0.05,
                spokes: 0,
                boreRadius: 0.08,
                bevel: 0.008,
            }),
            matCopper
        );
        ratchet.position.y = 0.12;
        barrelGroup.add(ratchet);

        L1.userData.barrelGroup = barrelGroup;
    }

    /* ================= LAYER 2: GEAR TRAIN & RUBY JEWEL BEARINGS ================= */
    const wheels = {};
    {
        // Center Wheel (44t brass, 5 spokes)
        const centerGroup = new THREE.Group();
        centerGroup.position.set(AX.center.x, 0.02, AX.center.z);
        const centerWheel = new THREE.Mesh(
            createGearGeometry({ teeth: 44, module: M, thickness: 0.075, spokes: 5, hubRatio: 0.26, rimRatio: 0.82 }),
            matBrass
        );
        const centerPinion = new THREE.Mesh(
            createGearGeometry({ teeth: 10, module: M, thickness: 0.18, spokes: 0, boreRadius: 0.055, bevel: 0.007 }),
            matSteel
        );
        centerPinion.position.y = -0.05;
        const centerArbor = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.82, 18), matSteel);
        centerArbor.position.y = 0.26;
        centerGroup.add(centerWheel, centerPinion, centerArbor);
        L2.add(centerGroup);
        wheels.center = centerGroup;

        // Third Wheel (34t burnished copper, 5 spokes)
        const thirdGroup = new THREE.Group();
        thirdGroup.position.set(AX.third.x, 0.09, AX.third.z);
        const thirdWheel = new THREE.Mesh(
            createGearGeometry({ teeth: 34, module: M, thickness: 0.068, spokes: 5, hubRatio: 0.28, rimRatio: 0.80 }),
            matCopper
        );
        const thirdPinion = new THREE.Mesh(
            createGearGeometry({ teeth: 10, module: M, thickness: 0.16, spokes: 0, boreRadius: 0.045, bevel: 0.007 }),
            matSteel
        );
        thirdPinion.position.y = -0.07;
        const thirdArbor = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.42, 16), matSteel);
        thirdGroup.add(thirdWheel, thirdPinion, thirdArbor);
        L2.add(thirdGroup);
        wheels.third = thirdGroup;

        // Fourth / Seconds Wheel (32t satin rhodium steel, 4 spokes + copper seconds hand)
        const fourthGroup = new THREE.Group();
        fourthGroup.position.set(AX.fourth.x, 0.16, AX.fourth.z);
        const fourthWheel = new THREE.Mesh(
            createGearGeometry({ teeth: 32, module: M, thickness: 0.065, spokes: 4, hubRatio: 0.28, rimRatio: 0.79 }),
            matSteel
        );
        const fourthPinion = new THREE.Mesh(
            createGearGeometry({ teeth: 10, module: M, thickness: 0.15, spokes: 0, boreRadius: 0.04, bevel: 0.006 }),
            matBrass
        );
        fourthPinion.position.y = -0.07;
        const fourthArbor = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.44, 16), matSteel);
        fourthGroup.add(fourthWheel, fourthPinion, fourthArbor);
        L2.add(fourthGroup);
        wheels.fourth = fourthGroup;

        // Seated ruby jewel bearings at every pivot axis
        const rubyPositions = [
            [AX.center.x, 0.16, AX.center.z, 1.15],
            [AX.third.x, 0.20, AX.third.z, 0.95],
            [AX.fourth.x, 0.26, AX.fourth.z, 0.95],
            [AX.escape.x, 0.12, AX.escape.z, 0.82],
        ];
        for (const [rx, ry, rz, rs] of rubyPositions) {
            const setting = createRubyJewelSetting(matBrass, matRuby, rs);
            setting.position.set(rx, ry, rz);
            L2.add(setting);
        }
    }

    /* ================= LAYER 3: SWISS LEVER ESCAPEMENT ================= */
    let escapeGroup;
    let palletGroup;
    {
        // 15-tooth Club-Tooth Escape Wheel in gleaming burnished copper
        escapeGroup = new THREE.Group();
        escapeGroup.position.set(AX.escape.x, 0.04, AX.escape.z);
        const escapeWheel = new THREE.Mesh(
            createEscapeWheelGeometry({ teeth: 15, outerR: 0.54, rootR: 0.34, thickness: 0.058 }),
            matCopper
        );
        const escapePinion = new THREE.Mesh(
            createGearGeometry({ teeth: 8, module: 0.042, thickness: 0.14, spokes: 0, boreRadius: 0.035, bevel: 0.006 }),
            matSteel
        );
        escapePinion.position.y = 0.07;
        const escapeArbor = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.38, 16), matSteel);
        escapeGroup.add(escapeWheel, escapePinion, escapeArbor);
        L3.add(escapeGroup);

        // Swiss Lever Pallet Fork (rocking anchor with twin crimson ruby pallet stones)
        palletGroup = new THREE.Group();
        palletGroup.position.set(AX.pallet.x, 0.04, AX.pallet.z);

        const forkStem = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.045, 0.06), matSteel);
        forkStem.position.set(-0.26, 0, 0.04);
        forkStem.rotation.y = -0.15;
        palletGroup.add(forkStem);

        const armA = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.052), matSteel);
        armA.position.set(0.14, 0, -0.14);
        armA.rotation.y = 0.65;
        palletGroup.add(armA);

        const armB = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.052), matSteel);
        armB.position.set(0.18, 0, 0.14);
        armB.rotation.y = -0.58;
        palletGroup.add(armB);

        // Twin ruby pallet stones engaging the escape wheel
        const stoneA = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 0.036), matRuby);
        stoneA.position.set(0.26, 0, -0.23);
        stoneA.rotation.y = 0.4;
        const stoneB = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 0.036), matRuby);
        stoneB.position.set(0.30, 0, 0.21);
        stoneB.rotation.y = -0.35;
        palletGroup.add(stoneA, stoneB);

        const palletJewel = createRubyJewelSetting(matBrass, matRuby, 0.72);
        palletJewel.position.y = 0.035;
        palletGroup.add(palletJewel);

        L3.add(palletGroup);
    }

    /* ================= LAYER 4: FREE-SPRUNG BALANCE WHEEL & BLUED HAIRSPRING ================= */
    let balanceWheelGroup;
    let hairspringMesh;
    {
        const balanceBase = new THREE.Group();
        balanceBase.position.set(AX.balance.x, 0.02, AX.balance.z);
        L4.add(balanceBase);

        balanceWheelGroup = new THREE.Group();
        balanceBase.add(balanceWheelGroup);

        const balR = 0.90;
        // Heavy machined rim with chamfered inner/outer edge
        const balRim = new THREE.Mesh(
            new THREE.TorusGeometry(balR, 0.062, 16, 64),
            matBrass
        );
        balRim.rotation.x = Math.PI / 2;
        balanceWheelGroup.add(balRim);

        const innerLip = new THREE.Mesh(
            new THREE.TorusGeometry(balR - 0.065, 0.018, 10, 56),
            matSteel
        );
        innerLip.rotation.x = Math.PI / 2;
        balanceWheelGroup.add(innerLip);

        // 3 sculpted spokes
        for (let s = 0; s < 3; s++) {
            const a = (s / 3) * TWO_PI;
            const spoke = new THREE.Mesh(new THREE.BoxGeometry(balR - 0.14, 0.038, 0.065), matSteel);
            spoke.position.set(Math.cos(a) * (balR * 0.48), 0, Math.sin(a) * (balR * 0.48));
            spoke.rotation.y = -a;
            balanceWheelGroup.add(spoke);
        }

        // 12 peripheral gold poising / timing weights around the balance rim
        for (let w = 0; w < 12; w++) {
            const a = (w / 12) * TWO_PI + 0.15;
            const weight = new THREE.Mesh(
                new THREE.CylinderGeometry(0.036, 0.032, 0.11, 12),
                w % 3 === 0 ? matCopper : matBrass
            );
            weight.rotation.z = Math.PI / 2;
            weight.rotation.y = -a;
            weight.position.set(Math.cos(a) * (balR + 0.065), 0, Math.sin(a) * (balR + 0.065));
            balanceWheelGroup.add(weight);
        }

        // Balance staff & central Incabloc ruby shock jewel
        const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.44, 18), matSteel);
        balanceWheelGroup.add(staff);

        const incabloc = createRubyJewelSetting(matBrass, matRuby, 1.05);
        incabloc.position.y = 0.17;
        balanceWheelGroup.add(incabloc);

        // Coiled 5.2-turn heat-blued steel hairspring (breathes radially!)
        hairspringMesh = new THREE.Mesh(
            createHairspringGeometry({ turns: 5.2, innerR: 0.11, outerR: 0.48, tubeR: 0.0115 }),
            matBlued
        );
        hairspringMesh.position.y = 0.11;
        balanceBase.add(hairspringMesh);
    }

    /* ================= LAYER 5: SKELETONIZED TITANIUM BRIDGES & BLUED SCREWS ================= */
    const floatingScrews = [];
    {
        // 1. Sculpted Train-Wheel Bridge (Côtes de Genève titanium, spanning center → third → fourth)
        const trainBridge = createSkeletonBridge(
            [
                [-0.36, -0.32],
                [0.45, -1.18, 1.38, -0.96],
                [1.92, -0.78, 1.72, 0.42],
                [1.56, 0.92, 0.68, 0.72],
                [0.14, 0.56, -0.34, 0.34],
                [-0.56, 0.12, -0.36, -0.32],
            ],
            [
                [AX.center.x, -AX.center.z, 0.16],
                [AX.third.x, -AX.third.z, 0.14],
                [AX.fourth.x, -AX.fourth.z, 0.14],
                [0.52, 0.24, 0.26],
            ],
            0.10,
            matBridge
        );
        trainBridge.position.y = 0.02;
        L5.add(trainBridge);

        // 2. Arched Balance Cock (spanning from perimeter over the balance wheel Incabloc jewel)
        const balCock = createSkeletonBridge(
            [
                [-2.24, -0.68],
                [-1.78, -0.38, -1.14, -0.72],
                [-0.78, -0.90, -0.82, -1.18],
                [-1.12, -1.36, -1.48, -1.14],
                [-1.92, -1.04, -2.32, -1.12],
                [-2.42, -0.92, -2.24, -0.68],
            ],
            [[AX.balance.x, -AX.balance.z, 0.14]],
            0.095,
            matBridge
        );
        balCock.position.y = 0.06;
        L5.add(balCock);

        // 3. Barrel Bridge (upper-left wing framing the skeletonized barrel)
        const barrelBridge = createSkeletonBridge(
            [
                [-2.18, 0.56],
                [-1.65, 1.48, -0.62, 1.56],
                [-0.22, 1.38, -0.52, 0.74],
                [-0.86, 0.36, -1.48, 0.38],
                [-2.04, 0.32, -2.18, 0.56],
            ],
            [[AX.barrel.x, -AX.barrel.z, 0.24]],
            0.095,
            matBridge
        );
        barrelBridge.position.y = 0.02;
        L5.add(barrelBridge);

        // Bridge jewel chatons
        const bridgeJewels = [
            [AX.center.x, 0.08, AX.center.z, 1.15],
            [AX.third.x, 0.08, AX.third.z, 0.95],
            [AX.fourth.x, 0.08, AX.fourth.z, 0.95],
            [AX.balance.x, 0.12, AX.balance.z, 1.08],
        ];
        for (const [jx, jy, jz, js] of bridgeJewels) {
            const jw = createRubyJewelSetting(matBrass, matRuby, js);
            jw.position.set(jx, jy, jz);
            L5.add(jw);
        }

        // Heat-blued slotted screws (lift slightly above bridges during explosion!)
        const screwCoords = [
            [1.46, 0.08, -0.52],
            [1.42, 0.08, 0.44],
            [-0.20, 0.08, 0.12],
            [-2.10, 0.11, 0.88],
            [-1.78, 0.08, -0.92],
            [-0.56, 0.08, -1.24],
        ];
        for (const [sx, sy, sz] of screwCoords) {
            const sc = createBluedScrew(matBlued, matSlot, 1.05);
            sc.position.set(sx, sy, sz);
            sc.rotation.y = sx * 2.1 + sz;
            L5.add(sc);
            floatingScrews.push({ mesh: sc, baseY: sy, liftY: sy + 0.42 });
        }
    }

    /* ================= LAYER 6: SAPPHIRE EXHIBITION CRYSTAL, BEZEL & HANDS ================= */
    let hourHand;
    let minuteHand;
    let secondHand;
    {
        // Machined chamfered dark-titanium bezel ring
        const bezel = new THREE.Mesh(
            new THREE.TorusGeometry(2.58, 0.105, 20, 96),
            matCase
        );
        bezel.rotation.x = Math.PI / 2;
        L6.add(bezel);

        // Thin rose-copper inner rehaut ring
        const rehaut = new THREE.Mesh(
            new THREE.TorusGeometry(2.43, 0.022, 12, 84),
            matCopper
        );
        rehaut.rotation.x = Math.PI / 2;
        rehaut.position.y = 0.03;
        L6.add(rehaut);

        // 60 calibrated chapter-ring indices (12 cardinal copper batons + 48 fine steel ticks)
        for (let i = 0; i < 60; i++) {
            const a = (i / 60) * TWO_PI;
            const isMajor = i % 5 === 0;
            const isQuarter = i % 15 === 0;
            const len = isQuarter ? 0.24 : isMajor ? 0.17 : 0.085;
            const wid = isQuarter ? 0.042 : isMajor ? 0.028 : 0.013;
            const tick = new THREE.Mesh(
                new THREE.BoxGeometry(len, 0.022, wid),
                isMajor ? matCopper : matSteel
            );
            const rPos = 2.38 - len * 0.5;
            tick.position.set(Math.cos(a) * rPos, 0.04, Math.sin(a) * rPos);
            tick.rotation.y = -a;
            L6.add(tick);
        }

        // Skeletonized Baton Hands (mounted coaxially at center)
        const handPivot = new THREE.Group();
        handPivot.position.y = 0.05;
        L6.add(handPivot);

        hourHand = new THREE.Group();
        const hBlade = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.024, 0.09), matSteel);
        hBlade.position.x = 0.46;
        const hInlay = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.028, 0.032), matCopper);
        hInlay.position.x = 0.56;
        hourHand.add(hBlade, hInlay);
        hourHand.position.y = 0.02;
        handPivot.add(hourHand);

        minuteHand = new THREE.Group();
        const mBlade = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.022, 0.068), matSteel);
        mBlade.position.x = 0.72;
        const mInlay = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.026, 0.024), matCopper);
        mInlay.position.x = 0.86;
        minuteHand.add(mBlade, mInlay);
        minuteHand.position.y = 0.06;
        handPivot.add(minuteHand);

        secondHand = new THREE.Group();
        const sBlade = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.014, 0.022), matCopper);
        sBlade.position.x = 0.78;
        const sCounter = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.014, 8, 20), matCopper);
        sCounter.rotation.x = Math.PI / 2;
        sCounter.position.x = -0.34;
        secondHand.add(sBlade, sCounter);
        secondHand.position.y = 0.10;
        handPivot.add(secondHand);

        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 20), matBrass);
        cap.position.y = 0.06;
        handPivot.add(cap);

        // Subtle exhibition sapphire crystal glass
        const crystal = new THREE.Mesh(
            new THREE.CylinderGeometry(2.48, 2.48, 0.035, 64),
            matSapphire
        );
        crystal.position.y = 0.18;
        L6.add(crystal);

        // Delicate specular sapphire edge ring
        const crystalEdge = new THREE.Mesh(
            new THREE.TorusGeometry(2.47, 0.012, 10, 84),
            matSteel
        );
        crystalEdge.rotation.x = Math.PI / 2;
        crystalEdge.position.y = 0.19;
        L6.add(crystalEdge);
    }

    /* ==================== INTERACTION & ANIMATION STATE ==================== */

    const prefersReducedMotion =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const state = {
        targetExplode: 0,
        explode: 0,
        activeLayer: 0, // 0 = overview, 1..6 = focused layer
        playing: !prefersReducedMotion,
        speed: 1.0, // 1.0 = real-time 5 bps, 0.2 = slow-mo inspection
        // User orbit offset (drag-to-rotate)
        orbitAzimuth: 0,
        orbitElevation: 0,
        targetOrbitAzimuth: 0,
        targetOrbitElevation: 0,
        // Camera preset override ('auto' | 'dial' | 'iso' | 'side')
        preset: "auto",
        // Watch movement clock
        simTime: 0,
        dragging: false,
        lastX: 0,
        lastY: 0,
    };

    // Set initial handsome watchmaker display hands (~10:10) + real-time progression
    const BASE_HOUR = (10 + 10 / 60) * (TWO_PI / 12);
    const BASE_MIN = 10 * (TWO_PI / 60);

    // Drag-to-orbit on the canvas (touch-friendly so vertical page scroll stays native)
    const onPointerDown = (e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        state.dragging = true;
        state.lastX = e.clientX;
        state.lastY = e.clientY;
        if (e.pointerType !== "touch") {
            canvas.setPointerCapture?.(e.pointerId);
        }
        canvas.style.cursor = "grabbing";
    };

    const onPointerMove = (e) => {
        if (!state.dragging) return;
        const dx = e.clientX - state.lastX;
        const dy = e.clientY - state.lastY;
        state.lastX = e.clientX;
        state.lastY = e.clientY;
        if (e.pointerType === "touch") {
            // Let vertical swipes scroll the page naturally; use horizontal swipes to orbit
            if (Math.abs(dy) > Math.abs(dx) * 1.25) return;
            state.targetOrbitAzimuth += dx * 0.009;
            return;
        }
        state.targetOrbitAzimuth += dx * 0.0075;
        state.targetOrbitElevation = Math.max(
            -0.55,
            Math.min(0.65, state.targetOrbitElevation + dy * 0.006)
        );
    };

    const onPointerUp = (e) => {
        if (!state.dragging) return;
        state.dragging = false;
        if (e.pointerId !== undefined) {
            try {
                canvas.releasePointerCapture?.(e.pointerId);
            } catch {
                // ignore if pointer wasn't captured
            }
        }
        canvas.style.cursor = "grab";
    };

    canvas.style.cursor = "grab";
    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    // Resize handling (ResizeObserver keeps mobile & orientation changes pixel-exact)
    let width = 800;
    let height = 600;
    const resize = () => {
        const host = canvas.parentElement || canvas;
        const rect = host.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        width = rect.width;
        height = rect.height;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener("resize", resize);
    if (typeof ResizeObserver !== "undefined" && canvas.parentElement) {
        const ro = new ResizeObserver(resize);
        ro.observe(canvas.parentElement);
    }

    // Smooth step helper for realistic escapement tooth impulse
    const smoothstep = (e0, e1, x) => {
        const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
        return t * t * (3 - 2 * t);
    };

    const tempVec = new THREE.Vector3();
    const lookTarget = new THREE.Vector3(0, 0, 0);
    const currentLook = new THREE.Vector3(0, 0, 0);

    // Subtle visual highlight when isolating a specific layer
    const applyLayerFocus = () => {
        const focus = state.activeLayer;
        for (let i = 0; i < layerGroups.length; i++) {
            const g = layerGroups[i];
            const isSelected = focus === i + 1;
            const scaleTarget = focus === 0 ? 1.0 : isSelected ? 1.035 : 0.985;
            g.scale.x += (scaleTarget - g.scale.x) * 0.1;
            g.scale.y += (scaleTarget - g.scale.y) * 0.1;
            g.scale.z += (scaleTarget - g.scale.z) * 0.1;
        }
    };

    // Main render loop
    let lastNow = performance.now();
    let rafId = null;

    const renderFrame = (now) => {
        const dt = Math.min((now - lastNow) / 1000, 0.05);
        lastNow = now;

        if (state.playing) {
            state.simTime += dt * state.speed;
        }

        // Critically smooth explosion & orbit interpolation
        state.explode += (state.targetExplode - state.explode) * Math.min(1, dt * 8.5 + 0.02);
        state.orbitAzimuth += (state.targetOrbitAzimuth - state.orbitAzimuth) * 0.1;
        state.orbitElevation += (state.targetOrbitElevation - state.orbitElevation) * 0.1;

        const ex = state.explode;

        /* ---- 1. Horological Escapement & Meshed Gear Kinematics ---- */
        const freq = 2.5; // 5 beats per second (18,000 vph classic haute horlogerie beat!)
        const phase = state.simTime * freq * TWO_PI;

        // Balance wheel harmonic oscillation (±135°)
        balanceWheelGroup.rotation.y = Math.sin(phase) * 2.35;

        // Blued hairspring breathes radially in sync with balance wheel torque
        const breath = 1 + Math.sin(phase) * 0.075;
        hairspringMesh.scale.set(breath, 1, breath);

        // Stepped mechanical escapement ticks (2 half-beats per cycle)
        const beatFloat = state.simTime * freq * 2;
        const beatIndex = Math.floor(beatFloat);
        const beatFrac = beatFloat - beatIndex;
        // Crisp impulse over first 28% of beat, then locked dwell
        const steppedBeats = beatIndex + smoothstep(0.0, 0.28, beatFrac);

        // Escape wheel (15 teeth => 30 half-beats per revolution)
        const escapeAngle = -(steppedBeats * (TWO_PI / 30));
        escapeGroup.rotation.y = escapeAngle;

        // Pallet fork snaps cleanly between -11° and +11° on each beat
        const forkDir = beatIndex % 2 === 0 ? 1 : -1;
        const forkPrev = -forkDir;
        const forkBlend = smoothstep(0.0, 0.22, beatFrac);
        palletGroup.rotation.y = (forkPrev + (forkDir - forkPrev) * forkBlend) * 0.20;

        // Physically meshed gear train ratios
        // Fourth wheel (seconds) driven by escape pinion (32:8 => 1/4 speed, opposite dir)
        const fourthAngle = -escapeAngle * 0.25;
        wheels.fourth.rotation.y = fourthAngle;

        // Third wheel driven by fourth pinion (34:10 => opposite dir)
        const thirdAngle = -fourthAngle * (10 / 34);
        wheels.third.rotation.y = thirdAngle;

        // Center wheel driven by third pinion (44:10 => opposite dir)
        const centerAngle = -thirdAngle * (10 / 44);
        wheels.center.rotation.y = centerAngle;

        // Mainspring barrel driving center pinion (48:10 => slow high-torque rotation)
        if (L1.userData.barrelGroup) {
            L1.userData.barrelGroup.rotation.y = -centerAngle * (10 / 48) + 0.4;
        }

        // Hands on dial (classic 10:10 beauty angle + live ticking seconds hand)
        secondHand.rotation.y = -steppedBeats * (TWO_PI / 300) - 0.85;
        minuteHand.rotation.y = -BASE_MIN + centerAngle * 0.25;
        hourHand.rotation.y = -BASE_HOUR + centerAngle * 0.02;

        /* ---- 2. Vertical Layer Explosion Choreography ---- */
        for (let i = 0; i < layerGroups.length; i++) {
            const def = CALIBRE_LAYERS[i];
            const y = def.assembledY + (def.explodedY - def.assembledY) * ex;
            layerGroups[i].position.y = y;
        }

        // Lift blued screws out of their bridge bores as the movement explodes!
        const screwLift = smoothstep(0.25, 0.95, ex);
        for (const s of floatingScrews) {
            s.mesh.position.y = s.baseY + (s.liftY - s.baseY) * screwLift;
        }

        applyLayerFocus();

        /* ---- 3. Cinematic Camera Choreography ---- */
        const aspect = width / Math.max(1, height);
        const isCompact = width < 520;
        const isNarrow = aspect < 0.98;
        const aspectComp = isNarrow ? 0.98 / Math.max(0.66, aspect) : 1.0;
        const compactZoom = isCompact ? (1.19 + ex * 0.09) : 1.0;

        let baseRadius = (10.7 + ex * 4.85) * aspectComp * compactZoom;
        let basePolar = 0.64 + ex * 0.54; // dramatic 3/4 cinema elevation that reveals every separated layer clearly
        let baseAzimuth = 0.20 + ex * 0.44 + (state.playing ? Math.sin(state.simTime * 0.18) * 0.07 : 0);

        if (state.preset === "dial") {
            basePolar = 0.18;
            baseRadius = (10.2 + ex * 3.4) * aspectComp * compactZoom;
        } else if (state.preset === "side") {
            basePolar = 1.38;
            baseRadius = (11.2 + ex * 4.0) * aspectComp * compactZoom;
        }

        const az = baseAzimuth + state.orbitAzimuth;
        const pol = Math.max(0.16, Math.min(1.48, basePolar + state.orbitElevation));

        const dockBiasY = isCompact ? (-0.64 - ex * 0.24) : isNarrow ? -0.52 : -0.30;
        if (state.activeLayer > 0) {
            const focusedGroup = layerGroups[state.activeLayer - 1];
            lookTarget.set(0, focusedGroup.position.y * (isCompact ? 0.26 : 0.36) + dockBiasY, 0);
            baseRadius *= 0.97;
        } else {
            lookTarget.set(0, dockBiasY, 0);
        }

        currentLook.lerp(lookTarget, 0.1);

        camera.position.set(
            currentLook.x + Math.sin(pol) * Math.sin(az) * baseRadius,
            currentLook.y + Math.cos(pol) * baseRadius,
            currentLook.z + Math.sin(pol) * Math.cos(az) * baseRadius
        );
        camera.lookAt(currentLook);

        // Keep warm copper key light moving gracefully with exploded vertical span
        copperLight.position.y = 1.6 + ex * 1.4;

        renderer.render(scene, camera);

        /* ---- 4. Project 3D Layer Anchors → 2D Screen Coordinates for CAD Callouts ---- */
        if (callbacks.onFrame) {
            const projected = [];
            for (let i = 0; i < layerGroups.length; i++) {
                const def = CALIBRE_LAYERS[i];
                tempVec.copy(def.anchor);
                layerGroups[i].localToWorld(tempVec);
                tempVec.project(camera);
                projected.push({
                    id: def.id,
                    x: (tempVec.x * 0.5 + 0.5) * width,
                    y: (-tempVec.y * 0.5 + 0.5) * height,
                    visible: tempVec.z < 1,
                });
            }
            callbacks.onFrame({
                explode: ex,
                beatHz: state.playing ? (freq * 2 * state.speed) : 0,
                balanceDeg: (balanceWheelGroup.rotation.y * 180) / Math.PI,
                projected,
                width,
                height,
            });
        }

        rafId = requestAnimationFrame(renderFrame);
    };

    // Pause RAF cleanly when browser tab is hidden
    document.addEventListener("visibilitychange", () => {
        if (document.hidden && rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
        } else if (!document.hidden && !rafId) {
            lastNow = performance.now();
            rafId = requestAnimationFrame(renderFrame);
        }
    });

    // Kick off first render immediately
    renderFrame(performance.now());

    return {
        setExplode(value, instant = false) {
            const clamped = Math.max(0, Math.min(1, value));
            state.targetExplode = clamped;
            if (instant) state.explode = clamped;
        },
        setActiveLayer(layerId) {
            state.activeLayer = layerId;
        },
        setPlaying(isPlaying) {
            state.playing = Boolean(isPlaying);
        },
        setSpeed(mult) {
            state.speed = mult;
        },
        setPreset(preset) {
            state.preset = preset;
            state.targetOrbitAzimuth = 0;
            state.targetOrbitElevation = 0;
        },
        resetOrbit() {
            state.targetOrbitAzimuth = 0;
            state.targetOrbitElevation = 0;
        },
        getState() {
            return { ...state };
        },
    };
}
