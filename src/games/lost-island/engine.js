import * as THREE from "three";
import {
  createBuildingMesh,
  createIslandWorld,
  animateCharacter,
  terrainHeight,
  updateEnvironment,
  updateWildlife,
} from "./world.js";
import { IslandAudio } from "./audio.js";
import { SaveManager } from "./save.js";
import {
  BUILDINGS,
  DEFAULT_INVENTORY,
  DEFAULT_SETTINGS,
  ITEMS,
  LOCATIONS,
  MISSIONS,
  RECIPES,
  formatTime,
  freshMissionProgress,
} from "./data.js";

const START = { x: 0, z: 82 };
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const distance2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const copy = (value) => JSON.parse(JSON.stringify(value));

function makeAirplane() {
  const group = new THREE.Group();
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: "#d6d8c9", roughness: 0.55, metalness: 0.25 });
  const darkMaterial = new THREE.MeshStandardMaterial({ color: "#344e55", roughness: 0.5, metalness: 0.35 });
  const stripeMaterial = new THREE.MeshStandardMaterial({ color: "#c66c48", roughness: 0.7 });
  const add = (geometry, mat, position, rotation) => {
    const object = new THREE.Mesh(geometry, mat);
    object.position.set(...position);
    if (rotation) object.rotation.set(...rotation);
    object.castShadow = true;
    group.add(object);
    return object;
  };
  add(new THREE.CylinderGeometry(1.1, 1.35, 15, 12), bodyMaterial, [0, 0, 0], [0, 0, Math.PI / 2]);
  add(new THREE.ConeGeometry(1.1, 3.5, 12), bodyMaterial, [-9, 0, 0], [0, 0, -Math.PI / 2]);
  add(new THREE.BoxGeometry(3.2, 0.18, 17), bodyMaterial, [0, 0.2, 0]);
  add(new THREE.BoxGeometry(0.2, 3.8, 3.2), bodyMaterial, [6.8, 1.8, 0]);
  add(new THREE.BoxGeometry(10, 0.15, 0.2), stripeMaterial, [0, 0, -1.2]);
  for (const z of [-5.5, 5.5]) add(new THREE.CylinderGeometry(0.55, 0.7, 2.4, 10), darkMaterial, [1.5, -0.8, z], [Math.PI / 2, 0, 0]);
  for (let i = -4; i <= 4; i += 1) add(new THREE.BoxGeometry(0.55, 0.4, 0.08), darkMaterial, [i * 1.1, 0.35, -1.25]);
  return group;
}

function keyframe(keys, time) {
  if (time <= keys[0].t) return keys[0];
  for (let i = 0; i < keys.length - 1; i += 1) {
    const a = keys[i];
    const b = keys[i + 1];
    if (time <= b.t) {
      const amount = (time - a.t) / (b.t - a.t);
      const eased = amount * amount * (3 - 2 * amount);
      return {
        position: a.position.clone().lerp(b.position, eased),
        look: a.look.clone().lerp(b.look, eased),
      };
    }
  }
  return keys[keys.length - 1];
}

