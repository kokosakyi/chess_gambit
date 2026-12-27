import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Chess, type Square } from 'chess.js';
import type {
  ArrowCue,
  CameraFocus,
  GhostMoveCue,
  NotationMode,
  PieceCode,
  SquareHighlightCue,
  SuggestedMove,
} from '../../types/lesson';
import { createPieceResources, type PieceResources } from './pieceGeometries';
import {
  createCoordinateTexture,
  createTabletopTexture,
  createWoodTexture,
} from './textures';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

const ARROW_COLORS: Record<ArrowCue['variant'], number> = {
  plan: 0x10b981,
  threat: 0xf43f5e,
  idea: 0xf59e0b,
  engine: 0x8b5cf6,
};

const HIGHLIGHT_COLORS: Record<SquareHighlightCue['variant'], number> = {
  gold: 0xf59e0b,
  threat: 0xf43f5e,
  plan: 0x10b981,
  dim: 0x0f172a,
};

/** Pointer travel that turns a tap into a drag. */
const DRAG_THRESHOLD_PX = 7;
/** Height at which a dragged piece floats above the board. */
const DRAG_LIFT = 0.28;
const BOARD_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

const PRIMARY_ROAD_COLOR = 0xeb5e3c;
const SECONDARY_ROAD_COLOR = 0xfff0d6;

export interface ProjectedAnchor {
  id: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface ChessSceneCallbacks {
  onUserMove: (from: string, to: string) => void;
  /** The piece picked up by a tap or a drag, or null once it is put down. */
  onSelectionChange?: (square: string | null) => void;
  onCompassAngle?: (azimuthRad: number) => void;
  onProjectAnchors?: (anchors: ProjectedAnchor[]) => void;
}

export interface ChessSceneState {
  fen: string;
  interactive: boolean;
  lastMove?: { from: string; to: string } | null;
  arrows: ArrowCue[];
  highlights: SquareHighlightCue[];
  ghosts: GhostMoveCue[];
  suggestions: SuggestedMove[];
  hoveredSuggestionUci: string | null;
  camera?: CameraFocus;
  lockFullBoard: boolean;
  notationMode: NotationMode;
}

interface PieceAnim {
  mesh: THREE.Group;
  from: THREE.Vector3;
  to: THREE.Vector3;
  arcHeight: number;
  startTime: number;
  durationMs: number;
}

interface CaptureAnim {
  mesh: THREE.Group;
  startY: number;
  startTime: number;
  durationMs: number;
}

interface CameraTween {
  fromSpherical: THREE.Spherical;
  toSpherical: THREE.Spherical;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  startTime: number;
  durationMs: number;
}

interface AnchorDef {
  id: string;
  pos: THREE.Vector3;
}

function squareToWorld(sq: string): { x: number; z: number } {
  const fileIdx = FILES.indexOf(sq[0] as (typeof FILES)[number]);
  const rankIdx = RANKS.indexOf(sq[1] as (typeof RANKS)[number]);
  return {
    x: fileIdx - 3.5,
    z: rankIdx - 3.5,
  };
}

function isKnightHop(from: string, to: string): boolean {
  const df = Math.abs(from.charCodeAt(0) - to.charCodeAt(0));
  const dr = Math.abs(Number(from[1]) - Number(to[1]));
  return (df === 1 && dr === 2) || (df === 2 && dr === 1);
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function parsePieceMap(fen: string): Map<string, PieceCode> {
  const map = new Map<string, PieceCode>();
  try {
    const chess = new Chess(fen);
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const cell = board[r]?.[f];
        if (cell) {
          const sq = `${FILES[f]}${RANKS[r]}`;
          map.set(sq, `${cell.color}${cell.type.toUpperCase()}` as PieceCode);
        }
      }
    }
  } catch {
    // Ignore invalid FEN defensively
  }
  return map;
}

function disposeGroupContents(group: THREE.Group): void {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    child.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !mesh.userData?.sharedGeometry) {
        mesh.geometry.dispose();
      }
      if (mesh.material && !mesh.userData?.sharedMaterial) {
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    });
  }
}

function createArrowMesh(
  fromSq: string,
  toSq: string,
  color: number,
  y: number,
  opacity: number,
  radius = 0.055,
  trimEnd = 0.28
): THREE.Group {
  const group = new THREE.Group();
  const a = squareToWorld(fromSq);
  const b = squareToWorld(toSq);
  const start = new THREE.Vector3(a.x, y, a.z);
  const end = new THREE.Vector3(b.x, y, b.z);
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = dir.length();
  if (len < 0.05) return group;
  dir.normalize();

  const shaftEnd = end.clone().addScaledVector(dir, -trimEnd);
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.42,
    roughness: 0.35,
    metalness: 0.05,
    transparent: true,
    opacity,
    depthWrite: false,
  });

  if (isKnightHop(fromSq, toSq)) {
    const mid = start.clone().lerp(shaftEnd, 0.5);
    mid.y += 0.35;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, shaftEnd);
    const tubeGeo = new THREE.TubeGeometry(curve, 24, radius, 10, false);
    const tube = new THREE.Mesh(tubeGeo, mat);
    tube.userData.sharedMaterial = true;
    group.add(tube);
    // Point arrowhead along final tangent
    const tangent = curve.getTangent(1).normalize();
    const coneGeo = new THREE.ConeGeometry(radius * 2.7, 0.3, 14);
    const cone = new THREE.Mesh(coneGeo, mat);
    cone.position.copy(shaftEnd).addScaledVector(tangent, 0.12);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
    cone.userData.sharedMaterial = true;
    group.add(cone);
  } else {
    const curve = new THREE.LineCurve3(start, shaftEnd);
    const tubeGeo = new THREE.TubeGeometry(curve, 8, radius, 10, false);
    const tube = new THREE.Mesh(tubeGeo, mat);
    tube.userData.sharedMaterial = true;
    group.add(tube);

    const coneGeo = new THREE.ConeGeometry(radius * 2.7, 0.32, 14);
    const cone = new THREE.Mesh(coneGeo, mat);
    cone.position.copy(shaftEnd).addScaledVector(dir, 0.13);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    cone.userData.sharedMaterial = true;
    group.add(cone);
  }

  // Track material once for proper disposal
  const holder = new THREE.Mesh();
  holder.visible = false;
  holder.material = mat;
  group.add(holder);
  return group;
}

