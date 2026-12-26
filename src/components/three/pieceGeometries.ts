import * as THREE from 'three';
import type { PieceCode } from '../../types/lesson';

type PieceType = 'P' | 'R' | 'N' | 'B' | 'Q' | 'K';

export interface PieceResources {
  whiteMat: THREE.MeshPhysicalMaterial;
  blackMat: THREE.MeshPhysicalMaterial;
  ghostWhiteMat: THREE.MeshPhysicalMaterial;
  ghostBlackMat: THREE.MeshPhysicalMaterial;
  createPieceMesh: (piece: PieceCode, ghost?: boolean) => THREE.Group;
  dispose: () => void;
}

function makeLathe(points: Array<[number, number]>, segments = 32): THREE.LatheGeometry {
  const vecs = points.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y));
  const geom = new THREE.LatheGeometry(vecs, segments);
  geom.computeVertexNormals();
  return geom;
}

function buildKnightHeadGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  // Sculpted side profile facing +X, later rotated so White faces -Z and Black faces +Z
  s.moveTo(-0.22, 0.0);
  // Chest / front neck curve
  s.bezierCurveTo(-0.18, 0.14, -0.04, 0.22, 0.06, 0.30);
  // Under-jaw & throat
  s.bezierCurveTo(0.12, 0.34, 0.16, 0.31, 0.26, 0.28);
  // Snout / muzzle
  s.quadraticCurveTo(0.32, 0.30, 0.30, 0.38);
  // Nose bridge upward
  s.bezierCurveTo(0.24, 0.48, 0.14, 0.56, 0.06, 0.63);
  // Forehead & pointed ear
  s.quadraticCurveTo(0.02, 0.72, -0.04, 0.74);
  s.quadraticCurveTo(-0.08, 0.69, -0.08, 0.63);
  // Flowing mane crest along the back of the neck
  s.bezierCurveTo(-0.18, 0.58, -0.26, 0.45, -0.27, 0.26);
  s.bezierCurveTo(-0.27, 0.14, -0.25, 0.06, -0.22, 0.0);
  s.closePath();

  const extrude = new THREE.ExtrudeGeometry(s, {
    depth: 0.17,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 4,
    curveSegments: 16,
  });
  // Center extrusion on Z, then orient horse head to face -Z (White forward)
  extrude.translate(0, 0, -0.085);
  extrude.rotateY(Math.PI / 2);
  extrude.computeVertexNormals();
  return extrude;
}