export class LostIslandEngine {
  constructor(canvas, onState = () => {}, onCommand = () => {}) {
    this.canvas = canvas;
    this.onState = onState;
    this.onCommand = onCommand;
    this.previousColorManagement = THREE.ColorManagement?.legacyMode;
    if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog("#9fb9ac", 75, 265);
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 700);
    this.world = createIslandWorld(this.scene);
    this.airplane = makeAirplane();
    this.scene.add(this.airplane);
    this.state = this.createInitialState();
    this.audio = new IslandAudio(this.state.settings);
    this.phase = "menu";
    this.uiOpen = false;
    this.playerPosition = new THREE.Vector3(START.x, terrainHeight(START.x, START.z), START.z);
    this.playerVelocityY = 0;
    this.playerOnGround = true;
    this.playerCrouching = false;
    this.playerSwimming = false;
    this.playerHeading = 0;
    this.cameraYaw = 0;
    this.cameraPitch = 0.48;
    this.cameraMode = "third";
    this.keys = {};
    this.touchMove = { x: 0, y: 0 };
    this.touchSprint = false;
    this.jumpRequested = false;
    this.attackTimer = 0;
    this.attackCooldown = 0;
    this.stepTimer = 0;
    this.fireTimer = 0;
    this.birdTimer = 4;
    this.interaction = null;
    this.interactionTimer = 0;
    this.discoveryTimer = 0;
    this.emitTimer = 0;
    this.saveTimer = 0;
    this.weatherTimer = 70;
    this.elapsed = 0;
    this._clock = new THREE.Clock();
    this.menuTime = 0;
    this.cinematicTime = 0;
    this.cinematicCrash = false;
    this.toast = null;
    this.toastUntil = 0;
    this.placement = null;
    this.ghost = null;
    this.buildingMeshes = new Map();
    this.fps = 60;
    this.frameCounter = 0;
    this.fpsTime = 0;
    this.adaptiveScale = 1;
    this.adaptiveTimer = 0;
    this.disposed = false;
    this.hasSave = SaveManager.hasSave();
    this.world.character.position.copy(this.playerPosition);
    this.world.character.rotation.y = this.playerHeading;
    this.bindEvents();
    this.resize();
    this.applyQuality();
    this.updateCamera(0, true);
    this.emit();
    this.animate = this.animate.bind(this);
    this.animationFrame = requestAnimationFrame(this.animate);
  }

  createInitialState() {
    return {
      day: 1,
      time: 8.5,
      weather: "Clear",
      health: 100,
      hunger: 86,
      thirst: 82,
      stamina: 100,
      energy: 100,
      inventory: { ...DEFAULT_INVENTORY },
      gathered: { wood: 0, stone: 0, leaves: 0, rawFood: 0, scrap: 0 },
      storage: {},
      discovered: ["beach"],
      clues: 0,
      clueFlags: {},
      buildings: [],
      missionIndex: 0,
      missionProgress: freshMissionProgress(),
      completedMissions: [],
      settings: { ...DEFAULT_SETTINGS },
      player: { x: START.x, y: terrainHeight(START.x, START.z), z: START.z },
      cameraMode: "third",
      waypoint: null,
      wreckSearched: false,
      survivorTalked: false,
      beaconRepaired: false,
    };
  }

  bindEvents() {
    this.onKeyDown = (event) => {
      const tag = event.target?.tagName;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
      this.keys[event.code] = true;
      if (this.phase !== "playing" || this.uiOpen) return;
      if (["Space", "KeyE", "KeyF", "KeyC", "KeyV", "KeyQ", "KeyR"].includes(event.code)) event.preventDefault();
      if (event.code === "Space") this.jump();
      if (event.code === "KeyE") this.interact();
      if (event.code === "KeyF") this.attack();
      if (event.code === "KeyC") this.toggleCrouch();
      if (event.code === "KeyV") this.toggleCamera();
      if (event.code === "KeyQ") this.rotatePlacement(-1);
      if (event.code === "KeyR") this.rotatePlacement(1);
    };
    this.onKeyUp = (event) => { this.keys[event.code] = false; };
    this.onResize = () => this.resize();
    this.onVisibility = () => {
      if (document.hidden && this.phase === "playing") {
        this.saveGame(false);
        this.setPaused(true);
      }
    };
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("resize", this.onResize);
    document.addEventListener("visibilitychange", this.onVisibility);
    if (window.ResizeObserver) {
      this.resizeObserver = new ResizeObserver(this.onResize);
      this.resizeObserver.observe(this.canvas.parentElement || this.canvas);
    }
  }

  resize() {
    const parent = this.canvas.parentElement;
    const width = Math.max(1, parent?.clientWidth || window.innerWidth);
    const height = Math.max(1, parent?.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  applyQuality() {
    const quality = this.state.settings.quality;
    const baseRatio = quality === "low" ? 0.75 : quality === "high" ? Math.min(window.devicePixelRatio || 1, 2) : Math.min(window.devicePixelRatio || 1, 1.35);
    const ratio = Math.max(0.6, baseRatio * this.adaptiveScale);
    this.renderer.setPixelRatio(ratio);
    this.renderer.shadowMap.enabled = quality !== "low";
    this.world.sun.castShadow = quality !== "low";
    const shadowSize = quality === "high" ? 1024 : 512;
    if (this.world.sun.shadow.mapSize.x !== shadowSize) {
      this.world.sun.shadow.mapSize.set(shadowSize, shadowSize);
      if (this.world.sun.shadow.map) {
        this.world.sun.shadow.map.dispose();
        this.world.sun.shadow.map = null;
      }
    }
    const [trunks, canopies, palmTrunks, fronds, grass, rocks] = this.world.vegetation.children;
    const low = quality === "low";
    if (trunks && canopies) {
      trunks.count = Math.floor((trunks.userData.maxCount || trunks.count) * (low ? 0.58 : 1));
      canopies.count = Math.floor((canopies.userData.maxCount || canopies.count) * (low ? 0.58 : 1));
    }
    if (palmTrunks) palmTrunks.count = palmTrunks.userData.maxCount || palmTrunks.count;
    if (fronds) fronds.count = fronds.userData.maxCount || fronds.count;
    if (grass) grass.visible = !low;
    if (rocks) rocks.count = Math.floor((rocks.userData.maxCount || rocks.count) * (low ? 0.65 : 1));
    this.resize();
  }

  emit() {
    if (this.disposed) return;
    const current = MISSIONS[this.state.missionIndex] || null;
    const mission = current ? {
      ...current,
      objectives: current.objectives.map((objective) => ({
        ...objective,
        current: this.state.missionProgress[current.id]?.[objective.id] || 0,
      })),
    } : null;
    const snapshot = {
      phase: this.phase,
      day: this.state.day,
      time: this.state.time,
      timeLabel: formatTime(this.state.time),
      weather: this.state.weather,
      health: this.state.health,
      hunger: this.state.hunger,
      thirst: this.state.thirst,
      stamina: this.state.stamina,
      energy: this.state.energy,
      inventory: copy(this.state.inventory),
      storage: copy(this.state.storage),
      gathered: copy(this.state.gathered),
      discovered: [...this.state.discovered],
      clues: this.state.clues,
      buildings: copy(this.state.buildings),
      missionIndex: this.state.missionIndex,
      mission,
      missions: MISSIONS.map((item, index) => ({
        ...item,
        status: this.state.completedMissions.includes(item.id) ? "complete" : index === this.state.missionIndex ? "active" : index < this.state.missionIndex ? "complete" : "locked",
        objectives: item.objectives.map((objective) => ({ ...objective, current: this.state.missionProgress[item.id]?.[objective.id] || 0 })),
      })),
      completedMissions: [...this.state.completedMissions],
      settings: copy(this.state.settings),
      player: { x: this.playerPosition.x, y: this.playerPosition.y, z: this.playerPosition.z },
      cameraMode: this.cameraMode,
      interaction: this.interaction,
      placement: this.placement ? { type: this.placement.type, rotation: this.placement.rotation } : null,
      toast: this.toast && this.elapsed < this.toastUntil ? this.toast : null,
      cinematicTime: this.cinematicTime,
      cinematicCaption: this.cinematicCaption || "Flight 217 · Somewhere above the Pacific",
      hasSave: this.hasSave,
      fps: Math.round(this.fps),
      waypoint: this.state.waypoint,
      wreckSearched: this.state.wreckSearched,
      survivorTalked: this.state.survivorTalked,
      beaconRepaired: this.state.beaconRepaired,
    };
    this.onState(snapshot);
  }

  showToast(text, tone = "info") {
    this.toast = { id: Date.now() + Math.random(), text, tone };
    this.toastUntil = this.elapsed + 3.4;
    this.emit();
  }

  startNewGame() {
    this.audio.unlock();
    this.audio.startEngine();
    this.clearBuildings();
    this.cancelPlacement();
    this.state = this.createInitialState();
    this.audio.updateSettings(this.state.settings);
    this.playerPosition.set(START.x, terrainHeight(START.x, START.z), START.z);
    this.playerVelocityY = 0;
    this.playerOnGround = true;
    this.playerCrouching = false;
    this.playerSwimming = false;
    this.playerHeading = 0;
    this.cameraYaw = 0;
    this.cameraMode = "third";
    this.state.cameraMode = "third";
    this.world.character.position.copy(this.playerPosition);
    this.world.character.visible = true;
    this.world.resources.forEach((resource) => { resource.active = true; resource.object.visible = true; resource.respawn = 0; });
    this.world.wildlife.forEach((animal) => { animal.group.visible = true; });
    this.world.survivor.visible = true;
    this.airplane.visible = true;
    this.phase = "cinematic";
    this.uiOpen = false;
    this.touchSprint = false;
    this.touchMove = { x: 0, y: 0 };
    this.cinematicTime = 0;
    this.cinematicCrash = false;
    this.cinematicCaption = "Flight 217 · Somewhere above the Pacific";
    this.toast = null;
    this.interaction = null;
    this.emit();
  }

  skipCinematic() {
    if (this.phase !== "cinematic") return;
    this.airplane.visible = false;
    this.beginPlaying();
    this.showToast("You wake on Wreckage Beach. Find a way to survive.", "mission");
  }

  beginPlaying() {
    this.audio.stopEngine();
    this.phase = "playing";
    this.uiOpen = false;
    this.airplane.visible = false;
    this.playerPosition.set(START.x, terrainHeight(START.x, START.z), START.z);
    this.world.character.position.copy(this.playerPosition);
    this.world.character.visible = this.cameraMode === "third";
    this.cameraYaw = 0;
    this.updateCamera(0, true);
    this.saveGame(false);
    this.emit();
  }

  continueGame() {
    this.audio.stopEngine();
    const saved = SaveManager.read();
    if (!saved) {
      this.showToast("No expedition save was found.", "warning");
      return;
    }
    this.audio.unlock();
    this.loadState(saved);
    this.phase = "playing";
    this.uiOpen = false;
    this.airplane.visible = false;
    this.showToast("Expedition restored. Welcome back.", "mission");
    this.emit();
  }

  loadState(saved) {
    const fresh = this.createInitialState();
    this.state = {
      ...fresh,
      ...saved,
      inventory: { ...fresh.inventory, ...(saved.inventory || {}) },
      gathered: { ...fresh.gathered, ...(saved.gathered || {}) },
      storage: { ...(saved.storage || {}) },
      settings: { ...fresh.settings, ...(saved.settings || {}) },
      missionProgress: { ...fresh.missionProgress, ...(saved.missionProgress || {}) },
      discovered: Array.isArray(saved.discovered) ? saved.discovered : fresh.discovered,
      buildings: Array.isArray(saved.buildings) ? saved.buildings : [],
      completedMissions: Array.isArray(saved.completedMissions) ? saved.completedMissions : [],
      clueFlags: saved.clueFlags || {},
    };
    const player = saved.player || fresh.player;
    this.playerPosition.set(player.x ?? START.x, player.y ?? terrainHeight(player.x || START.x, player.z || START.z), player.z ?? START.z);
    this.playerPosition.y = terrainHeight(this.playerPosition.x, this.playerPosition.z);
    this.playerVelocityY = 0;
    this.playerOnGround = true;
    this.playerCrouching = false;
    this.playerSwimming = false;
    this.touchMove = { x: 0, y: 0 };
    this.touchSprint = false;
    this.cameraYaw = 0;
    this.cameraMode = saved.cameraMode === "first" ? "first" : "third";
    this.state.cameraMode = this.cameraMode;
    this.world.character.position.copy(this.playerPosition);
    this.world.character.visible = this.cameraMode === "third";
    this.world.resources.forEach((resource) => { resource.active = true; resource.object.visible = true; });
    this.rebuildBuildings();
    this.audio.updateSettings(this.state.settings);
    this.applyQuality();
    this.updateCamera(0, true);
  }

  serialize() {
    return {
      ...copy(this.state),
      player: { x: this.playerPosition.x, y: this.playerPosition.y, z: this.playerPosition.z },
      cameraMode: this.cameraMode,
    };
  }

  saveGame(notify = true) {
    if (!["playing", "paused", "victory"].includes(this.phase)) {
      if (notify) this.showToast("Start an expedition before saving progress.", "warning");
      return false;
    }
    const saved = SaveManager.write(this.serialize());
    this.hasSave = saved;
    if (notify) this.showToast(saved ? "Expedition saved on this device." : "Saving is unavailable in this browser.", saved ? "success" : "warning");
    this.emit();
    return saved;
  }

  setPaused(paused) {
    if (paused && this.phase === "playing") {
      this.phase = "paused";
      this.uiOpen = false;
      this.keys = {};
      this.touchMove = { x: 0, y: 0 };
      this.touchSprint = false;
      this.saveGame(false);
    } else if (!paused && this.phase === "paused") {
      this.phase = "playing";
      this.audio.unlock();
    }
    this.emit();
  }

  returnToMenu() {
    if (this.phase === "playing" || this.phase === "paused") this.saveGame(false);
    this.phase = "menu";
    this.uiOpen = false;
    this.cancelPlacement();
    this.airplane.visible = true;
    this.menuTime = 0;
    this.emit();
  }

  setUIOpen(open) {
    this.uiOpen = Boolean(open);
    this.keys = {};
    this.touchMove = { x: 0, y: 0 };
    this.touchSprint = false;
    if (this.uiOpen && this.phase === "playing") this.saveGame(false);
    this.emit();
  }

  setMoveVector(x, y) {
    this.touchMove.x = clamp(Number(x) || 0, -1, 1);
    this.touchMove.y = clamp(Number(y) || 0, -1, 1);
  }

  setSprint(active) {
    this.touchSprint = Boolean(active);
  }

  rotateCamera(dx, dy) {
    if (this.phase !== "playing" || this.uiOpen) return;
    const sensitivity = this.state.settings.sensitivity;
    this.cameraYaw -= dx * 0.005 * sensitivity;
    this.cameraPitch = clamp(this.cameraPitch + dy * 0.003 * sensitivity, 0.12, 1.05);
  }

  toggleCamera() {
    if (this.phase !== "playing") return;
    this.cameraMode = this.cameraMode === "third" ? "first" : "third";
    this.state.cameraMode = this.cameraMode;
    this.world.character.visible = this.cameraMode === "third";
    this.showToast(this.cameraMode === "first" ? "First-person view" : "Third-person view");
    this.emit();
  }

  toggleCrouch() {
    if (this.phase !== "playing" || this.uiOpen) return;
    this.playerCrouching = !this.playerCrouching;
    this.showToast(this.playerCrouching ? "Crouched · quieter movement" : "Standing");
    this.emit();
  }

  jump() {
    if (this.phase !== "playing" || this.uiOpen || !this.playerOnGround || this.playerCrouching) return;
    this.playerVelocityY = 6.2;
    this.playerOnGround = false;
    this.audio.play("jump");
  }

  updateSettings(patch) {
    this.state.settings = { ...this.state.settings, ...patch };
    this.audio.updateSettings(this.state.settings);
    if (patch.quality) {
      this.adaptiveScale = 1;
      this.applyQuality();
    }
    this.emit();
  }

  setWaypoint(id) {
    this.state.waypoint = this.state.waypoint === id ? null : id;
    const location = LOCATIONS.find((item) => item.id === id);
    if (location && this.state.waypoint) this.showToast(`Waypoint set: ${location.name}`);
    this.emit();
  }

  getMoveInput() {
    let x = this.touchMove.x;
    let y = this.touchMove.y;
    if (this.keys.KeyW || this.keys.ArrowUp) y += 1;
    if (this.keys.KeyS || this.keys.ArrowDown) y -= 1;
    if (this.keys.KeyA || this.keys.ArrowLeft) x -= 1;
    if (this.keys.KeyD || this.keys.ArrowRight) x += 1;
    const length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    return { x, y, length: Math.min(1, length) };
  }

  updatePlaying(dt) {
    const state = this.state;
    const input = this.getMoveInput();
    const moving = input.length > 0.08;
    const sprinting = moving && (this.keys.ShiftLeft || this.keys.ShiftRight || this.touchSprint) && state.stamina > 1 && !this.playerCrouching;
    if (sprinting) state.stamina = Math.max(0, state.stamina - dt * 13);
    else state.stamina = Math.min(100, state.stamina + dt * (moving ? 5 : 10));
    state.hunger = Math.max(0, state.hunger - dt * 0.045);
    state.thirst = Math.max(0, state.thirst - dt * 0.065);
    state.energy = Math.max(0, state.energy - dt * 0.012);
    if (state.hunger <= 0 || state.thirst <= 0) state.health = Math.max(0, state.health - dt * 1.4);
    else if (state.hunger > 55 && state.thirst > 55 && state.energy > 35) state.health = Math.min(100, state.health + dt * 0.22);

    const forward = new THREE.Vector3(Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw));
    const right = new THREE.Vector3(Math.cos(this.cameraYaw), 0, Math.sin(this.cameraYaw));
    const direction = forward.multiplyScalar(input.y).add(right.multiplyScalar(input.x));
    if (direction.lengthSq() > 0) direction.normalize();
    const speed = this.playerSwimming ? 2.4 : this.playerCrouching ? 2.1 : sprinting ? 8.2 : 4.6;
    const nextX = this.playerPosition.x + direction.x * speed * input.length * dt;
    const nextZ = this.playerPosition.z + direction.z * speed * input.length * dt;
    const nextGround = terrainHeight(nextX, nextZ);
    const currentGround = terrainHeight(this.playerPosition.x, this.playerPosition.z);
    const radius = Math.hypot(nextX, nextZ);
    if (radius < 103 && !(nextGround - currentGround > 2.2 && this.playerOnGround)) {
      this.playerPosition.x = nextX;
      this.playerPosition.z = nextZ;
    }
    const ground = terrainHeight(this.playerPosition.x, this.playerPosition.z);
    this.playerSwimming = ground < -0.35 && this.playerPosition.y < 0.4;
    if (this.jumpRequested && this.playerOnGround && !this.playerSwimming) {
      this.playerVelocityY = 6.2;
      this.playerOnGround = false;
      this.audio.play("jump");
    }
    this.jumpRequested = false;
    if (!this.playerOnGround) this.playerVelocityY -= 17 * dt;
    this.playerPosition.y += this.playerVelocityY * dt;
    const walkableGround = this.playerSwimming ? -0.28 : ground;
    if (this.playerPosition.y <= walkableGround) {
      this.playerPosition.y = walkableGround;
      this.playerVelocityY = 0;
      this.playerOnGround = true;
    } else if (this.playerOnGround && this.playerPosition.y > ground + 0.35) {
      this.playerOnGround = false;
    }
    if (this.playerSwimming) {
      this.playerPosition.y = -0.28;
      this.playerOnGround = true;
      state.stamina = Math.max(0, state.stamina - dt * 2);
    }
    if (moving) this.playerHeading = Math.atan2(direction.x, -direction.z);
    this.world.character.position.copy(this.playerPosition);
    this.world.character.rotation.y = this.playerHeading;
    animateCharacter(this.world, dt, this.elapsed, {
      speed: moving ? speed * input.length : 0,
      airborne: !this.playerOnGround,
      crouching: this.playerCrouching,
      swimming: this.playerSwimming,
    });
    if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      this.world.character.userData.parts.rightArm.rotation.x = -1.4 + this.attackTimer * 2;
    }
    state.player = { x: this.playerPosition.x, y: this.playerPosition.y, z: this.playerPosition.z };
    this.stepTimer -= dt;
    if (moving && this.stepTimer <= 0) {
      if (this.playerSwimming) this.audio.playSpatial("splash", 0, 0.55);
      else if (this.playerOnGround) this.audio.playSpatial("footstep", 0, sprinting ? 0.65 : 0.42, ground < 1.5 ? "sand" : "grass");
      this.stepTimer = this.playerSwimming ? 0.65 : sprinting ? 0.25 : 0.43;
    }
    this.fireTimer -= dt;
    if (this.fireTimer <= 0) {
      this.fireTimer = 0.3;
      const fire = this.state.buildings.find((building) => building.type === "campfire" && distance2D(this.playerPosition, building) < 14);
      if (fire && Math.random() < 0.8) {
        const pan = clamp((fire.x - this.playerPosition.x) / 12, -1, 1);
        this.audio.playSpatial("fire", pan, 1 - distance2D(this.playerPosition, fire) / 16);
      }
    }
    this.birdTimer -= dt;
    if (this.birdTimer <= 0) {
      this.birdTimer = 5 + Math.random() * 7;
      const bird = this.world.wildlife.find((animal) => animal.type === "bird" && animal.group.visible && distance2D(this.playerPosition, animal.group.position) < 38);
      if (bird) this.audio.playSpatial("bird", clamp((bird.group.position.x - this.playerPosition.x) / 25, -1, 1), 1 - distance2D(this.playerPosition, bird.group.position) / 45);
    }
    state.time += dt * (24 / 600);
    if (state.time >= 24) {
      state.time -= 24;
      state.day += 1;
      this.showToast(`Day ${state.day} · The island is still here.`, "mission");
    }
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherTimer = 75 + Math.random() * 80;
      const roll = Math.random();
      state.weather = roll > 0.78 ? "Storm" : roll > 0.5 ? "Rain" : "Clear";
      this.showToast(state.weather === "Clear" ? "The clouds are breaking." : state.weather === "Rain" ? "Rain sweeps across the island." : "Thunderstorm approaching.", "weather");
      if (state.weather === "Storm") this.audio.play("thunder");
    }
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.interactionTimer -= dt;
    if (this.interactionTimer <= 0) {
      this.interactionTimer = 0.16;
      this.interaction = this.findInteraction();
    }
    this.discoveryTimer -= dt;
    if (this.discoveryTimer <= 0) {
      this.discoveryTimer = 0.5;
      this.checkDiscoveries();
    }
    this.updateResources(dt);
    this.saveTimer += dt;
    if (this.saveTimer > 15) {
      this.saveTimer = 0;
      this.saveGame(false);
    }
    if (state.health <= 0) {
      this.phase = "gameover";
      this.audio.play("hurt");
      this.emit();
    }
    this.updateCamera(dt);
  }

  updateCamera(dt, immediate = false) {
    if (this.phase === "menu") {
      this.menuTime += dt;
      const angle = this.menuTime * 0.045 + 0.4;
      const desired = new THREE.Vector3(Math.sin(angle) * 88, 34 + Math.sin(this.menuTime * 0.1) * 3, Math.cos(angle) * 88 + 12);
      this.camera.position.lerp(desired, immediate ? 1 : Math.min(1, dt * 2));
      this.camera.lookAt(0, 8, 0);
      return;
    }
    if (this.phase === "cinematic") {
      const t = this.cinematicTime;
      const cameraKeys = [
        { t: 0, position: new THREE.Vector3(68, 35, 108), look: new THREE.Vector3(-25, 26, -25) },
        { t: 3, position: new THREE.Vector3(42, 28, 82), look: new THREE.Vector3(-25, 24, -20) },
        { t: 6, position: new THREE.Vector3(28, 19, 91), look: new THREE.Vector3(-12, 10, 55) },
        { t: 8, position: new THREE.Vector3(-1, 13, 79), look: new THREE.Vector3(-12, 5, 60) },
        { t: 10, position: new THREE.Vector3(0, 5, 88), look: new THREE.Vector3(0, 2, 70) },
        { t: 12, position: new THREE.Vector3(0, 4, 88), look: new THREE.Vector3(0, 2, 70) },
      ];
      const frame = keyframe(cameraKeys, t);
      this.camera.position.copy(frame.position);
      this.camera.lookAt(frame.look);
      return;
    }
    const forward = new THREE.Vector3(Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw));
    if (this.cameraMode === "first") {
      const eye = this.playerPosition.clone().add(new THREE.Vector3(0, this.playerCrouching ? 1.15 : 1.65, 0)).add(forward.clone().multiplyScalar(0.25));
      this.camera.position.copy(eye);
      this.camera.lookAt(eye.clone().add(forward.multiplyScalar(10)).add(new THREE.Vector3(0, -0.12, 0)));
      return;
    }
    const distance = 7.2 + this.cameraPitch * 2.5;
    const desired = this.playerPosition.clone().add(new THREE.Vector3(-Math.sin(this.cameraYaw) * distance, 3.2 + this.cameraPitch * 5, Math.cos(this.cameraYaw) * distance));
    const cameraGround = terrainHeight(desired.x, desired.z) + 0.8;
    desired.y = Math.max(desired.y, cameraGround);
    if (immediate) this.camera.position.copy(desired);
    else this.camera.position.lerp(desired, Math.min(1, dt * 9));
    const look = this.playerPosition.clone().add(new THREE.Vector3(0, this.playerCrouching ? 0.8 : 1.25, 0)).add(forward.multiplyScalar(2.2));
    this.camera.lookAt(look);
  }

  updateCinematic(dt) {
    this.cinematicTime += dt;
    const t = this.cinematicTime;
    const planeKeys = [
      { t: 0, position: new THREE.Vector3(-105, 39, -85) },
      { t: 3, position: new THREE.Vector3(-38, 31, -25) },
      { t: 6, position: new THREE.Vector3(-18, 20, 28) },
      { t: 7.4, position: new THREE.Vector3(-12, 6, 60) },
    ];
    const planeFrame = keyframe(planeKeys.map((key) => ({ ...key, look: key.position })), Math.min(t, 7.4));
    this.airplane.position.copy(planeFrame.position);
    this.airplane.rotation.z = t > 5.5 ? (t - 5.5) * 0.18 : Math.sin(t) * 0.04;
    this.airplane.rotation.y = -0.5;
    if (t >= 7.4) this.airplane.visible = false;
    if (t >= 7.4 && !this.cinematicCrash) {
      this.cinematicCrash = true;
      this.audio.stopEngine();
      this.audio.play("crash");
    }
    this.cinematicCaption = t < 3 ? "Flight 217 · Somewhere above the Pacific" : t < 5.5 ? "An unexpected aircraft emergency" : t < 7.4 ? "Mayday, mayday — we are going down" : t < 9.5 ? "Impact. The island breaks the silence." : "You wake on an uncharted shore";
    if (t >= 12) this.beginPlaying();
    this.updateCamera(dt);
  }

  updateMenu(dt) {
    this.menuTime += dt;
    const angle = this.menuTime * 0.08;
    this.airplane.visible = true;
    this.airplane.position.set(Math.sin(angle) * 75 - 20, 34 + Math.sin(angle * 2) * 3, Math.cos(angle) * 65 - 25);
    this.airplane.rotation.y = -angle;
    this.airplane.rotation.z = 0;
    this.updateCamera(dt);
  }

  animate() {
    if (this.disposed) return;
    this.animationFrame = requestAnimationFrame(this.animate);
    const dt = Math.min(this._clock.getDelta() || 0.016, 1) || 0.016;
    this.elapsed += dt;
    this.frameCounter += 1;
    this.fpsTime += dt;
    if (this.fpsTime > 1) {
      this.fps = this.frameCounter / this.fpsTime;
      this.frameCounter = 0;
      this.fpsTime = 0;
    }
    this.adaptiveTimer += dt;
    if (this.adaptiveTimer > 4 && this.phase === "playing") {
      this.adaptiveTimer = 0;
      if (this.fps < 25 && this.adaptiveScale > 0.65) {
        this.adaptiveScale = Math.max(0.65, this.adaptiveScale - 0.12);
        this.applyQuality();
      } else if (this.fps < 18 && this.state.settings.quality !== "low") {
        this.state.settings.quality = "low";
        this.adaptiveScale = 1;
        this.applyQuality();
        this.showToast("Adaptive graphics · Low quality enabled for a smoother expedition", "info");
      } else if (this.fps > 55 && this.adaptiveScale < 1) {
        this.adaptiveScale = Math.min(1, this.adaptiveScale + 0.06);
        this.applyQuality();
      }
    }
    if (this.phase === "menu") this.updateMenu(dt);
    else if (this.phase === "cinematic") this.updateCinematic(dt);
    else if (this.phase === "playing" && !this.uiOpen) {
      let remaining = dt;
      while (remaining > 0 && this.phase === "playing" && !this.uiOpen) {
        const step = Math.min(remaining, 0.05);
        this.updatePlaying(step);
        remaining -= step;
      }
    } else if (this.phase === "playing") this.updateCamera(dt);
    this.updateBuildings(dt);
    if (this.placement) this.updatePlacementPosition();
    updateEnvironment(this.world, dt, this.elapsed, this.state, this.playerPosition);
    updateWildlife(this.world, dt, this.elapsed, this.phase === "menu" ? null : this.playerPosition);
    this.updateLighting();
    this.updateAirplaneMenuVisibility();
    if (this.toast && this.elapsed >= this.toastUntil) this.toast = null;
    this.emitTimer += dt;
    if (this.emitTimer > 0.22) {
      this.emitTimer = 0;
      this.emit();
    }
    this.audio.update(this.elapsed, this.state.weather, distance2D(this.playerPosition, { x: -28, z: 5 }) < 16);
    this.renderer.render(this.scene, this.camera);
  }

  updateLighting() {
    const time = this.state.time;
    const angle = ((time - 6) / 24) * Math.PI * 2;
    const sunHeight = Math.sin(angle);
    const day = clamp(sunHeight * 1.5 + 0.35, 0, 1);
    this.world.sun.position.set(Math.cos(angle) * 100, Math.max(8, sunHeight * 110), Math.sin(angle) * 80 - 35);
    this.world.sun.intensity = 0.12 + day * 1.15;
    this.world.hemisphere.intensity = 0.18 + day * 0.65;
    this.world.sun.color.set(sunHeight < 0.25 ? "#f2a36f" : "#fff0c7");
    const top = new THREE.Color("#101d31").lerp(new THREE.Color("#4c8fa5"), day);
    const bottom = new THREE.Color("#26333d").lerp(new THREE.Color("#d7d6ae"), day);
    this.world.sky.material.uniforms.uTop.value.copy(top);
    this.world.sky.material.uniforms.uBottom.value.copy(bottom);
    this.world.sky.material.uniforms.uSunDirection.value.copy(this.world.sun.position).normalize();
    this.world.sunDisc.position.copy(this.world.sun.position).multiplyScalar(1.8);
    this.world.sunDisc.visible = sunHeight > -0.15;
    this.scene.fog.color.copy(bottom).lerp(top, 0.35);
    this.scene.fog.near = this.state.weather === "Storm" ? 35 : 75;
    this.scene.fog.far = this.state.weather === "Storm" ? 155 : 265;
    this.renderer.toneMappingExposure = 0.55 + day * 0.35;
  }

  updateAirplaneMenuVisibility() {
    if (this.phase === "playing" || this.phase === "paused" || this.phase === "gameover" || this.phase === "victory") this.airplane.visible = false;
  }

  checkDiscoveries() {
    for (const location of LOCATIONS) {
      if (this.state.discovered.includes(location.id)) continue;
      if (distance2D(this.playerPosition, location) <= location.radius) this.discoverLocation(location.id);
    }
  }

  discoverLocation(id) {
    if (this.state.discovered.includes(id)) return;
    const location = LOCATIONS.find((item) => item.id === id);
    if (!location) return;
    this.state.discovered.push(id);
    this.recordProgress("discover", id, 1);
    this.showToast(`Discovered · ${location.name}`, "discovery");
    this.audio.play("mission");
    this.emit();
  }

  findInteraction() {
    const candidates = [];
    for (const resource of this.world.resources) {
      if (!resource.active) continue;
      const distance = distance2D(this.playerPosition, resource);
      if (distance < 3.4) candidates.push({ distance, label: `Gather ${resource.type === "leaves" ? "palm leaves" : resource.type}`, action: () => this.gather(resource) });
    }
    if (!this.state.survivorTalked && this.world.survivor && distance2D(this.playerPosition, this.world.survivor.position) < 4) candidates.push({ distance: 1.1, label: "Talk to Maya, surviving passenger", action: () => this.talkToSurvivor() });
    if (!this.state.wreckSearched && distance2D(this.playerPosition, { x: -12, z: 60 }) < 5) candidates.push({ distance: 1, label: "Search the airplane wreck", action: () => this.searchWreck() });
    if (distance2D(this.playerPosition, { x: -28, z: 5 }) < 10) candidates.push({ distance: 2, label: "Collect fresh water", action: () => this.collectWater(false) });
    if (distance2D(this.playerPosition, { x: 42, z: -30 }) < 5 && !this.state.clueFlags.cave) candidates.push({ distance: 1.5, label: "Inspect the cave markings", action: () => this.inspectClue("cave") });
    if (distance2D(this.playerPosition, { x: -43, z: -29 }) < 7 && !this.state.clueFlags.research) candidates.push({ distance: 1.5, label: "Access the station terminal", action: () => this.inspectClue("research") });
    if (distance2D(this.playerPosition, { x: 0, z: -49 }) < 7 && !this.state.clueFlags.monument) candidates.push({ distance: 1.5, label: "Examine the Island Heart", action: () => this.inspectClue("monument") });
    if (distance2D(this.playerPosition, { x: -43, z: -29 }) < 7 && !this.state.beaconRepaired) candidates.push({ distance: 1.2, label: this.state.clues >= 3 ? "Repair the rescue beacon" : "Inspect the rescue beacon", action: () => this.repairBeacon() });
    for (const building of this.state.buildings) {
      const distance = distance2D(this.playerPosition, building);
      if (distance > 3.5) continue;
      if (building.type === "campfire") candidates.push({ distance, label: "Cook raw food", action: () => this.cook() });
      if (["shelter", "improvedShelter"].includes(building.type)) candidates.push({ distance, label: "Sleep and restore energy", action: () => this.sleep() });
      if (building.type === "collector") candidates.push({ distance, label: "Collect water from collector", action: () => this.collectWater(true) });
      if (building.type === "storage") candidates.push({ distance, label: "Open base storage", action: () => this.onCommand("storage") });
    }
    candidates.sort((a, b) => a.distance - b.distance);
    return candidates[0] || null;
  }

  interact() {
    if (this.phase !== "playing" || this.uiOpen) return;
    const target = this.findInteraction();
    if (!target) {
      this.showToast("Move closer to a resource or point of interest.", "warning");
      return;
    }
    this.interaction = null;
    target.action();
  }

  gather(resource) {
    if (!resource.active) return;
    const toolBonus = this.state.inventory.axe > 0 ? 1 : 0;
    const amount = (resource.type === "wood" || resource.type === "stone" ? 2 : 2) + toolBonus;
    this.state.inventory[resource.type] = (this.state.inventory[resource.type] || 0) + amount;
    this.state.gathered[resource.type] = (this.state.gathered[resource.type] || 0) + amount;
    resource.active = false;
    resource.object.visible = false;
    resource.respawn = 55;
    this.recordProgress("gather", resource.type, amount);
    this.audio.play("gather");
    this.showToast(`+${amount} ${ITEMS[resource.type]?.short || resource.type}`, "success");
    this.emit();
  }

  updateBuildings(dt) {
    for (const object of this.buildingMeshes.values()) {
      if (object.userData.buildProgress >= 1) continue;
      object.userData.buildProgress = Math.min(1, (object.userData.buildProgress || 0) + dt * 2.4);
      const progress = object.userData.buildProgress;
      const eased = 1 - ((1 - progress) ** 3);
      object.scale.setScalar(0.05 + eased * 0.95);
    }
  }

  updateResources(dt) {
    for (const resource of this.world.resources) {
      if (resource.active) continue;
      resource.respawn -= dt;
      if (resource.respawn <= 0) {
        resource.active = true;
        resource.object.visible = true;
      }
    }
  }

  talkToSurvivor() {
    if (this.state.survivorTalked) return;
    this.state.survivorTalked = true;
    this.state.inventory.medical += 1;
    this.state.inventory.water += 1;
    this.recordProgress("talk", "survivor", 1);
    this.audio.play("mission");
    this.showToast("Maya: ‘I saw a light at the research station. Follow the inland trail.’", "discovery");
    this.emit();
  }

  searchWreck() {
    if (this.state.wreckSearched) return;
    this.state.wreckSearched = true;
    this.state.inventory.scrap += 3;
    this.state.inventory.medical += 1;
    this.state.inventory.rawFood += 1;
    this.state.gathered.scrap += 3;
    this.discoverLocation("crash");
    this.recordProgress("gather", "scrap", 3);
    this.audio.play("gather");
    this.showToast("Recovered aircraft scrap, a bandage, and raw food.", "success");
    this.emit();
  }

  collectWater(fromCollector = false) {
    if (!fromCollector && distance2D(this.playerPosition, { x: -28, z: 5 }) > 11) {
      this.showToast("Find the freshwater spring or build a collector.", "warning");
      return;
    }
    const amount = fromCollector ? 3 : 2;
    this.state.inventory.water += amount;
    this.recordProgress("collectWater", "water", amount);
    this.audio.play("water");
    this.showToast(`+${amount} fresh water`, "success");
    this.emit();
  }

  inspectClue(id) {
    if (this.state.clueFlags[id]) return;
    this.state.clueFlags[id] = true;
    this.state.clues += 1;
    const messages = {
      cave: "Cave marking recovered · A map etched into the stone.",
      research: "Station log recovered · 'The island is not on any chart.'",
      monument: "Island Heart recovered · The final coordinates are complete.",
    };
    this.recordProgress("clue", id, 1);
    this.recordProgress("clueCount", "clues", 1);
    this.audio.play("mission");
    this.showToast(messages[id] || "A clue recovered.", "discovery");
    this.emit();
  }

  repairBeacon() {
    if (this.state.beaconRepaired) return;
    if (this.state.clues < 3) {
      this.showToast(`The beacon needs 3 clue fragments. Recovered ${this.state.clues}/3.`, "warning");
      return;
    }
    this.state.beaconRepaired = true;
    this.recordProgress("escape", "beacon", 1);
    this.audio.play("mission");
    this.showToast("Rescue beacon online. A reply is coming through!", "mission");
    this.checkMissions();
    this.emit();
  }

  recordProgress(type, key, amount = 1) {
    for (const mission of MISSIONS) {
      for (const objective of mission.objectives) {
        if (objective.type !== type) continue;
        if (objective.key !== key && !(type === "clueCount" && key === "clues")) continue;
        const progress = this.state.missionProgress[mission.id];
        if (!progress) continue;
        progress[objective.id] = Math.min(objective.target, (progress[objective.id] || 0) + amount);
      }
    }
    this.checkMissions();
  }

  checkMissions() {
    let changed = false;
    while (this.state.missionIndex < MISSIONS.length) {
      const mission = MISSIONS[this.state.missionIndex];
      const progress = this.state.missionProgress[mission.id];
      const complete = mission.objectives.every((objective) => (progress[objective.id] || 0) >= objective.target);
      if (!complete) break;
      this.state.completedMissions.push(mission.id);
      for (const [item, amount] of Object.entries(mission.reward || {})) this.state.inventory[item] = (this.state.inventory[item] || 0) + amount;
      this.state.missionIndex += 1;
      changed = true;
      this.audio.play("mission");
      this.showToast(`Mission complete · ${mission.title}${mission.rewardLabel ? ` · ${mission.rewardLabel}` : ""}`, "mission");
      if (mission.id === "escape") this.phase = "victory";
    }
    if (changed) {
      if (["playing", "paused", "victory"].includes(this.phase)) this.saveGame(false);
      this.emit();
    }
  }

  attack() {
    if (this.phase !== "playing" || this.uiOpen || this.attackCooldown > 0) return;
    this.attackCooldown = 0.65;
    this.attackTimer = 0.35;
    let target = null;
    let targetDistance = 4;
    for (const animal of this.world.wildlife) {
      if (!animal.group.visible || ["bird", "fish"].includes(animal.type)) continue;
      const distance = distance2D(this.playerPosition, animal.group.position);
      if (distance < targetDistance) { target = animal; targetDistance = distance; }
    }
    if (target) {
      const amount = target.type === "deer" ? 2 : 1;
      this.state.inventory.rawFood += amount;
      this.state.gathered.rawFood += amount;
      target.group.visible = false;
      target.fleeing = 99;
      this.audio.play("gather");
      this.showToast(`+${amount} raw ${target.type} food · cook it at a campfire`, "success");
    } else {
      this.audio.play("click");
    }
    this.emit();
  }

  useItem(item) {
    if (this.phase !== "playing" || (this.state.inventory[item] || 0) <= 0) return;
    if (item === "food") {
      this.state.inventory.food -= 1;
      this.state.hunger = Math.min(100, this.state.hunger + 38);
      this.state.health = Math.min(100, this.state.health + 5);
      this.audio.play("eat");
      this.showToast("Cooked food · hunger restored", "success");
    } else if (item === "rawFood") {
      this.showToast("Raw food needs cooking at a campfire.", "warning");
      return;
    } else if (item === "water") {
      this.state.inventory.water -= 1;
      this.state.thirst = Math.min(100, this.state.thirst + 42);
      this.audio.play("water");
      this.showToast("Fresh water · thirst restored", "success");
    } else if (item === "medical") {
      this.state.inventory.medical -= 1;
      this.state.health = Math.min(100, this.state.health + 32);
      this.audio.play("eat");
      this.showToast("Bandage applied · health restored", "success");
    } else {
      return;
    }
    this.emit();
  }

  dropItem(item) {
    if ((this.state.inventory[item] || 0) <= 0 || ["axe"].includes(item)) return;
    this.state.inventory[item] -= 1;
    this.showToast(`${ITEMS[item]?.short || item} dropped`);
    this.emit();
  }

  craft(recipeId) {
    const recipe = RECIPES.find((item) => item.id === recipeId);
    if (!recipe || this.phase !== "playing") return;
    for (const [item, amount] of Object.entries(recipe.cost)) {
      if ((this.state.inventory[item] || 0) < amount) {
        this.showToast(`Need ${amount} ${ITEMS[item]?.short || item} to craft ${recipe.name}.`, "warning");
        return;
      }
    }
    for (const [item, amount] of Object.entries(recipe.cost)) this.state.inventory[item] -= amount;
    this.state.inventory[recipe.output] = (this.state.inventory[recipe.output] || 0) + recipe.quantity;
    this.recordProgress("craft", recipe.output, recipe.quantity);
    this.audio.play("craft");
    this.showToast(`Crafted · ${recipe.name}`, "success");
    this.emit();
  }

  beginPlacement(type) {
    if (this.phase !== "playing" || !BUILDINGS[type] || (this.state.inventory[type] || 0) <= 0) {
      this.showToast("Craft this building kit first.", "warning");
      return;
    }
    this.cancelPlacement();
    this.placement = { type, rotation: 0 };
    this.ghost = createBuildingMesh(type, true);
    this.world.root.add(this.ghost);
    this.uiOpen = false;
    this.updatePlacementPosition();
    this.showToast("Placement preview · Q/R rotate · confirm when ready", "info");
    this.emit();
  }

  updatePlacementPosition() {
    if (!this.placement || !this.ghost) return;
    const forward = new THREE.Vector3(Math.sin(this.playerHeading), 0, -Math.cos(this.playerHeading));
    const x = this.playerPosition.x + forward.x * 4;
    const z = this.playerPosition.z + forward.z * 4;
    this.ghost.position.set(x, terrainHeight(x, z), z);
    this.ghost.rotation.y = this.placement.rotation;
  }

  rotatePlacement(direction = 1) {
    if (!this.placement) return;
    this.placement.rotation += direction * Math.PI / 4;
    this.updatePlacementPosition();
    this.emit();
  }

  confirmPlacement() {
    if (!this.placement || !this.ghost) return;
    const { type, rotation } = this.placement;
    if ((this.state.inventory[type] || 0) <= 0) { this.cancelPlacement(); return; }
    const x = this.ghost.position.x;
    const z = this.ghost.position.z;
    if (Math.hypot(x, z) > 101 || terrainHeight(x, z) < -0.2) {
      this.showToast("Cannot build in deep water or beyond the island.", "warning");
      return;
    }
    this.state.inventory[type] -= 1;
    const building = { id: `${type}-${Date.now()}`, type, x, z, rotation };
    this.state.buildings.push(building);
    const object = createBuildingMesh(type, false);
    object.position.set(x, terrainHeight(x, z), z);
    object.rotation.y = rotation;
    object.scale.setScalar(0.05);
    object.userData.buildProgress = 0;
    this.world.root.add(object);
    this.buildingMeshes.set(building.id, object);
    this.recordProgress("build", type, 1);
    this.cancelPlacement();
    this.audio.play("build");
    this.showToast(`${BUILDINGS[type].name} constructed.`, "success");
    this.saveGame(false);
    this.emit();
  }

  cancelPlacement() {
    if (this.ghost) {
      this.world.root.remove(this.ghost);
      this.ghost = null;
    }
    this.placement = null;
  }

  cook() {
    const nearFire = this.state.buildings.some((building) => building.type === "campfire" && distance2D(this.playerPosition, building) < 4);
    if (!nearFire) { this.showToast("Stand near a campfire to cook.", "warning"); return; }
    if (this.state.inventory.rawFood <= 0) { this.showToast("No raw food to cook.", "warning"); return; }
    const amount = Math.min(3, this.state.inventory.rawFood);
    this.state.inventory.rawFood -= amount;
    this.state.inventory.food += amount;
    this.audio.play("eat");
    this.showToast(`Cooked ${amount} food at the campfire.`, "success");
    this.emit();
  }

  sleep() {
    const shelter = this.state.buildings.find((building) => ["shelter", "improvedShelter"].includes(building.type) && distance2D(this.playerPosition, building) < 4);
    if (!shelter) { this.showToast("Build a shelter before sleeping.", "warning"); return; }
    this.state.day += 1;
    this.state.time = 7;
    this.state.energy = 100;
    this.state.stamina = 100;
    this.state.health = Math.min(100, this.state.health + (shelter.type === "improvedShelter" ? 25 : 15));
    this.state.hunger = Math.max(0, this.state.hunger - 8);
    this.state.thirst = Math.max(0, this.state.thirst - 10);
    this.recordProgress("sleep", "shelter", 1);
    this.audio.play("mission");
    this.showToast(`Day ${this.state.day} · You wake rested.`, "mission");
    this.saveGame(false);
    this.emit();
  }

  storeItem(item) {
    const storage = this.state.buildings.find((building) => building.type === "storage" && distance2D(this.playerPosition, building) < 4);
    if (!storage || (this.state.inventory[item] || 0) <= 0) return;
    this.state.inventory[item] -= 1;
    this.state.storage[item] = (this.state.storage[item] || 0) + 1;
    this.emit();
  }

  retrieveItem(item) {
    if ((this.state.storage[item] || 0) <= 0) return;
    this.state.storage[item] -= 1;
    this.state.inventory[item] = (this.state.inventory[item] || 0) + 1;
    this.emit();
  }

  keepExploring() {
    if (this.phase !== "victory") return;
    this.phase = "playing";
    this.showToast("The rescue signal is active. The island is yours to explore.", "mission");
    this.emit();
  }

  respawn() {
    this.state.health = 75;
    this.state.hunger = Math.max(45, this.state.hunger);
    this.state.thirst = Math.max(45, this.state.thirst);
    this.state.stamina = 100;
    this.playerPosition.set(START.x, terrainHeight(START.x, START.z), START.z);
    this.playerVelocityY = 0;
    this.playerOnGround = true;
    this.playerCrouching = false;
    this.playerSwimming = false;
    this.cameraYaw = 0;
    this.world.character.position.copy(this.playerPosition);
    this.world.character.visible = this.cameraMode === "third";
    this.phase = "playing";
    this.updateCamera(0, true);
    this.showToast("You wake again at Wreckage Beach. Keep going.", "mission");
    this.saveGame(false);
    this.emit();
  }

  clearBuildings() {
    for (const object of this.buildingMeshes.values()) this.world.root.remove(object);
    this.buildingMeshes.clear();
  }

  rebuildBuildings() {
    this.clearBuildings();
    for (const building of this.state.buildings) {
      const object = createBuildingMesh(building.type, false);
      object.position.set(building.x, terrainHeight(building.x, building.z), building.z);
      object.rotation.y = building.rotation || 0;
      this.world.root.add(object);
      this.buildingMeshes.set(building.id, object);
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.animationFrame);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("resize", this.onResize);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.resizeObserver?.disconnect();
    this.scene.traverse((object) => {
      object.geometry?.dispose?.();
      if (object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((mat) => mat.dispose?.());
      }
    });
    if (THREE.ColorManagement && this.previousColorManagement !== undefined) THREE.ColorManagement.legacyMode = this.previousColorManagement;
    this.renderer.dispose();
    this.audio.stopEngine();
    this.audio.context?.close?.();
  }
}