function createRoadPathMesh(
  fromSq: string,
  toSq: string,
  color: number,
  opacity: number,
  isPrimary: boolean
): THREE.Group {
  const group = new THREE.Group();
  const a = squareToWorld(fromSq);
  const b = squareToWorld(toSq);
  const start = new THREE.Vector3(a.x, 0.032, a.z);
  const end = new THREE.Vector3(b.x, 0.032, b.z);
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = dir.length();
  if (len < 0.1) return group;
  dir.normalize();

  // Stop at outer edge of destination ring so the path terminates cleanly into the ring
  const trimmedEnd = end.clone().addScaledVector(dir, -0.36);
  const knight = isKnightHop(fromSq, toSq);
  const mid = start.clone().lerp(trimmedEnd, 0.5);
  mid.y = knight ? 0.42 : isPrimary ? 0.14 : 0.08;

  const curve = new THREE.QuadraticBezierCurve3(start, mid, trimmedEnd);
  const tubeRadius = isPrimary ? 0.052 : 0.034;
  const tubeGeo = new THREE.TubeGeometry(curve, 24, tubeRadius, 8, false);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(tubeGeo, mat);
  group.add(mesh);

  // Small luminous stem rising softly from ring center toward the floating pill
  if (isPrimary) {
    const stemGeo = new THREE.CylinderGeometry(0.02, 0.036, 0.55, 8);
    const stem = new THREE.Mesh(stemGeo, mat);
    stem.position.set(b.x, 0.28, b.z);
    stem.userData.sharedMaterial = true;
    group.add(stem);
  } else {
    const stemGeo = new THREE.CylinderGeometry(0.012, 0.022, 0.42, 8);
    const stem = new THREE.Mesh(stemGeo, mat);
    stem.position.set(b.x, 0.21, b.z);
    stem.userData.sharedMaterial = true;
    group.add(stem);
  }

  return group;
}

export class ChessScene3D {
  private container: HTMLElement;
  private callbacks: ChessSceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private pieceResources: PieceResources;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  private boardHitMeshes: THREE.Mesh[] = [];
  private coordGroup = new THREE.Group();
  private piecesGroup = new THREE.Group();
  private selectionGroup = new THREE.Group();
  private roadsGroup = new THREE.Group();
  private arrowsGroup = new THREE.Group();
  private highlightsGroup = new THREE.Group();
  private ghostsGroup = new THREE.Group();
  private dimGroup = new THREE.Group();

  private pieceMeshes = new Map<string, THREE.Group>();
  private pieceAnims: PieceAnim[] = [];
  private captureAnims: CaptureAnim[] = [];
  private primaryPulseMeshes: THREE.Mesh[] = [];
  private highlightPulseMeshes: THREE.Mesh[] = [];
  private anchorDefs: AnchorDef[] = [];
  private disposableTextures: THREE.Texture[] = [];

  private state: ChessSceneState | null = null;
  private currentFen = '';
  private selectedSq: string | null = null;
  /** Squares the selected piece can move to; true marks a capture. */
  private legalTargets = new Map<string, boolean>();
  private flipped = false;
  private viewPreset: 'angled' | 'top' = 'angled';
  private cameraTween: CameraTween | null = null;
  private press: {
    pointerId: number;
    startX: number;
    startY: number;
    square: string | null;
    /** The press landed on a piece that can move, so dragging moves it. */
    grabbed: boolean;
    wasSelected: boolean;
    dragging: boolean;
  } | null = null;
  /** Where the last dragged move was let go, so the piece settles from there. */
  private lastDrop: { from: string; to: string; pos: THREE.Vector3 } | null = null;
  private dropMarker = new THREE.Mesh(
    new THREE.PlaneGeometry(0.96, 0.96),
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  private lastCompassRad = NaN;
  private resizeObserver: ResizeObserver;
  private rafId = 0;
  private disposed = false;
  private reducedMotion = false;

  constructor(container: HTMLElement, callbacks: ChessSceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const width = Math.max(240, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.setAttribute('aria-label', 'Interactive 3D chessboard');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1b110b);
    this.scene.fog = new THREE.Fog(0x1b110b, 22, 48);

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    const initialDist = this.getDefaultDistance('angled', width / height);
    this.camera.position.set(0, initialDist * 0.72, initialDist * 0.72);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.085;
    this.controls.enablePan = false;
    this.controls.minPolarAngle = 0.05;
    this.controls.maxPolarAngle = 1.16;
    this.controls.minDistance = 6.2;
    this.controls.maxDistance = 19.5;
    this.controls.target.set(0, 0.15, 0);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.cameraTween = null;
    });

    this.pieceResources = createPieceResources();

    this.setupLighting();
    this.setupBoardAndTable();

    this.scene.add(this.dimGroup);
    this.scene.add(this.selectionGroup);
    this.dropMarker.rotation.x = -Math.PI / 2;
    this.dropMarker.visible = false;
    this.scene.add(this.dropMarker);
    this.scene.add(this.highlightsGroup);
    this.scene.add(this.roadsGroup);
    this.scene.add(this.ghostsGroup);
    this.scene.add(this.arrowsGroup);
    this.scene.add(this.piecesGroup);