export function createPieceResources(): PieceResources {
  const disposableGeometries: THREE.BufferGeometry[] = [];
  const register = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeometries.push(g);
    return g;
  };

  // Classic Opening Atlas Staunton palette: glossy alabaster ivory vs satin espresso walnut-bronze
  const whiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4eee2,
    roughness: 0.22,
    metalness: 0.02,
    clearcoat: 0.36,
    clearcoatRoughness: 0.2,
  });

  const blackMat = new THREE.MeshPhysicalMaterial({
    color: 0x6f5746,
    roughness: 0.26,
    metalness: 0.06,
    clearcoat: 0.28,
    clearcoatRoughness: 0.24,
  });

  const ghostWhiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xffe4b5,
    roughness: 0.25,
    metalness: 0.0,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });

  const ghostBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.0,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  // Shared geometries for each piece type
  const pawnBodyGeo = register(
    makeLathe([
      [0.32, 0.0],
      [0.33, 0.05],
      [0.27, 0.11],
      [0.24, 0.15],
      [0.16, 0.21],
      [0.11, 0.41],
      [0.17, 0.44],
      [0.16, 0.48],
      [0.1, 0.51],
      [0.09, 0.54],
    ])
  );
  const pawnHeadGeo = register(new THREE.SphereGeometry(0.16, 28, 22));

  const rookBodyGeo = register(
    makeLathe([
      [0.35, 0.0],
      [0.36, 0.06],
      [0.30, 0.12],
      [0.27, 0.17],
      [0.21, 0.24],
      [0.17, 0.58],
      [0.24, 0.65],
      [0.25, 0.72],
      [0.25, 0.76],
      [0.18, 0.76],
      [0.18, 0.70],
    ])
  );
  const merlonGeo = register(new THREE.BoxGeometry(0.12, 0.13, 0.09));

  const knightBaseGeo = register(
    makeLathe([
      [0.35, 0.0],
      [0.36, 0.06],
      [0.30, 0.12],
      [0.27, 0.17],
      [0.23, 0.24],
      [0.25, 0.27],
      [0.21, 0.30],
    ])
  );
  const knightHeadGeo = register(buildKnightHeadGeometry());

  const bishopBodyGeo = register(
    makeLathe([
      [0.34, 0.0],
      [0.35, 0.06],
      [0.29, 0.12],
      [0.26, 0.17],
      [0.17, 0.25],
      [0.12, 0.54],
      [0.20, 0.58],
      [0.18, 0.63],
      [0.11, 0.66],
      [0.18, 0.77],
      [0.19, 0.85],
      [0.12, 0.96],
      [0.04, 1.0],
    ])
  );
  const bishopFinialGeo = register(new THREE.SphereGeometry(0.055, 16, 12));

  const queenBodyGeo = register(
    makeLathe([
      [0.37, 0.0],
      [0.38, 0.06],
      [0.32, 0.13],
      [0.29, 0.18],
      [0.19, 0.26],
      [0.13, 0.64],
      [0.23, 0.69],
      [0.20, 0.75],
      [0.13, 0.78],
      [0.24, 0.96],
      [0.26, 1.04],
      [0.17, 1.04],
      [0.13, 1.08],
      [0.05, 1.12],
    ])
  );
  const queenPearlGeo = register(new THREE.SphereGeometry(0.042, 12, 10));
  const queenFinialGeo = register(new THREE.SphereGeometry(0.065, 16, 12));

  const kingBodyGeo = register(
    makeLathe([
      [0.39, 0.0],
      [0.40, 0.07],
      [0.33, 0.14],
      [0.30, 0.19],
      [0.20, 0.28],
      [0.14, 0.71],
      [0.25, 0.77],
      [0.22, 0.83],
      [0.14, 0.86],
      [0.24, 1.06],
      [0.22, 1.14],
      [0.12, 1.18],
      [0.05, 1.20],
    ])
  );
  const kingCrossVertGeo = register(new THREE.BoxGeometry(0.065, 0.22, 0.065));
  const kingCrossHorzGeo = register(new THREE.BoxGeometry(0.18, 0.06, 0.065));

  const addMesh = (
    group: THREE.Group,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    y = 0,
    x = 0,
    z = 0
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  const createPieceMesh = (piece: PieceCode, ghost = false): THREE.Group => {
    const isWhite = piece.startsWith('w');
    const type = piece[1] as PieceType;
    const mat = ghost
      ? isWhite
        ? ghostWhiteMat
        : ghostBlackMat
      : isWhite
        ? whiteMat
        : blackMat;

    const group = new THREE.Group();
    group.userData = { piece, ghost };

    switch (type) {
      case 'P': {
        addMesh(group, pawnBodyGeo, mat);
        addMesh(group, pawnHeadGeo, mat, 0.65);
        break;
      }
      case 'R': {
        addMesh(group, rookBodyGeo, mat);
        for (let i = 0; i < 6; i++) {
          const angle = (i / 6) * Math.PI * 2;
          const m = addMesh(
            group,
            merlonGeo,
            mat,
            0.82,
            Math.cos(angle) * 0.205,
            Math.sin(angle) * 0.205
          );
          m.rotation.y = -angle + Math.PI / 2;
        }
        break;
      }
      case 'N': {
        addMesh(group, knightBaseGeo, mat);
        const head = addMesh(group, knightHeadGeo, mat, 0.27);
        // White knight looks up the board (-Z); Black knight looks down (+Z)
        head.rotation.y = isWhite ? 0 : Math.PI;
        break;
      }
      case 'B': {
        addMesh(group, bishopBodyGeo, mat);
        addMesh(group, bishopFinialGeo, mat, 1.03);
        break;
      }
      case 'Q': {
        addMesh(group, queenBodyGeo, mat);
        for (let i = 0; i < 8; i++) {
          const angle = (i / 8) * Math.PI * 2;
          addMesh(
            group,
            queenPearlGeo,
            mat,
            1.055,
            Math.cos(angle) * 0.23,
            Math.sin(angle) * 0.23
          );
        }
        addMesh(group, queenFinialGeo, mat, 1.16);
        break;
      }
      case 'K': {
        addMesh(group, kingBodyGeo, mat);
        addMesh(group, kingCrossVertGeo, mat, 1.29);
        addMesh(group, kingCrossHorzGeo, mat, 1.32);
        break;
      }
    }

    if (ghost) {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = false;
          obj.receiveShadow = false;
        }
      });
    }

    return group;
  };

  return {
    whiteMat,
    blackMat,
    ghostWhiteMat,
    ghostBlackMat,
    createPieceMesh,
    dispose: () => {
      for (const g of disposableGeometries) g.dispose();
      whiteMat.dispose();
      blackMat.dispose();
      ghostWhiteMat.dispose();
      ghostBlackMat.dispose();
    },
  };
}
