import { useEffect, useRef, useState } from "react";
import { LostIslandEngine } from "./lost-island/engine.js";
import { BUILDINGS, ITEMS, LOCATIONS, MISSIONS, RECIPES } from "./lost-island/data.js";
import "./lost-island.css";

const initialSnapshot = {
  phase: "menu", day: 1, time: 8.5, timeLabel: "08:30", weather: "Clear",
  health: 100, hunger: 86, thirst: 82, stamina: 100, energy: 100,
  inventory: {}, storage: {}, gathered: {}, discovered: ["beach"], clues: 0,
  buildings: [], missionIndex: 0, mission: MISSIONS[0], missions: MISSIONS,
  completedMissions: [], settings: { quality: "medium", sensitivity: 1, master: 0.7, music: 0.35, sfx: 0.8, touchLayout: "classic", controlScale: 1 },
  player: { x: 0, y: 0, z: 82 }, cameraMode: "third", interaction: null,
  placement: null, toast: null, cinematicTime: 0, cinematicCaption: "Flight 217 · Somewhere above the Pacific",
  hasSave: false, fps: 60, waypoint: null,
};

function Icon({ name, size = 18, className = "" }) {
  const paths = {
    play: <><path d="m8 5 11 7-11 7Z" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    chevron: <><path d="m9 5 7 7-7 7" /></>,
    map: <><path d="m3 6 5-2 8 3 5-2v14l-5 2-8-3-5 2Z" /><path d="M8 4v14M16 7v14" /></>,
    bag: <><path d="M5 8h14l-1 12H6Z" /><path d="M9 8V5a3 3 0 0 1 6 0v3" /></>,
    hammer: <><path d="m14 4 6 6-3 3-6-6Z" /><path d="m12 9-8 8 3 3 8-8" /></>,
    book: <><path d="M4 5a3 3 0 0 1 3-2h5v17H7a3 3 0 0 0-3 2Z" /><path d="M20 5a3 3 0 0 0-3-2h-5v17h5a3 3 0 0 1 3 2Z" /></>,
    pause: <><path d="M8 5v14M16 5v14" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.4 1a7 7 0 0 0-1.7-1L14.5 3h-5L9 6.1a7 7 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.5a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.4-1a7 7 0 0 0 1.7 1l.5 3.1h5l.5-3.1a7 7 0 0 0 1.7-1l2.4 1 2-3.4-2-1.5c.1-.3.1-.7.1-1Z" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    camera: <><path d="M4 7h4l2-3h4l2 3h4v13H4Z" /><circle cx="12" cy="13" r="4" /></>,
    heart: <><path d="M20.8 5.8a5.5 5.5 0 0 0-7.8 0L12 6.9l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 22l8.8-8.4a5.5 5.5 0 0 0 0-7.8Z" /></>,
    food: <><path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M16 3c-2 3-2 7 0 9h3V3Z" /><path d="M18 12v9" /></>,
    water: <><path d="M12 2S5 10 5 15a7 7 0 0 0 14 0c0-5-7-13-7-13Z" /><path d="M9 16c.5 1.5 1.5 2 3 2" /></>,
    bolt: <><path d="m13 2-9 12h7l-1 8 9-12h-7Z" /></>,
    jump: <><path d="M12 20V4M6 10l6-6 6 6" /><path d="M5 20h14" /></>,
    crouch: <><circle cx="12" cy="5" r="2" /><path d="m8 21 2-7-3-3 5-3 5 4 3 1M10 14l5 7" /></>,
    interact: <><path d="M8 12V6a2 2 0 0 1 4 0v5-7a2 2 0 0 1 4 0v7-4a2 2 0 0 1 4 0v7c0 5-3 7-7 7-3 0-5-2-7-5l-3-5a2 2 0 0 1 3-2l2 2" /></>,
    attack: <><path d="m5 19 4-4M14 4l6 6-8 8-6-6Z" /><path d="m12 6 6 6" /></>,
    compass: <><circle cx="12" cy="12" r="9" /><path d="m15 8-2 5-5 2 2-5Z" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
    volume: <><path d="M4 10v4h4l5 4V6l-5 4Z" /><path d="M16 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    minus: <><path d="M5 12h14" /></>,
    rotate: <><path d="M20 8a8 8 0 1 0 1 7" /><path d="M20 3v5h-5" /></>,
    save: <><path d="M5 3h12l3 3v15H4V3Z" /><path d="M8 3v6h8V3M8 21v-7h8v7" /></>,
    eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
    home: <><path d="m3 11 9-8 9 8" /><path d="M5 10v11h14V10M10 21v-7h4v7" /></>,
    box: <><path d="m4 7 8-4 8 4v10l-8 4-8-4Z" /><path d="m4 7 8 4 8-4M12 11v10" /></>,
  };
  return <svg className={`li-icon ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.compass}</svg>;
}

function IslandMark({ small = false }) {
  return <span className={`li-island-mark ${small ? "small" : ""}`} aria-hidden="true"><svg viewBox="0 0 40 40" fill="none"><path d="M5 27c5-2 8-8 13-8 4 0 5 5 9 5 3 0 5-2 8-4-1 8-5 13-13 13S7 33 5 27Z" fill="currentColor" opacity=".9"/><path d="M20 19V7m0 5-6-4m6 8 7-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><circle cx="30" cy="9" r="3" fill="currentColor" opacity=".65"/></svg></span>;
}

function MainMenu({ snapshot, onNew, onContinue, onPanel }) {
  return <div className="li-main-menu">
    <header className="li-menu-header">
      <div className="li-menu-brand"><IslandMark /><div><strong>LOST ISLAND</strong><span>SURVIVAL EXPEDITION</span></div></div>
      <div className="li-menu-header-right"><span className="li-status-dot" /> SINGLE PLAYER <span className="li-header-divider" /> FIELD BUILD 01</div>
    </header>
    <div className="li-menu-hero">
      <div className="li-hero-copy">
        <div className="li-eyebrow"><span /> AN OPEN-WORLD SURVIVAL ADVENTURE</div>
        <h1>LOST<br /><em>ISLAND</em></h1>
        <p className="li-hero-tagline">The plane is gone.<br />The island is not on any map.</p>
        <p className="li-hero-description">Crash-landed on an uncharted tropical island. Gather, build, and follow the island's secret to find your way home.</p>
        <div className="li-menu-actions">
          <button className="li-button li-button-primary li-button-large" onClick={onNew}><Icon name="play" size={17} /> BEGIN NEW EXPEDITION <Icon name="arrow" size={17} /></button>
          <button className="li-button li-button-secondary li-button-large" onClick={onContinue} disabled={!snapshot.hasSave}><Icon name="save" size={17} /> {snapshot.hasSave ? "CONTINUE EXPEDITION" : "NO SAVED EXPEDITION"}</button>
        </div>
        <div className="li-menu-note"><span className="li-status-dot" /> PROGRESS SAVED LOCALLY <span>·</span> NO DOWNLOAD REQUIRED</div>
      </div>
      <aside className="li-island-intel">
        <div className="li-intel-top"><span>ISLAND INTELLIGENCE</span><span className="li-intel-code">07 / UNCHARTED</span></div>
        <div className="li-intel-visual"><div className="li-intel-orbit" /><div className="li-intel-cross">+</div><div className="li-intel-coordinates">00° 00′ N<br />000° 00′ E</div><div className="li-intel-pulse" /></div>
        <div className="li-intel-row"><span>ENVIRONMENT</span><strong>Tropical / Unmapped</strong></div>
        <div className="li-intel-row"><span>CONDITIONS</span><strong>{snapshot.weather} · Day cycle active</strong></div>
        <div className="li-intel-row"><span>OBJECTIVE</span><strong>Survive. Discover. Escape.</strong></div>
        <div className="li-intel-features"><span><Icon name="compass" /> EXPLORE</span><span><Icon name="hammer" /> SURVIVE</span><span><Icon name="eye" /> UNCOVER</span></div>
      </aside>
    </div>
    <footer className="li-menu-footer">
      <nav className="li-menu-nav" aria-label="Main menu">
        <button onClick={onNew}>New Game</button><button onClick={onContinue} disabled={!snapshot.hasSave}>Continue</button><button onClick={() => onPanel("settings")}>Settings</button><button onClick={() => onPanel("controls")}>Controls</button><button onClick={() => onPanel("credits")}>Credits</button>
      </nav>
      <div className="li-menu-footer-right"><span>THREE.JS / WEBGL</span><a href="/browse">THREEUI LIBRARY <Icon name="arrow" size={13} /></a></div>
    </footer>
  </div>;
}

function Cinematic({ snapshot, onSkip }) {
  const title = snapshot.cinematicTime > 9.2;
  return <div className="li-cinematic">
    <div className="li-cinematic-bar top" /><div className="li-cinematic-bar bottom" />
    <button className="li-skip-button" onClick={onSkip}>SKIP INTRO <Icon name="arrow" size={15} /></button>
    <div className="li-cinematic-rec"><span className="li-status-dot" /> REC <span>FLIGHT 217</span></div>
    {title ? <div className="li-cinematic-title"><span>THE ISLAND IS WAITING</span><h2>LOST ISLAND</h2><p>YOUR SURVIVAL STORY BEGINS</p></div> : <div className="li-cinematic-caption"><span>FLIGHT RECORDER / 08:42</span><p>{snapshot.cinematicCaption}</p></div>}
    <div className="li-cinematic-progress"><span style={{ width: `${Math.min(100, snapshot.cinematicTime / 12 * 100)}%` }} /></div>
  </div>;
}

function StatBar({ icon, label, value, tone }) {
  return <div className={`li-stat li-stat-${tone}`}><div className="li-stat-label"><Icon name={icon} size={14} /><span>{label}</span><strong>{Math.round(value)}</strong></div><div className="li-stat-track"><span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div></div>;
}

function MiniMap({ snapshot, large = false }) {
  const discovered = snapshot.discovered || [];
  const player = snapshot.player || { x: 0, z: 82 };
  const toMap = (location) => ({ x: 100 + location.x * 0.60, y: 100 + location.z * 0.60 });
  const playerMap = { x: 100 + player.x * 0.60, y: 100 + player.z * 0.60 };
  return <div className={`li-minimap ${large ? "large" : ""}`}>
    <div className="li-minimap-head"><span><Icon name="map" size={13} /> ISLAND MAP</span><span>N</span></div>
    <svg viewBox="0 0 200 200" role="img" aria-label="Island mini map">
      <defs><radialGradient id={`li-fog-${large ? "large" : "mini"}`}><stop offset="0" stopColor="#b7d6b0" stopOpacity=".2"/><stop offset="1" stopColor="#102d2b" stopOpacity=".85"/></radialGradient></defs>
      <rect width="200" height="200" fill="#102c2d" />
      <path d="M100 10C134 12 165 35 174 69c8 32-4 62-19 88-14 24-34 38-58 35-28-3-51-22-60-49C26 112 29 77 45 49 58 27 78 12 100 10Z" fill="#52735a" stroke="#a4c298" strokeWidth="1" />
      <path d="M100 25c23 2 43 18 49 39 7 24-3 47-15 67-11 18-25 26-39 24-20-2-37-17-43-37-7-22-4-47 8-66 9-15 23-24 40-27Z" fill="none" stroke="#87a77a" strokeWidth=".7" opacity=".65" />
      <path d="M100 43c15 1 28 12 32 26 5 17-2 33-11 46-8 12-17 17-27 15-14-2-25-13-29-27-5-16-2-33 6-46 6-10 16-15 29-14Z" fill="none" stroke="#87a77a" strokeWidth=".7" opacity=".5" />
      <path d="M28 155c35 12 102 15 143-5" fill="none" stroke="#d4e5c5" strokeWidth="1" opacity=".5" />
      {LOCATIONS.map((location) => {
        const point = toMap(location); const known = discovered.includes(location.id);
        return <g key={location.id} className={known ? "known" : "unknown"}><circle cx={point.x} cy={point.y} r={known ? 3 : 2} fill={known ? "#d8ef9c" : "#78928a"} /><text x={point.x + 5} y={point.y + 2}>{known ? location.name.split(" ")[0] : "?"}</text></g>;
      })}
      {(snapshot.buildings || []).map((building) => { const point = toMap(building); return <rect key={building.id} x={point.x - 2} y={point.y - 2} width="4" height="4" fill={building.type === "campfire" ? "#f2a65a" : "#d9f99d"} stroke="#17352e" strokeWidth=".6" />; })}
      {snapshot.waypoint && (() => { const location = LOCATIONS.find((item) => item.id === snapshot.waypoint); if (!location) return null; const point = toMap(location); return <circle cx={point.x} cy={point.y} r="7" fill="none" stroke="#efffc0" strokeWidth="1" strokeDasharray="2 2" />; })()}
      <circle cx={playerMap.x} cy={playerMap.y} r="7" fill="#e8f7a6" opacity=".18" /><circle cx={playerMap.x} cy={playerMap.y} r="3.5" fill="#efffc0" stroke="#17352e" strokeWidth="1.5" />
      <path d={`M${playerMap.x} ${playerMap.y - 11}l-3 5h6Z`} fill="#efffc0" />
    </svg>
    <div className="li-minimap-foot"><span>{Math.round(player.x)}, {Math.round(player.z)}</span><span>{snapshot.waypoint ? "WAYPOINT ACTIVE" : "NO WAYPOINT"}</span></div>
  </div>;
}

function QuickBar({ snapshot, engine }) {
  const slots = ["food", "water", "medical", "wood", "stone"];
  return <div className="li-quickbar">{slots.map((item) => <button key={item} className={`li-quick-slot ${["food", "water", "medical"].includes(item) ? "usable" : ""}`} onClick={() => ["food", "water", "medical"].includes(item) ? engine.useItem(item) : engine.onCommand("inventory")} title={ITEMS[item]?.name || item}><span className={`li-item-icon tone-${ITEMS[item]?.tone || "slate"}`}>{ITEMS[item]?.icon || "·"}</span><span className="li-quick-count">{snapshot.inventory[item] || 0}</span><span className="li-quick-name">{ITEMS[item]?.short || item}</span></button>)}<button className="li-quick-slot li-quick-more" onClick={() => engine.onCommand("inventory")}><Icon name="plus" size={15} /><span className="li-quick-name">More</span></button></div>;
}

function TouchJoystick({ engine }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const active = useRef(false);
  const update = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const radius = rect.width * 0.32;
    const dx = Math.max(-radius, Math.min(radius, event.clientX - (rect.left + rect.width / 2)));
    const dy = Math.max(-radius, Math.min(radius, event.clientY - (rect.top + rect.height / 2)));
    setKnob({ x: dx, y: dy });
    engine.setMoveVector(dx / radius, -dy / radius);
  };
  const end = () => { active.current = false; setKnob({ x: 0, y: 0 }); engine.setMoveVector(0, 0); };
  return <div className="li-joystick-wrap"><div className="li-joystick" onPointerDown={(event) => { active.current = true; event.currentTarget.setPointerCapture(event.pointerId); update(event); }} onPointerMove={(event) => { if (active.current) update(event); }} onPointerUp={end} onPointerCancel={end}><div className="li-joystick-ring" /><div className="li-joystick-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}><Icon name="compass" size={22} /></div></div><span>MOVE</span></div>;
}

function TouchControls({ engine }) {
  const camera = useRef(null);
  const dragging = useRef(false);
  const last = useRef({ x: 0, y: 0 });
  const startCamera = (event) => { dragging.current = true; last.current = { x: event.clientX, y: event.clientY }; event.currentTarget.setPointerCapture(event.pointerId); };
  const moveCamera = (event) => { if (!dragging.current) return; engine.rotateCamera(event.clientX - last.current.x, event.clientY - last.current.y); last.current = { x: event.clientX, y: event.clientY }; };
  const endCamera = () => { dragging.current = false; };
  const startSprint = (event) => { event.currentTarget.setPointerCapture(event.pointerId); engine.setSprint(true); };
  const endSprint = () => { engine.setSprint(false); };
  return <div className="li-touch-controls">
    <div className="li-camera-pad" ref={camera} onPointerDown={startCamera} onPointerMove={moveCamera} onPointerUp={endCamera} onPointerCancel={endCamera}><Icon name="camera" size={20} /><span>DRAG TO LOOK</span></div>
    <div className="li-touch-actions">
      <button className="li-touch-button small" onClick={() => engine.toggleCamera()} aria-label="Switch camera"><Icon name="camera" size={19} /><span>VIEW</span></button>
      <button className="li-touch-button small" onClick={() => engine.toggleCrouch()} aria-label="Toggle crouch"><Icon name="crouch" size={19} /><span>CROUCH</span></button>
      <button className="li-touch-button small" onClick={() => engine.jump()} aria-label="Jump"><Icon name="jump" size={20} /><span>JUMP</span></button>
      <button className="li-touch-button action" onClick={() => engine.interact()} aria-label="Interact"><Icon name="interact" size={25} /><span>USE</span></button>
      <button className="li-touch-button attack" onClick={() => engine.attack()} aria-label="Attack"><Icon name="attack" size={23} /><span>HIT</span></button>
      <button className="li-touch-button small" onPointerDown={startSprint} onPointerUp={endSprint} onPointerCancel={endSprint} onPointerLeave={endSprint} aria-label="Sprint"><Icon name="bolt" size={19} /><span>SPRINT</span></button>
      <button className="li-touch-button small" onClick={() => engine.onCommand("inventory")} aria-label="Open inventory"><Icon name="bag" size={19} /><span>PACK</span></button>
    </div>
  </div>;
}

function HUD({ snapshot, engine, onPanel }) {
  const mission = snapshot.mission;
  const nextObjective = mission?.objectives?.find((objective) => objective.current < objective.target);
  const location = LOCATIONS.find((item) => item.id === snapshot.waypoint);
  return <div className="li-hud">
    <header className="li-hud-header"><div className="li-hud-brand"><IslandMark small /><div><strong>LOST ISLAND</strong><span>DAY {String(snapshot.day).padStart(2, "0")} <i>·</i> {snapshot.timeLabel}</span></div></div><div className="li-weather"><span className={`li-weather-icon ${snapshot.weather.toLowerCase()}`}>{snapshot.weather === "Clear" ? "☀" : snapshot.weather === "Rain" ? "☂" : "ϟ"}</span><div><strong>{snapshot.weather.toUpperCase()}</strong><span>{snapshot.weather === "Clear" ? "GOOD VISIBILITY" : "CONDITIONS CHANGING"}</span></div></div><div className="li-hud-actions"><button onClick={() => onPanel("map")} aria-label="Open map"><Icon name="map" /><span>MAP</span></button><button onClick={() => onPanel("inventory")} aria-label="Open inventory"><Icon name="bag" /><span>PACK</span></button><button onClick={() => onPanel("crafting")} aria-label="Open crafting"><Icon name="hammer" /><span>CRAFT</span></button><button onClick={() => engine.setPaused(true)} aria-label="Pause game"><Icon name="pause" /><span>PAUSE</span></button></div></header>
    <div className="li-mission-hud"><div className="li-mission-kicker"><span className="li-status-dot" /> CURRENT MISSION <button onClick={() => onPanel("journal")}>JOURNAL <Icon name="chevron" size={12} /></button></div><div className="li-mission-title"><span>DAY {mission?.day || snapshot.day}</span><strong>{mission?.title || "The island is quiet"}</strong></div><div className="li-mission-objective">{nextObjective ? <><span className="li-objective-dot" />{nextObjective.label}<b>{nextObjective.current}/{nextObjective.target}</b></> : <><Icon name="check" size={14} /> Objective complete</>}</div></div>
    <MiniMap snapshot={snapshot} />
    <div className="li-survival-panel"><div className="li-survival-head"><span>SURVIVAL STATUS</span><span className="li-energy-label"><Icon name="bolt" size={12} /> ENERGY {Math.round(snapshot.energy)}%</span></div><StatBar icon="heart" label="Health" value={snapshot.health} tone="health" /><StatBar icon="food" label="Hunger" value={snapshot.hunger} tone="hunger" /><StatBar icon="water" label="Thirst" value={snapshot.thirst} tone="thirst" /><StatBar icon="bolt" label="Stamina" value={snapshot.stamina} tone="stamina" /></div>
    <div className="li-crosshair"><span /></div>
    {snapshot.interaction && <div className="li-interaction-prompt"><kbd>E</kbd><span>{snapshot.interaction.label}</span><Icon name="interact" size={15} /></div>}
    {location && <div className="li-waypoint-hud"><Icon name="compass" size={14} /> WAYPOINT <strong>{location.name}</strong><span>{Math.round(Math.hypot(snapshot.player.x - location.x, snapshot.player.z - location.z))}m</span></div>}
    <QuickBar snapshot={snapshot} engine={engine} />
    <div className="li-desktop-hints"><span><kbd>WASD</kbd> MOVE</span><span><kbd>SHIFT</kbd> SPRINT</span><span><kbd>SPACE</kbd> JUMP</span><span><kbd>E</kbd> INTERACT</span><span><kbd>V</kbd> CAMERA</span></div>
    <TouchJoystick engine={engine} /><TouchControls engine={engine} />
    <div className="li-hud-footer"><span><Icon name="compass" size={12} /> {snapshot.cameraMode === "first" ? "FIRST PERSON" : "THIRD PERSON"}</span><span>{snapshot.fps} FPS · {snapshot.settings.quality.toUpperCase()}</span></div>
  </div>;
}

function PanelShell({ title, eyebrow, onClose, children, wide = false }) {
  return <div className="li-panel-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className={`li-panel ${wide ? "wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}><header className="li-panel-header"><div><span className="li-panel-eyebrow">{eyebrow}</span><h2>{title}</h2></div><button className="li-panel-close" onClick={onClose} aria-label="Close panel"><Icon name="close" /></button></header>{children}</section></div>;
}

function InventoryPanel({ snapshot, engine, onClose, storage = false }) {
  const itemIds = Object.keys(ITEMS).filter((id) => (snapshot.inventory[id] || 0) > 0 || ["wood", "stone", "leaves", "food", "water", "medical"].includes(id));
  const storageIds = Object.keys(snapshot.storage || {}).filter((id) => snapshot.storage[id] > 0);
  return <PanelShell title={storage ? "Base storage" : "Field inventory"} eyebrow={storage ? "SECURE YOUR SUPPLIES" : "PACK / SUPPLIES / EQUIPMENT"} onClose={onClose} wide={storage}><div className="li-panel-body"><div className="li-panel-intro"><p>{storage ? "Store resources at your base. Retrieve them whenever you need them." : "Everything you carry is saved with your expedition."}</p><span>{itemIds.reduce((sum, id) => sum + (snapshot.inventory[id] || 0), 0)} ITEMS</span></div>{storage && <div className="li-storage-grid"><div><h3>ON YOUR PERSON</h3><ItemGrid snapshot={snapshot} engine={engine} ids={itemIds} storageMode /></div><div><h3>IN STORAGE</h3>{storageIds.length ? <ItemGrid snapshot={snapshot} engine={engine} ids={storageIds} stored /> : <div className="li-empty-state"><Icon name="box" size={28} /><p>Your storage box is empty.</p></div>}</div></div>}{!storage && <><div className="li-item-grid"><ItemGrid snapshot={snapshot} engine={engine} ids={itemIds} /></div><div className="li-inventory-tip"><Icon name="hammer" size={17} /><span>Need to build? Craft a kit in the <button onClick={() => engine.onCommand("crafting")}>crafting menu</button>.</span></div></>}</div></PanelShell>;
}

function ItemGrid({ snapshot, engine, ids, storageMode = false, stored = false }) {
  return <>{ids.map((id) => { const item = ITEMS[id] || { name: id, short: id, icon: "·", description: "" }; const count = stored ? snapshot.storage[id] : snapshot.inventory[id] || 0; return <article className="li-item-card" key={id}><div className={`li-item-icon large tone-${item.tone || "slate"}`}>{item.icon}</div><div className="li-item-info"><div className="li-item-name"><strong>{item.name}</strong><span>×{count}</span></div><p>{item.description}</p><div className="li-item-actions">{!stored && ["food", "water", "medical"].includes(id) && <button onClick={() => engine.useItem(id)}>USE</button>}{!stored && !storageMode && <button onClick={() => engine.dropItem(id)}>DROP</button>}{storageMode && <button onClick={() => engine.storeItem(id)}>STORE</button>}{stored && <button onClick={() => engine.retrieveItem(id)}>RETRIEVE</button>}</div></div></article>; })}</>;
}

function CraftingPanel({ snapshot, engine, onClose }) {
  const [category, setCategory] = useState("All");
  const categories = ["All", "Survival", "Tools", "Medical", "Building"];
  const recipes = RECIPES.filter((recipe) => category === "All" || recipe.category === category);
  return <PanelShell title="Crafting" eyebrow="TURN WHAT YOU FIND INTO WHAT YOU NEED" onClose={onClose} wide><div className="li-panel-body"><div className="li-filter-row">{categories.map((item) => <button key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>)}</div><div className="li-recipe-grid">{recipes.map((recipe) => { const output = ITEMS[recipe.output]; const affordable = Object.entries(recipe.cost).every(([item, amount]) => (snapshot.inventory[item] || 0) >= amount); return <article className="li-recipe-card" key={recipe.id}><div className="li-recipe-top"><span className={`li-item-icon tone-${output?.tone || "slate"}`}>{output?.icon || "·"}</span><div><span className="li-recipe-category">{recipe.category}</span><h3>{recipe.name}</h3></div><span className="li-recipe-output">×{recipe.quantity}</span></div><p>{recipe.description}</p><div className="li-recipe-cost">{Object.entries(recipe.cost).map(([item, amount]) => <span className={(snapshot.inventory[item] || 0) < amount ? "missing" : ""} key={item}>{ITEMS[item]?.icon} {amount} {ITEMS[item]?.short}</span>)}</div><button className="li-button li-button-primary" disabled={!affordable} onClick={() => engine.craft(recipe.id)}><Icon name="hammer" size={15} /> {affordable ? "CRAFT" : "MISSING RESOURCES"}</button></article>; })}</div></div></PanelShell>;
}

function BuildPanel({ snapshot, engine, onClose }) {
  return <PanelShell title="Build your base" eyebrow="PLACE / UPGRADE / SURVIVE" onClose={onClose} wide><div className="li-panel-body"><div className="li-panel-intro"><p>Choose a crafted kit, then place its preview in front of you.</p><span>{snapshot.buildings.length} STRUCTURES PLACED</span></div><div className="li-build-grid">{Object.entries(BUILDINGS).map(([id, building]) => <article className="li-build-card" key={id}><div className={`li-build-symbol build-${id}`}><Icon name={id === "campfire" ? "bolt" : id === "collector" ? "water" : id === "storage" ? "box" : id === "fence" ? "minus" : "home"} size={26} /></div><div><span className="li-recipe-category">BUILDING KIT</span><h3>{building.name}</h3><p>{building.description}</p><div className="li-build-count">IN PACK <strong>×{snapshot.inventory[building.item] || 0}</strong></div><button className="li-button li-button-secondary" disabled={!snapshot.inventory[building.item]} onClick={() => { onClose(); engine.beginPlacement(id); }}><Icon name="plus" size={15} /> PLACE KIT</button></div></article>)}</div><div className="li-placement-help"><Icon name="rotate" size={18} /><span>After placing a preview, use <kbd>Q</kbd> / <kbd>R</kbd> to rotate and confirm when the location looks right.</span></div></div></PanelShell>;
}

function WorldMap({ snapshot, engine, onClose }) {
  const discovered = snapshot.discovered || [];
  return <PanelShell title="Island map" eyebrow="EXPLORATION / FOG OF WAR" onClose={onClose} wide><div className="li-map-layout"><div className="li-world-map"><MiniMap snapshot={snapshot} large /><div className="li-map-scale"><span>0</span><span>500 M</span><span>1 KM</span></div></div><div className="li-location-list"><div className="li-panel-intro"><p>Select a discovered location to set a waypoint.</p><span>{discovered.length}/{LOCATIONS.length} FOUND</span></div>{LOCATIONS.map((location) => { const known = discovered.includes(location.id); const active = snapshot.waypoint === location.id; return <button key={location.id} className={`li-location-row ${known ? "" : "locked"} ${active ? "active" : ""}`} onClick={() => known && engine.setWaypoint(location.id)}><span className="li-location-pin">{known ? <Icon name="compass" size={16} /> : <Icon name="lock" size={14} />}</span><span><strong>{known ? location.name : "Undiscovered area"}</strong><small>{known ? location.description : "Explore the island to reveal this location."}</small></span>{active && <Icon name="check" size={15} />}</button>; })}</div></div></PanelShell>;
}

function JournalPanel({ snapshot, onClose }) {
  return <PanelShell title="Mission journal" eyebrow="THE STORY OF YOUR EXPEDITION" onClose={onClose} wide><div className="li-panel-body"><div className="li-journal-summary"><div><span>MISSIONS COMPLETE</span><strong>{snapshot.completedMissions.length}<small> / {MISSIONS.length}</small></strong></div><div><span>CLUES RECOVERED</span><strong>{snapshot.clues}<small> / 3</small></strong></div><div><span>DAY</span><strong>{String(snapshot.day).padStart(2, "0")}</strong></div></div><div className="li-journal-list">{snapshot.missions.map((mission, index) => <article className={`li-journal-mission ${mission.status}`} key={mission.id}><div className="li-journal-day"><span>DAY</span><strong>{String(mission.day).padStart(2, "0")}</strong></div><div className="li-journal-content"><div className="li-journal-title"><div><span>{mission.status === "complete" ? <Icon name="check" size={14} /> : mission.status === "locked" ? <Icon name="lock" size={13} /> : <span className="li-status-dot" />}</span><h3>{mission.title}</h3></div><span>{mission.status.toUpperCase()}</span></div><p>{mission.short}</p><div className="li-journal-objectives">{mission.objectives.map((objective) => <div key={objective.id} className={objective.current >= objective.target ? "done" : ""}><span>{objective.current >= objective.target ? <Icon name="check" size={12} /> : index + 1}</span>{objective.label}<b>{objective.current}/{objective.target}</b></div>)}</div>{mission.rewardLabel && <div className="li-journal-reward">REWARD · {mission.rewardLabel}</div>}</div></article>)}</div></div></PanelShell>;
}

function SettingsPanel({ snapshot, engine, onClose }) {
  const settings = snapshot.settings;
  const update = (key, value) => engine.updateSettings({ [key]: value });
  return <PanelShell title="Settings" eyebrow="MAKE THE EXPEDITION YOURS" onClose={onClose}><div className="li-panel-body li-settings-body"><div className="li-setting-group"><h3>GRAPHICS</h3><div className="li-segmented">{["low", "medium", "high"].map((quality) => <button key={quality} className={settings.quality === quality ? "active" : ""} onClick={() => update("quality", quality)}>{quality.toUpperCase()}</button>)}</div><p>Lower quality improves frame rate on mobile devices.</p></div><div className="li-setting-group"><h3>AUDIO</h3><RangeSetting label="Master volume" value={settings.master} onChange={(value) => update("master", value)} /><RangeSetting label="Music" value={settings.music} onChange={(value) => update("music", value)} /><RangeSetting label="Sound effects" value={settings.sfx} onChange={(value) => update("sfx", value)} /></div><div className="li-setting-group"><h3>CONTROLS</h3><RangeSetting label="Camera sensitivity" value={settings.sensitivity} min={0.3} max={2} step={0.1} onChange={(value) => update("sensitivity", value)} /><RangeSetting label="Touch button size" value={settings.controlScale} min={0.75} max={1.35} step={0.05} onChange={(value) => update("controlScale", value)} /><div className="li-setting-label">TOUCH LAYOUT</div><div className="li-segmented">{["classic", "compact", "wide"].map((layout) => <button key={layout} className={settings.touchLayout === layout ? "active" : ""} onClick={() => update("touchLayout", layout)}>{layout.toUpperCase()}</button>)}</div></div><button className="li-button li-button-secondary li-save-button" onClick={() => engine.saveGame()}><Icon name="save" size={16} /> SAVE EXPEDITION</button></div></PanelShell>;
}

function RangeSetting({ label, value, onChange, min = 0, max = 1, step = 0.05 }) {
  return <label className="li-range-setting"><span>{label}<strong>{Math.round(value * 100)}%</strong></span><input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} /></label>;
}

function ControlsPanel({ onClose }) {
  return <PanelShell title="Controls" eyebrow="KEYBOARD + ANDROID TOUCH" onClose={onClose}><div className="li-panel-body"><div className="li-controls-columns"><div><h3>KEYBOARD</h3><ControlRow keys="W A S D" label="Move" /><ControlRow keys="SHIFT" label="Sprint" /><ControlRow keys="SPACE" label="Jump" /><ControlRow keys="C" label="Crouch" /><ControlRow keys="E" label="Interact / gather" /><ControlRow keys="F" label="Attack / hunt" /><ControlRow keys="V" label="First / third person" /><ControlRow keys="I / B / K" label="Inventory / build / craft" /><ControlRow keys="M / J" label="Map / journal" /><ControlRow keys="ESC" label="Pause / close" /></div><div><h3>ANDROID TOUCH</h3><ControlRow keys="LEFT STICK" label="Move and sprint with push" /><ControlRow keys="DRAG" label="Rotate camera" /><ControlRow keys="USE" label="Interact with nearby objects" /><ControlRow keys="HIT" label="Attack wildlife" /><ControlRow keys="JUMP" label="Jump" /><ControlRow keys="CROUCH" label="Toggle crouch" /><ControlRow keys="VIEW" label="Switch camera" /><p className="li-controls-note">Button size and layout can be adjusted in Settings. Progress is saved automatically every 15 seconds.</p></div></div></div></PanelShell>;
}

function ControlRow({ keys, label }) { return <div className="li-control-row"><kbd>{keys}</kbd><span>{label}</span></div>; }

function CreditsPanel({ onClose }) {
  return <PanelShell title="Credits" eyebrow="LOST ISLAND / FIELD BUILD 01" onClose={onClose}><div className="li-panel-body li-credits"><IslandMark /><h3>An original browser survival expedition.</h3><p>Built with Three.js, React, Web Audio, and a lot of island curiosity.</p><div><span>ENGINE</span><strong>Three.js / WebGL</strong></div><div><span>ART & WORLD</span><strong>Procedurally generated in code</strong></div><div><span>AUDIO</span><strong>Procedural Web Audio soundscape</strong></div><div><span>SPECIAL THANKS</span><strong>Every survivor, explorer, and castaway</strong></div><p className="li-credits-small">No external game assets or network services are required. Your expedition is stored only in this browser.</p></div></PanelShell>;
}

function PauseMenu({ snapshot, engine, onPanel, onMenu }) {
  return <div className="li-pause-scrim"><section className="li-pause-card"><div className="li-pause-icon"><Icon name="pause" size={25} /></div><span className="li-panel-eyebrow">EXPEDITION PAUSED</span><h2>Take a breath.</h2><p>The island will wait. Your progress is safe.</p><div className="li-pause-stats"><span>DAY <strong>{snapshot.day}</strong></span><span>CLUES <strong>{snapshot.clues}/3</strong></span><span>BUILT <strong>{snapshot.buildings.length}</strong></span></div><button className="li-button li-button-primary" onClick={() => engine.setPaused(false)}><Icon name="play" size={16} /> RESUME EXPEDITION</button><button className="li-button li-button-secondary" onClick={() => engine.saveGame()}><Icon name="save" size={16} /> SAVE PROGRESS</button><div className="li-pause-links"><button onClick={() => onPanel("settings")}><Icon name="settings" size={16} /> Settings</button><button onClick={() => onPanel("controls")}><Icon name="book" size={16} /> Controls</button></div><button className="li-text-button" onClick={onMenu}><Icon name="home" size={15} /> RETURN TO MAIN MENU</button></section></div>;
}

function GameOver({ engine, onMenu }) {
  return <div className="li-end-scrim"><section className="li-end-card game-over"><span className="li-panel-eyebrow">EXPEDITION LOST</span><h2>The island<br />keeps its secrets.</h2><p>Your story isn't over yet. Return to the beach and try again.</p><button className="li-button li-button-primary" onClick={() => engine.respawn()}><Icon name="rotate" size={16} /> RESPAWN AT THE BEACH</button><button className="li-text-button" onClick={onMenu}>RETURN TO MAIN MENU</button></section></div>;
}

function Victory({ snapshot, engine, onMenu }) {
  return <div className="li-end-scrim victory"><section className="li-end-card"><div className="li-victory-mark"><Icon name="compass" size={30} /></div><span className="li-panel-eyebrow">RESCUE SIGNAL RECEIVED</span><h2>You found<br />a way home.</h2><p>The island's secret was never the escape. It was learning how to survive long enough to find it.</p><div className="li-victory-stats"><span><strong>{snapshot.day}</strong> DAYS</span><span><strong>{snapshot.completedMissions.length}</strong> MISSIONS</span><span><strong>{snapshot.clues}</strong> CLUES</span></div><button className="li-button li-button-primary" onClick={() => engine.keepExploring()}><Icon name="compass" size={16} /> KEEP EXPLORING</button><button className="li-text-button" onClick={onMenu}>RETURN TO MAIN MENU</button></section></div>;
}
function PlacementBar({ snapshot, engine, onCancel }) {
  const building = BUILDINGS[snapshot.placement.type];
  return <div className="li-placement-bar"><div><span className="li-panel-eyebrow">PLACEMENT PREVIEW</span><strong>{building?.name}</strong></div><div className="li-placement-actions"><button onClick={() => engine.rotatePlacement(-1)}><Icon name="rotate" size={16} /> ROTATE LEFT</button><button onClick={() => engine.rotatePlacement(1)}><Icon name="rotate" size={16} /> ROTATE RIGHT</button><button className="li-button li-button-primary" onClick={() => engine.confirmPlacement()}><Icon name="check" size={16} /> CONFIRM BUILD</button><button className="li-button li-button-secondary" onClick={onCancel}>CANCEL</button></div></div>;
}

function Toast({ toast }) {
  return <div className={`li-toast tone-${toast.tone}`} key={toast.id}><span className="li-toast-icon"><Icon name={toast.tone === "warning" ? "eye" : toast.tone === "mission" ? "compass" : "check"} size={16} /></span><span>{toast.text}</span></div>;
}

export default function LostIsland() {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const cameraDrag = useRef(false);
  const cameraLast = useRef({ x: 0, y: 0 });
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [panel, setPanel] = useState(null);

  useEffect(() => {
    if (!canvasRef.current) return undefined;
    let engine;
    try {
      engine = new LostIslandEngine(canvasRef.current, setSnapshot, (command) => {
        if (command === "storage") setPanel("storage");
        if (command === "inventory") setPanel("inventory");
        if (command === "crafting") setPanel("crafting");
      });
      engineRef.current = engine;
    } catch (error) {
      console.error("Lost Island could not start WebGL", error);
      setSnapshot((current) => ({ ...current, phase: "menu", toast: { id: 1, text: "WebGL is unavailable. Try a browser with hardware acceleration.", tone: "warning" } }));
    }
    return () => { engine?.dispose(); engineRef.current = null; };
  }, []);

  useEffect(() => { engineRef.current?.setUIOpen(Boolean(panel)); }, [panel]);
  useEffect(() => { if (snapshot.phase !== "playing" && snapshot.phase !== "paused") setPanel(null); }, [snapshot.phase]);
  useEffect(() => {
    const previousTitle = document.title;
    document.title = "LOST ISLAND — 3D Survival Adventure";
    return () => { document.title = previousTitle; };
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      const tag = event.target?.tagName;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
      const engine = engineRef.current;
      if (!engine) return;
      if (event.code === "Escape") {
        event.preventDefault();
        if (snapshot.placement) { engine.cancelPlacement(); setPanel(null); }
        else if (panel) { setPanel(null); engine.setUIOpen(false); }
        else if (snapshot.phase === "playing") engine.setPaused(true);
        else if (snapshot.phase === "paused") engine.setPaused(false);
        return;
      }
      if (snapshot.phase !== "playing" || panel) return;
      if (event.code === "KeyI") { event.preventDefault(); setPanel("inventory"); }
      if (event.code === "KeyB") { event.preventDefault(); setPanel("build"); }
      if (event.code === "KeyK") { event.preventDefault(); setPanel("crafting"); }
      if (event.code === "KeyM") { event.preventDefault(); setPanel("map"); }
      if (event.code === "KeyJ") { event.preventDefault(); setPanel("journal"); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [panel, snapshot.phase, snapshot.placement]);

  const engine = engineRef.current;
  const openPanel = (name) => { setPanel(name); engineRef.current?.setUIOpen(true); };
  const closePanel = () => { setPanel(null); engineRef.current?.setUIOpen(false); };
  const goMenu = () => { setPanel(null); engineRef.current?.returnToMenu(); };
  const canvasPointerDown = (event) => {
    if (snapshot.phase !== "playing" || panel) return;
    cameraDrag.current = true;
    cameraLast.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const canvasPointerMove = (event) => {
    if (!cameraDrag.current) return;
    engineRef.current?.rotateCamera(event.clientX - cameraLast.current.x, event.clientY - cameraLast.current.y);
    cameraLast.current = { x: event.clientX, y: event.clientY };
  };
  const canvasPointerUp = () => { cameraDrag.current = false; };
  const layout = snapshot.settings?.touchLayout || "classic";
  const scale = (snapshot.settings?.controlScale || 1) * (layout === "compact" ? 0.9 : layout === "wide" ? 1.1 : 1);

  return <div className={`lost-island li-phase-${snapshot.phase} li-layout-${layout}`} style={{ "--li-control-scale": scale }}>
    <canvas ref={canvasRef} className="li-canvas" aria-label="Lost Island 3D game world" onPointerDown={canvasPointerDown} onPointerMove={canvasPointerMove} onPointerUp={canvasPointerUp} onPointerCancel={canvasPointerUp} />
    <div className="li-vignette" />
    {snapshot.phase === "menu" && <MainMenu snapshot={snapshot} onNew={() => engineRef.current?.startNewGame()} onContinue={() => engineRef.current?.continueGame()} onPanel={openPanel} />}
    {snapshot.phase === "cinematic" && <Cinematic snapshot={snapshot} onSkip={() => engineRef.current?.skipCinematic()} />}
    {["playing", "paused"].includes(snapshot.phase) && <HUD snapshot={snapshot} engine={engineRef.current} onPanel={openPanel} />}
    {snapshot.phase === "paused" && !panel && <PauseMenu snapshot={snapshot} engine={engineRef.current} onPanel={openPanel} onMenu={goMenu} />}
    {snapshot.phase === "gameover" && <GameOver engine={engineRef.current} onMenu={goMenu} />}
    {snapshot.phase === "victory" && <Victory snapshot={snapshot} engine={engineRef.current} onMenu={goMenu} />}
    {panel === "inventory" && <InventoryPanel snapshot={snapshot} engine={engineRef.current} onClose={closePanel} />}
    {panel === "storage" && <InventoryPanel snapshot={snapshot} engine={engineRef.current} onClose={closePanel} storage />}
    {panel === "crafting" && <CraftingPanel snapshot={snapshot} engine={engineRef.current} onClose={closePanel} />}
    {panel === "build" && <BuildPanel snapshot={snapshot} engine={engineRef.current} onClose={closePanel} />}
    {panel === "map" && <WorldMap snapshot={snapshot} engine={engineRef.current} onClose={closePanel} />}
    {panel === "journal" && <JournalPanel snapshot={snapshot} onClose={closePanel} />}
    {panel === "settings" && <SettingsPanel snapshot={snapshot} engine={engineRef.current} onClose={closePanel} />}
    {panel === "controls" && <ControlsPanel onClose={closePanel} />}
    {panel === "credits" && <CreditsPanel onClose={closePanel} />}
    {snapshot.placement && <PlacementBar snapshot={snapshot} engine={engineRef.current} onCancel={() => { engineRef.current?.cancelPlacement(); engineRef.current?.emit(); }} />}
    {snapshot.toast && <Toast toast={snapshot.toast} />}
    <div className="li-orientation-note"><Icon name="rotate" size={15} /> ROTATE YOUR DEVICE FOR THE FULL ISLAND EXPERIENCE</div>
  </div>;
}