    const dom = this.renderer.domElement;
    // Capture phase: decide between moving a piece and turning the board before OrbitControls.
    dom.addEventListener('pointerdown', this.handlePointerDown, true);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointercancel', this.handlePointerCancel);
    dom.addEventListener('pointerup', this.handlePointerUp);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.animate = this.animate.bind(this);
    this.rafId = requestAnimationFrame(this.animate);
  }

  private getDefaultDistance(preset: 'angled' | 'top', aspect: number): number {
    // Pull back slightly on portrait containers so all 4 wooden frame corners fit cleanly
    const portraitBoost = aspect < 1 ? Math.min(4.8, (1 - aspect) * 7.6) : 0;
    const base = preset === 'top' ? 14.8 : 14.0;
    return base + portraitBoost;
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0xfff5e4, 0x3b2416, 0.88);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.55);
    keyLight.position.set(-6.5, 13.5, 7.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 32;
    const d = 6.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xffd7ad, 0.55);
    fillLight.position.set(7.5, 6.5, -7);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffe6cc, 0.28);
    rimLight.position.set(0, 5, -10);
    this.scene.add(rimLight);
  }

  private setupBoardAndTable(): void {
    // Dark walnut tabletop
    const tableTex = createTabletopTexture();
    this.disposableTextures.push(tableTex);
    const tableGeo = new THREE.PlaneGeometry(76, 76);
    const tableMat = new THREE.MeshStandardMaterial({
      map: tableTex,
      roughness: 0.58,
      metalness: 0.04,
    });
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.rotation.x = -Math.PI / 2;
    table.position.y = -0.44;
    table.receiveShadow = true;
    this.scene.add(table);

    // Outer polished walnut board plinth / frame
    const frameTex = createWoodTexture('#5c341d', '#3e1e0e', 101, {
      strength: 0.3,
      horizontal: true,
      repeat: 1,
    });
    this.disposableTextures.push(frameTex);
    const frameGeo = new THREE.BoxGeometry(9.2, 0.44, 9.2);
    const frameMat = new THREE.MeshStandardMaterial({
      map: frameTex,
      roughness: 0.38,
      metalness: 0.06,
    });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.y = -0.23;
    frame.receiveShadow = true;
    frame.castShadow = true;
    this.scene.add(frame);

    // Thin warm brass trim framing the 64 squares (top at y = -0.004, cleanly below squares)
    const trimGeo = new THREE.BoxGeometry(8.14, 0.012, 8.14);
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xd0b07a,
      roughness: 0.32,
      metalness: 0.65,
    });
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.y = -0.01;
    trim.receiveShadow = true;
    this.scene.add(trim);

    // 64 wooden squares (top surface at y = +0.002, cleanly above the brass trim)
    const lightTex = createWoodTexture('#f1e5cf', '#e2d0b4', 202, {
      size: 128,
      strength: 0.16,
      horizontal: true,
    });
    const darkTex = createWoodTexture('#8f512e', '#6f3a1c', 303, {
      size: 128,
      strength: 0.24,
      horizontal: true,
    });
    this.disposableTextures.push(lightTex, darkTex);

    const lightSqMat = new THREE.MeshStandardMaterial({
      map: lightTex,
      roughness: 0.42,
      metalness: 0.02,
    });
    const darkSqMat = new THREE.MeshStandardMaterial({
      map: darkTex,
      roughness: 0.44,
      metalness: 0.03,
    });

    const sqGeo = new THREE.BoxGeometry(1, 0.024, 1);
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const sq = `${FILES[f]}${RANKS[r]}`;
        const isDark = (r + f) % 2 === 1;
        const mesh = new THREE.Mesh(sqGeo, isDark ? darkSqMat : lightSqMat);
        mesh.position.set(f - 3.5, -0.01, r - 3.5);
        mesh.receiveShadow = true;
        mesh.userData = { square: sq };
        this.scene.add(mesh);
        this.boardHitMeshes.push(mesh);
      }
    }

    // Coordinate labels printed flush on the walnut frame
    const labelGeo = new THREE.PlaneGeometry(0.42, 0.42);
    for (let f = 0; f < 8; f++) {
      const tex = createCoordinateTexture(FILES[f]);
      this.disposableTextures.push(tex);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        opacity: 0.9,
      });
      const bottom = new THREE.Mesh(labelGeo, mat);
      bottom.rotation.x = -Math.PI / 2;
      bottom.position.set(f - 3.5, 0.008, 4.3);
      this.coordGroup.add(bottom);

      const top = new THREE.Mesh(labelGeo, mat);
      top.rotation.x = -Math.PI / 2;
      top.rotation.z = Math.PI;
      top.position.set(f - 3.5, 0.008, -4.3);
      this.coordGroup.add(top);
    }

    for (let r = 0; r < 8; r++) {
      const tex = createCoordinateTexture(RANKS[r]);
      this.disposableTextures.push(tex);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        opacity: 0.9,
      });
      const left = new THREE.Mesh(labelGeo, mat);
      left.rotation.x = -Math.PI / 2;
      left.position.set(-4.3, 0.008, r - 3.5);
      this.coordGroup.add(left);

      const right = new THREE.Mesh(labelGeo, mat);
      right.rotation.x = -Math.PI / 2;
      right.rotation.z = Math.PI;
      right.position.set(4.3, 0.008, r - 3.5);
      this.coordGroup.add(right);
    }
    this.scene.add(this.coordGroup);
  }

  public setState(next: ChessSceneState): void {
    const prev = this.state;
    this.state = next;

    this.coordGroup.visible = next.notationMode !== 'off';

    // The position moved on, or the board locked, while a piece was in hand.
    if (next.fen !== this.currentFen || !next.interactive) {
      this.endPress(true);
      if (this.selectedSq) this.select(null);
    }

    if (next.fen !== this.currentFen) {
      const hadPrev = Boolean(this.currentFen);
      const prevFen = this.currentFen;
      this.currentFen = next.fen;
      this.syncPieces(next.fen, hadPrev ? prevFen : null, next.lastMove ?? null);
      this.lastDrop = null;
    }

    this.rebuildSelectionVisuals();
    this.rebuildDimLayer();
    this.rebuildHighlights();
    this.rebuildGhosts();
    this.rebuildRoads();
    this.rebuildArrows();
    this.rebuildAnchors();

    // Gentle camera quadrant nudge only when film Auto Zoom is active
    if (
      prev &&
      (prev.lockFullBoard !== next.lockFullBoard ||
        prev.camera?.quadrant !== next.camera?.quadrant)
    ) {
      if (!next.lockFullBoard && next.camera?.quadrant && next.camera.quadrant !== 'full') {
        this.focusQuadrant(next.camera.quadrant);
      } else if (prev.lockFullBoard !== next.lockFullBoard && next.lockFullBoard) {
        this.tweenToPreset(this.viewPreset, this.flipped);
      }
    }
  }

  public setViewPreset(preset: 'angled' | 'top'): void {
    this.viewPreset = preset;
    this.tweenToPreset(preset, this.flipped);
  }

  public setFlipped(flipped: boolean): void {
    this.flipped = flipped;
    this.tweenToPreset(this.viewPreset, flipped);
  }

  public resetCamera(): void {
    this.viewPreset = 'angled';
    this.tweenToPreset('angled', this.flipped);
  }

  private focusQuadrant(quadrant: CameraFocus['quadrant']): void {
    const aspect = this.container.clientWidth / Math.max(1, this.container.clientHeight);
    const baseDist = this.getDefaultDistance(this.viewPreset, aspect);
    const target = new THREE.Vector3(0, 0.15, 0);
    let dist = baseDist;

    switch (quadrant) {
      case 'center':
        dist = baseDist * 0.86;
        break;
      case 'kingside':
        target.set(1.2, 0.15, -0.35);
        dist = baseDist * 0.84;
        break;
      case 'queenside':
        target.set(-1.2, 0.15, -0.35);
        dist = baseDist * 0.84;
        break;
      case 'black-king':
        target.set(0.8, 0.2, -2.0);
        dist = baseDist * 0.8;
        break;
      case 'white-king':
        target.set(0.8, 0.2, 2.0);
        dist = baseDist * 0.8;
        break;
      default:
        break;
    }

    const azimuth = this.flipped ? Math.PI : 0;
    const polar = this.viewPreset === 'top' ? 0.08 : 0.72;
    this.startCameraTween(new THREE.Spherical(dist, polar, azimuth), target, 520);
  }

  private tweenToPreset(preset: 'angled' | 'top', flipped: boolean): void {
    const aspect = this.container.clientWidth / Math.max(1, this.container.clientHeight);
    const dist = this.getDefaultDistance(preset, aspect);
    const polar = preset === 'top' ? 0.06 : 0.76;
    const azimuth = flipped ? Math.PI : 0;
    this.startCameraTween(
      new THREE.Spherical(dist, polar, azimuth),
      new THREE.Vector3(0, 0.1, 0),
      460
    );
  }

  private startCameraTween(
    toSpherical: THREE.Spherical,
    toTarget: THREE.Vector3,
    durationMs: number
  ): void {
    if (this.reducedMotion) {
      const offset = new THREE.Vector3().setFromSpherical(toSpherical);
      this.controls.target.copy(toTarget);
      this.camera.position.copy(toTarget).add(offset);
      this.controls.update();
      this.cameraTween = null;
      return;
    }

    const fromOffset = new THREE.Vector3().subVectors(
      this.camera.position,
      this.controls.target
    );
    const fromSpherical = new THREE.Spherical().setFromVector3(fromOffset);

    // Shortest angular delta across -PI..PI wrap
    let deltaPhi = toSpherical.theta - fromSpherical.theta;
    while (deltaPhi > Math.PI) deltaPhi -= Math.PI * 2;
    while (deltaPhi < -Math.PI) deltaPhi += Math.PI * 2;
    const adjustedTo = toSpherical.clone();
    adjustedTo.theta = fromSpherical.theta + deltaPhi;

    this.cameraTween = {
      fromSpherical,
      toSpherical: adjustedTo,
      fromTarget: this.controls.target.clone(),
      toTarget: toTarget.clone(),
      startTime: performance.now(),
      durationMs,
    };
  }

  private syncPieces(
    nextFen: string,
    prevFen: string | null,
    lastMove: { from: string; to: string } | null
  ): void {
    // Finish any in-flight move animations immediately before applying next delta
    for (const anim of this.pieceAnims) {
      anim.mesh.position.copy(anim.to);
    }
    this.pieceAnims = [];

    const nextMap = parsePieceMap(nextFen);
    const now = performance.now();

    // Instant initial setup when there's no previous position
    if (!prevFen || this.reducedMotion) {
      this.clearAllPieces();
      for (const [sq, piece] of nextMap.entries()) {
        const mesh = this.pieceResources.createPieceMesh(piece);
        const { x, z } = squareToWorld(sq);
        mesh.position.set(x, 0, z);
        mesh.userData.square = sq;
        this.piecesGroup.add(mesh);
        this.pieceMeshes.set(sq, mesh);
      }
      return;
    }

    // Attempt smooth single-move (+ castling/en passant) animation when possible
    const prevMap = parsePieceMap(prevFen);
    const canAnimateLastMove =
      lastMove &&
      prevMap.has(lastMove.from) &&
      nextMap.has(lastMove.to) &&
      !nextMap.has(lastMove.from);

    if (canAnimateLastMove && lastMove) {
      const movedFrom = lastMove.from;
      const movedTo = lastMove.to;
      const movingPieceCode = prevMap.get(movedFrom)!;
      const targetPieceCode = nextMap.get(movedTo)!;

      // Capture removal (normal capture or en passant)
      const capturedMesh = this.pieceMeshes.get(movedTo);
      if (capturedMesh) {
        this.pieceMeshes.delete(movedTo);
        this.startCaptureAnim(capturedMesh, now);
      } else if (
        movingPieceCode[1] === 'P' &&
        movedFrom[0] !== movedTo[0]
      ) {
        const epSq = `${movedTo[0]}${movedFrom[1]}`;
        const epMesh = this.pieceMeshes.get(epSq);
        if (epMesh && !nextMap.has(epSq)) {
          this.pieceMeshes.delete(epSq);
          this.startCaptureAnim(epMesh, now);
        }
      }

      const movingMesh = this.pieceMeshes.get(movedFrom);
      if (movingMesh) {
        this.pieceMeshes.delete(movedFrom);
        const fromW = squareToWorld(movedFrom);
        const toW = squareToWorld(movedTo);
        // A dragged piece is already there: let it settle from where it was dropped.
        const drop =
          this.lastDrop?.from === movedFrom && this.lastDrop.to === movedTo
            ? this.lastDrop.pos
            : null;
        const startPos = drop ?? new THREE.Vector3(fromW.x, 0, fromW.z);

        if (movingPieceCode === targetPieceCode) {
          movingMesh.userData.square = movedTo;
          this.pieceMeshes.set(movedTo, movingMesh);
          const knight = movingPieceCode[1] === 'N';
          this.pieceAnims.push({
            mesh: movingMesh,
            from: startPos,
            to: new THREE.Vector3(toW.x, 0, toW.z),
            arcHeight: drop ? 0 : knight ? 0.92 : 0.36,
            startTime: now,
            durationMs: drop ? 130 : 390,
          });
        } else {
          // Promotion: swap to promoted piece mesh smoothly
          this.piecesGroup.remove(movingMesh);
          const promoted = this.pieceResources.createPieceMesh(targetPieceCode);
          promoted.position.copy(startPos);
          promoted.userData.square = movedTo;
          this.piecesGroup.add(promoted);
          this.pieceMeshes.set(movedTo, promoted);
          this.pieceAnims.push({
            mesh: promoted,
            from: startPos,
            to: new THREE.Vector3(toW.x, 0, toW.z),
            arcHeight: drop ? 0 : 0.48,
            startTime: now,
            durationMs: drop ? 130 : 390,
          });
        }
      }

      // Castling rook animation when king slides 2 files
      if (
        movingPieceCode[1] === 'K' &&
        Math.abs(movedFrom.charCodeAt(0) - movedTo.charCodeAt(0)) === 2
      ) {
        const rank = movedFrom[1];
        const isKingside = movedTo[0] === 'g';
        const rookFrom = isKingside ? `h${rank}` : `a${rank}`;
        const rookTo = isKingside ? `f${rank}` : `d${rank}`;
        const rookMesh = this.pieceMeshes.get(rookFrom);
        if (rookMesh && nextMap.has(rookTo)) {
          this.pieceMeshes.delete(rookFrom);
          const rf = squareToWorld(rookFrom);
          const rt = squareToWorld(rookTo);
          rookMesh.userData.square = rookTo;
          this.pieceMeshes.set(rookTo, rookMesh);
          this.pieceAnims.push({
            mesh: rookMesh,
            from: new THREE.Vector3(rf.x, 0, rf.z),
            to: new THREE.Vector3(rt.x, 0, rt.z),
            arcHeight: 0.42,
            startTime: now,
            durationMs: 390,
          });
        }
      }

      // Reconcile any remaining square mismatches cleanly (e.g. if scrubbed)
      for (const [sq, mesh] of Array.from(this.pieceMeshes.entries())) {
        const expected = nextMap.get(sq);
        if (!expected || mesh.userData.piece !== expected) {
          this.piecesGroup.remove(mesh);
          this.pieceMeshes.delete(sq);
        }
      }
      for (const [sq, piece] of nextMap.entries()) {
        if (!this.pieceMeshes.has(sq)) {
          const mesh = this.pieceResources.createPieceMesh(piece);
          const { x, z } = squareToWorld(sq);
          mesh.position.set(x, 0, z);
          mesh.userData.square = sq;
          this.piecesGroup.add(mesh);
          this.pieceMeshes.set(sq, mesh);
        }
      }
      return;
    }

    // Fallback diff for chapter jumps or timeline scrubs (no cross-board teleports)
    this.clearAllPieces();
    for (const [sq, piece] of nextMap.entries()) {
      const mesh = this.pieceResources.createPieceMesh(piece);
      const { x, z } = squareToWorld(sq);
      mesh.position.set(x, 0, z);
      mesh.userData.square = sq;
      this.piecesGroup.add(mesh);
      this.pieceMeshes.set(sq, mesh);
    }
  }

  private startCaptureAnim(mesh: THREE.Group, now: number): void {
    this.captureAnims.push({
      mesh,
      startY: mesh.position.y,
      startTime: now,
      durationMs: 220,
    });
  }

  private clearAllPieces(): void {
    for (const anim of this.captureAnims) {
      this.piecesGroup.remove(anim.mesh);
    }
    this.captureAnims = [];
    for (const mesh of this.pieceMeshes.values()) {
      this.piecesGroup.remove(mesh);
    }
    this.pieceMeshes.clear();
  }

  private rebuildSelectionVisuals(): void {
    disposeGroupContents(this.selectionGroup);
    // Reset any elevated piece height
    for (const [sq, mesh] of this.pieceMeshes.entries()) {
      if (this.press?.dragging && this.press.square === sq) continue;
      const animating = this.pieceAnims.some((a) => a.mesh === mesh);
      if (!animating) {
        mesh.position.y = sq === this.selectedSq ? 0.2 : 0;
      }
    }

    const st = this.state;
    if (!st) return;

    // Subtle warm last-move square glow
    if (st.lastMove) {
      const lastSqGeo = new THREE.PlaneGeometry(0.94, 0.94);
      const lastSqMat = new THREE.MeshBasicMaterial({
        color: 0xf5c242,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      });
      for (const sq of [st.lastMove.from, st.lastMove.to]) {
        const { x, z } = squareToWorld(sq);
        const plane = new THREE.Mesh(lastSqGeo, lastSqMat);
        plane.rotation.x = -Math.PI / 2;
        plane.position.set(x, 0.014, z);
        plane.userData.sharedGeometry = true;
        plane.userData.sharedMaterial = true;
        this.selectionGroup.add(plane);
      }
      const holder = new THREE.Mesh(lastSqGeo, lastSqMat);
      holder.visible = false;
      this.selectionGroup.add(holder);
    }

    if (!this.selectedSq || !st.interactive) return;

    // Active selection ring
    const selPos = squareToWorld(this.selectedSq);
    const selRingGeo = new THREE.RingGeometry(0.36, 0.46, 40);
    const selRingMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const selRing = new THREE.Mesh(selRingGeo, selRingMat);
    selRing.rotation.x = -Math.PI / 2;
    selRing.position.set(selPos.x, 0.022, selPos.z);
    this.selectionGroup.add(selRing);

    // Legal targets (dots for quiet moves, rings for captures)
    const dotGeo = new THREE.CircleGeometry(0.14, 24);
    const dotMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const capGeo = new THREE.RingGeometry(0.32, 0.43, 36);
    const capMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });

    for (const [to, isCapture] of this.legalTargets) {
      const pos = squareToWorld(to);
      if (isCapture) {
        const ring = new THREE.Mesh(capGeo, capMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(pos.x, 0.024, pos.z);
        ring.userData.sharedGeometry = true;
        ring.userData.sharedMaterial = true;
        this.selectionGroup.add(ring);
      } else {
        const dot = new THREE.Mesh(dotGeo, dotMat);
        dot.rotation.x = -Math.PI / 2;
        dot.position.set(pos.x, 0.024, pos.z);
        dot.userData.sharedGeometry = true;
        dot.userData.sharedMaterial = true;
        this.selectionGroup.add(dot);
      }
    }

    const dHolder = new THREE.Mesh(dotGeo, dotMat);
    dHolder.visible = false;
    const cHolder = new THREE.Mesh(capGeo, capMat);
    cHolder.visible = false;
    this.selectionGroup.add(dHolder, cHolder);
  }

  private rebuildDimLayer(): void {
    disposeGroupContents(this.dimGroup);
    const spotlights = this.state?.camera?.spotlightSquares;
    if (!spotlights || spotlights.length === 0) return;
    const set = new Set(spotlights);
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x0b0806,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const sq = `${FILES[f]}${RANKS[r]}`;
        if (set.has(sq)) continue;
        const plane = new THREE.Mesh(geo, mat);
        plane.rotation.x = -Math.PI / 2;
        plane.position.set(f - 3.5, 0.011, r - 3.5);
        plane.userData.sharedGeometry = true;
        plane.userData.sharedMaterial = true;
        this.dimGroup.add(plane);
      }
    }
    const holder = new THREE.Mesh(geo, mat);
    holder.visible = false;
    this.dimGroup.add(holder);
  }

  private rebuildHighlights(): void {
    disposeGroupContents(this.highlightsGroup);
    this.highlightPulseMeshes = [];
    const highlights = this.state?.highlights ?? [];
    for (const hl of highlights) {
      const color = HIGHLIGHT_COLORS[hl.variant];
      const pos = squareToWorld(hl.square);

      const fillGeo = new THREE.PlaneGeometry(0.92, 0.92);
      const fillMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      });
      const fill = new THREE.Mesh(fillGeo, fillMat);
      fill.rotation.x = -Math.PI / 2;
      fill.position.set(pos.x, 0.019, pos.z);
      this.highlightsGroup.add(fill);

      const ringGeo = new THREE.RingGeometry(0.35, 0.45, 44);
      const ringMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos.x, 0.025, pos.z);
      this.highlightsGroup.add(ring);

      if (hl.pulse) {
        this.highlightPulseMeshes.push(ring);
      }
    }
  }

  private rebuildGhosts(): void {
    disposeGroupContents(this.ghostsGroup);
    const ghosts = this.state?.ghosts ?? [];
    for (const ghost of ghosts) {
      const mesh = this.pieceResources.createPieceMesh(ghost.piece, true);
      const { x, z } = squareToWorld(ghost.to);
      mesh.position.set(x, 0.02, z);
      // Mark ghost geometries/materials as shared so disposeGroupContents doesn't free them
      mesh.traverse((o) => {
        o.userData.sharedGeometry = true;
        o.userData.sharedMaterial = true;
      });
      this.ghostsGroup.add(mesh);

      const arrow = createArrowMesh(ghost.from, ghost.to, 0xfbbf24, 0.06, 0.65, 0.036, 0.24);
      this.ghostsGroup.add(arrow);
    }
  }

  private rebuildRoads(): void {
    disposeGroupContents(this.roadsGroup);
    this.primaryPulseMeshes = [];
    const st = this.state;
    if (!st || st.suggestions.length === 0) return;

    const hovered = st.hoveredSuggestionUci;

    for (const move of st.suggestions) {
      const isPrimary = Boolean(move.isPrimary);
      const isHovered = hovered === move.uci;
      const weight = move.weight ?? (isPrimary ? 1 : 0.6);
      const color = isPrimary || isHovered ? PRIMARY_ROAD_COLOR : SECONDARY_ROAD_COLOR;
      const pos = squareToWorld(move.to);

      // Luminous destination ring (Opening Atlas signature look)
      const innerR = isPrimary || isHovered ? 0.29 : 0.31;
      const outerR = isPrimary || isHovered ? 0.43 : 0.4;
      const ringGeo = new THREE.RingGeometry(innerR, outerR, 48);
      const ringOpacity = isPrimary
        ? 0.92
        : isHovered
          ? 0.95
          : Math.max(0.36, 0.72 * weight);
      const ringMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: ringOpacity,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos.x, isPrimary || isHovered ? 0.029 : 0.024, pos.z);
      ring.userData.baseOpacity = ringOpacity;
      this.roadsGroup.add(ring);

      if (isPrimary || isHovered) {
        this.primaryPulseMeshes.push(ring);
        // Subtle soft fill disc inside the primary ring
        const discGeo = new THREE.CircleGeometry(0.29, 36);
        const discMat = new THREE.MeshBasicMaterial({
          color: PRIMARY_ROAD_COLOR,
          transparent: true,
          opacity: isHovered ? 0.26 : 0.16,
          depthWrite: false,
        });
        const disc = new THREE.Mesh(discGeo, discMat);
        disc.rotation.x = -Math.PI / 2;
        disc.position.set(pos.x, 0.022, pos.z);
        this.roadsGroup.add(disc);
      }

      // Luminous curved path from source square to destination ring
      const pathOpacity = isPrimary
        ? 0.78
        : isHovered
          ? 0.85
          : Math.max(0.26, 0.56 * weight);
      const pathGroup = createRoadPathMesh(
        move.from,
        move.to,
        color,
        pathOpacity,
        isPrimary || isHovered
      );
      this.roadsGroup.add(pathGroup);
    }
  }

  private rebuildArrows(): void {
    disposeGroupContents(this.arrowsGroup);
    const arrows = this.state?.arrows ?? [];
    for (const arrow of arrows) {
      const color = ARROW_COLORS[arrow.variant];
      const arrowGroup = createArrowMesh(arrow.from, arrow.to, color, 0.16, 0.9, 0.055, 0.26);
      this.arrowsGroup.add(arrowGroup);
    }
  }

  private rebuildAnchors(): void {
    this.anchorDefs = [];
    const st = this.state;
    if (!st) return;

    const occupiedTargets = new Set<string>();
    for (const move of st.suggestions) {
      const pos = squareToWorld(move.to);
      const y = move.isPrimary ? 0.62 : 0.48;
      this.anchorDefs.push({
        id: `road:${move.uci}`,
        pos: new THREE.Vector3(pos.x, y, pos.z),
      });
      occupiedTargets.add(move.to);
    }

    for (const hl of st.highlights) {
      if (!hl.label || occupiedTargets.has(hl.square)) continue;
      const pos = squareToWorld(hl.square);
      this.anchorDefs.push({
        id: `hl:${hl.square}`,
        pos: new THREE.Vector3(pos.x, 0.55, pos.z),
      });
    }

    for (let i = 0; i < st.ghosts.length; i++) {
      const ghost = st.ghosts[i];
      if (!ghost.label) continue;
      const pos = squareToWorld(ghost.to);
      this.anchorDefs.push({
        id: `ghost:${ghost.id ?? i}`,
        pos: new THREE.Vector3(pos.x, 0.95, pos.z),
      });
    }
  }

  private handlePointerDown = (e: PointerEvent): void => {
    // A second finger is always a camera gesture, never a second piece.
    if (e.button !== 0 || !e.isPrimary) return;
    const sq = this.state?.interactive ? this.pickSquare(e) : null;
    const grabbed = sq !== null && this.isMovablePiece(sq);
    this.press = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      square: sq,
      grabbed,
      wasSelected: sq !== null && sq === this.selectedSq,
      dragging: false,
    };
    if (!grabbed) return;

    // This listener runs before OrbitControls sees the event, so the camera stays put.
    this.controls.enabled = false;
    this.renderer.domElement.setPointerCapture(e.pointerId);
    this.select(sq);
    this.setCursor('grabbing');
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const press = this.press;
    if (!press) {
      if (e.pointerType !== 'touch') this.updateHoverCursor(e);
      return;
    }
    if (e.pointerId !== press.pointerId || !press.grabbed || !press.square) return;

    const mesh = this.pieceMeshes.get(press.square);
    if (!mesh) return;
    if (!press.dragging) {
      if (Math.hypot(e.clientX - press.startX, e.clientY - press.startY) < DRAG_THRESHOLD_PX) {
        return;
      }
      press.dragging = true;
      this.pieceAnims = this.pieceAnims.filter((a) => a.mesh !== mesh);
    }

    const point = this.boardPoint(e);
    if (point) mesh.position.set(point.x, DRAG_LIFT, point.z);

    const target = this.pickDropSquare(e, press.square);
    this.dropMarker.visible = target !== null && this.legalTargets.has(target);
    if (target && this.dropMarker.visible) {
      const { x, z } = squareToWorld(target);
      this.dropMarker.position.set(x, 0.018, z);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const press = this.press;
    if (!press || e.pointerId !== press.pointerId) return;

    if (press.dragging && press.square) {
      const from = press.square;
      const target = this.pickDropSquare(e, from);
      const legal = target !== null && this.legalTargets.has(target);
      const dropPos = this.pieceMeshes.get(from)?.position.clone();
      // Head home first: a move the lesson rejects leaves the position unchanged.
      // An accepted move replaces this animation from syncPieces.
      this.endPress();
      if (target !== from) this.select(null);
      if (legal && target) {
        this.lastDrop = dropPos ? { from, to: target, pos: dropPos } : null;
        this.callbacks.onUserMove(from, target);
      }
      this.updateHoverCursor(e);
      return;
    }

    this.endPress();
    if (!this.state?.interactive) return;
    // Disambiguate tap/click vs orbit drag
    if (Math.hypot(e.clientX - press.startX, e.clientY - press.startY) >= DRAG_THRESHOLD_PX) {
      return;
    }

    if (press.grabbed) {
      // Pressing already selected the piece; a second tap puts it back down.
      if (press.wasSelected) this.select(null);
    } else {
      const from = this.selectedSq;
      const to = press.square;
      const legal = from !== null && to !== null && this.legalTargets.has(to);
      this.select(null);
      if (legal && from && to) this.callbacks.onUserMove(from, to);
    }
    this.updateHoverCursor(e);
  };

  private handlePointerCancel = (e: PointerEvent): void => {
    if (this.press?.pointerId !== e.pointerId) return;
    this.endPress();
    this.setCursor('');
  };

  /** Releases the pointer and sends a piece that was being dragged back to its square. */
  private endPress(instant = false): void {
    const press = this.press;
    if (!press) return;
    this.press = null;
    this.controls.enabled = true;
    this.dropMarker.visible = false;
    if (this.renderer.domElement.hasPointerCapture(press.pointerId)) {
      this.renderer.domElement.releasePointerCapture(press.pointerId);
    }

    const mesh = press.dragging && press.square ? this.pieceMeshes.get(press.square) : undefined;
    if (!mesh || !press.square) return;
    const { x, z } = squareToWorld(press.square);
    const home = new THREE.Vector3(x, 0, z);
    if (instant || this.reducedMotion) {
      mesh.position.copy(home);
      return;
    }
    this.pieceAnims.push({
      mesh,
      from: mesh.position.clone(),
      to: home,
      arcHeight: 0,
      startTime: performance.now(),
      durationMs: 200,
    });
  }

  private select(sq: string | null): void {
    const changed = sq !== this.selectedSq;
    this.selectedSq = sq;
    this.legalTargets.clear();
    if (sq && this.state) {
      const moves = new Chess(this.state.fen).moves({ square: sq as Square, verbose: true });
      for (const m of moves) this.legalTargets.set(m.to, Boolean(m.captured));
    }
    this.rebuildSelectionVisuals();
    if (changed) this.callbacks.onSelectionChange?.(sq);
  }

  /** True when the square holds a piece of the side to move. */
  private isMovablePiece(sq: string): boolean {
    const piece = this.pieceMeshes.get(sq)?.userData.piece as PieceCode | undefined;
    return piece !== undefined && piece[0] === this.currentFen.split(' ')[1];
  }

  private aimRay(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
  }

  private boardPoint(e: PointerEvent): THREE.Vector3 | null {
    this.aimRay(e);
    return this.raycaster.ray.intersectPlane(BOARD_PLANE, new THREE.Vector3());
  }

  /** The square of the piece under the pointer, or the bare square there. */
  private pickSquare(e: PointerEvent, ignoreSq?: string): string | null {
    this.aimRay(e);
    const pieces: THREE.Object3D[] = [];
    for (const [sq, mesh] of this.pieceMeshes) if (sq !== ignoreSq) pieces.push(mesh);
    let obj: THREE.Object3D | null =
      this.raycaster.intersectObjects(pieces, true)[0]?.object ?? null;
    while (obj && !obj.userData.square) obj = obj.parent;
    if (obj) return obj.userData.square as string;
    return this.pickBareSquare();
  }

  private pickBareSquare(): string | null {
    const hit = this.raycaster.intersectObjects(this.boardHitMeshes, false)[0];
    return (hit?.object.userData.square as string | undefined) ?? null;
  }

  /**
   * Where a dragged piece would land. Aiming at a capturable piece counts as its square,
   * but any other piece standing in the way is looked through to the square behind it.
   */
  private pickDropSquare(e: PointerEvent, from: string): string | null {
    const sq = this.pickSquare(e, from);
    return sq && this.legalTargets.get(sq) ? sq : this.pickBareSquare();
  }

  private updateHoverCursor(e: PointerEvent): void {
    const sq = this.state?.interactive ? this.pickSquare(e) : null;
    if (sq && this.legalTargets.has(sq)) this.setCursor('pointer');
    else this.setCursor(sq && this.isMovablePiece(sq) ? 'grab' : '');
  }

  private setCursor(cursor: string): void {
    this.renderer.domElement.style.cursor = cursor;
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(200, this.container.clientWidth);
    const height = Math.max(200, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private animate(now: number): void {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    // Camera tween
    if (this.cameraTween) {
      const tw = this.cameraTween;
      const t = Math.min(1, (now - tw.startTime) / tw.durationMs);
      const e = easeOutCubic(t);
      const sph = new THREE.Spherical(
        THREE.MathUtils.lerp(tw.fromSpherical.radius, tw.toSpherical.radius, e),
        THREE.MathUtils.lerp(tw.fromSpherical.phi, tw.toSpherical.phi, e),
        THREE.MathUtils.lerp(tw.fromSpherical.theta, tw.toSpherical.theta, e)
      );
      const target = new THREE.Vector3().lerpVectors(tw.fromTarget, tw.toTarget, e);
      this.controls.target.copy(target);
      this.camera.position.setFromSpherical(sph).add(target);
      if (t >= 1) this.cameraTween = null;
    }

    this.controls.update();

    // Emit live compass azimuth angle
    if (this.callbacks.onCompassAngle) {
      const az = this.controls.getAzimuthalAngle();
      if (Number.isNaN(this.lastCompassRad) || Math.abs(az - this.lastCompassRad) > 0.005) {
        this.lastCompassRad = az;
        this.callbacks.onCompassAngle(az);
      }
    }

    // Active piece parabolic arc move animations
    if (this.pieceAnims.length > 0) {
      const remaining: PieceAnim[] = [];
      for (const anim of this.pieceAnims) {
        const t = Math.min(1, (now - anim.startTime) / anim.durationMs);
        const e = easeOutCubic(t);
        anim.mesh.position.lerpVectors(anim.from, anim.to, e);
        anim.mesh.position.y += Math.sin(t * Math.PI) * anim.arcHeight;
        if (t < 1) remaining.push(anim);
        else anim.mesh.position.copy(anim.to);
      }
      this.pieceAnims = remaining;
    }

    // Capture lift + shrink fade-out animations
    if (this.captureAnims.length > 0) {
      const remaining: CaptureAnim[] = [];
      for (const cap of this.captureAnims) {
        const t = Math.min(1, (now - cap.startTime) / cap.durationMs);
        const e = easeOutCubic(t);
        cap.mesh.position.y = cap.startY + e * 0.65;
        const scale = Math.max(0.01, 1 - e);
        cap.mesh.scale.setScalar(scale);
        if (t < 1) {
          remaining.push(cap);
        } else {
          this.piecesGroup.remove(cap.mesh);
        }
      }
      this.captureAnims = remaining;
    }

    // Gentle breathing pulse on primary road ring and highlight pulse rings
    if (!this.reducedMotion) {
      const pulse = 1 + Math.sin(now * 0.0042) * 0.065;
      const alphaPulse = 0.8 + Math.sin(now * 0.0042) * 0.16;
      for (const ring of this.primaryPulseMeshes) {
        ring.scale.set(pulse, pulse, 1);
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.min(1, alphaPulse);
      }
      for (const ring of this.highlightPulseMeshes) {
        ring.scale.set(pulse, pulse, 1);
      }
    }

    this.renderer.render(this.scene, this.camera);

    // Project 3D pill anchor positions to 2D container pixels (zero React re-render per frame)
    if (this.callbacks.onProjectAnchors && this.anchorDefs.length > 0) {
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      const projected: ProjectedAnchor[] = [];
      const temp = new THREE.Vector3();
      for (const def of this.anchorDefs) {
        temp.copy(def.pos).project(this.camera);
        const visible = temp.z > -1 && temp.z < 1;
        projected.push({
          id: def.id,
          x: (temp.x * 0.5 + 0.5) * w,
          y: (-temp.y * 0.5 + 0.5) * h,
          visible,
        });
      }
      this.callbacks.onProjectAnchors(projected);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown, true);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointercancel', this.handlePointerCancel);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    this.controls.dispose();
    this.dropMarker.geometry.dispose();
    this.dropMarker.material.dispose();
    disposeGroupContents(this.selectionGroup);
    disposeGroupContents(this.roadsGroup);
    disposeGroupContents(this.arrowsGroup);
    disposeGroupContents(this.highlightsGroup);
    disposeGroupContents(this.ghostsGroup);
    disposeGroupContents(this.dimGroup);
    this.clearAllPieces();
    this.pieceResources.dispose();
    for (const tex of this.disposableTextures) tex.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
