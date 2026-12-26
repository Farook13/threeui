export const SAVE_KEY = "lost-island-save-v1";
export const ISLAND_RADIUS = 132;

export const ITEMS = {
  wood: { name: "Driftwood", short: "Wood", icon: "▰", tone: "amber", description: "Dry wood for building and tools." },
  stone: { name: "Stone", short: "Stone", icon: "◆", tone: "slate", description: "A sturdy piece of island rock." },
  leaves: { name: "Palm leaves", short: "Leaves", icon: "⌁", tone: "green", description: "Weave these into rope and shelter." },
  rope: { name: "Fibrous rope", short: "Rope", icon: "∞", tone: "amber", description: "Strong cord made from palm fibre." },
  food: { name: "Cooked food", short: "Food", icon: "●", tone: "orange", description: "A hot meal. Restores hunger." },
  rawFood: { name: "Raw food", short: "Raw food", icon: "◐", tone: "orange", description: "Cook it at a campfire before eating." },
  water: { name: "Fresh water", short: "Water", icon: "◒", tone: "blue", description: "Clean water from the island spring." },
  medical: { name: "Bandage", short: "Medical", icon: "+", tone: "red", description: "Restores health and stops the bleeding." },
  scrap: { name: "Aircraft scrap", short: "Scrap", icon: "⌘", tone: "slate", description: "Useful metal salvaged from the wreck." },
  axe: { name: "Stone axe", short: "Axe", icon: "⌐", tone: "amber", description: "Gather wood and stone more efficiently." },
  campfire: { name: "Campfire kit", short: "Campfire", icon: "♨", tone: "orange", description: "Place a fire to cook food and stay warm." },
  shelter: { name: "Shelter kit", short: "Shelter", icon: "△", tone: "green", description: "A small tent for sleeping and recovery." },
  improvedShelter: { name: "Reinforced shelter kit", short: "Reinforced", icon: "△", tone: "green", description: "A stronger base for long expeditions." },
  storage: { name: "Storage box kit", short: "Storage", icon: "□", tone: "amber", description: "Keep supplies safe at your base." },
  collector: { name: "Water collector kit", short: "Collector", icon: "◒", tone: "blue", description: "Collect fresh water at your base." },
  fence: { name: "Fence kit", short: "Fence", icon: "≋", tone: "amber", description: "Mark and protect your survival base." },
};

export const RECIPES = [
  { id: "rope", name: "Fibrous rope", output: "rope", quantity: 1, cost: { leaves: 2 }, description: "Twist palm fibre into a useful cord.", category: "Survival" },
  { id: "axe", name: "Stone axe", output: "axe", quantity: 1, cost: { wood: 2, stone: 2, rope: 1 }, description: "Improves gathering yield.", category: "Tools" },
  { id: "bandage", name: "Bandage", output: "medical", quantity: 1, cost: { leaves: 2, rope: 1 }, description: "A simple field dressing.", category: "Medical" },
  { id: "campfire", name: "Campfire kit", output: "campfire", quantity: 1, cost: { wood: 4, stone: 2 }, description: "Cook food and create a safe gathering point.", category: "Building" },
  { id: "shelter", name: "Shelter kit", output: "shelter", quantity: 1, cost: { wood: 6, leaves: 5, rope: 2 }, description: "Build a tent where you can sleep.", category: "Building" },
  { id: "storage", name: "Storage box kit", output: "storage", quantity: 1, cost: { wood: 5, rope: 2 }, description: "Store surplus resources at your base.", category: "Building" },
  { id: "collector", name: "Water collector kit", output: "collector", quantity: 1, cost: { wood: 3, leaves: 3, rope: 1 }, description: "Gather fresh water without leaving base.", category: "Building" },
  { id: "fence", name: "Fence kit", output: "fence", quantity: 1, cost: { wood: 4, rope: 1 }, description: "Define the perimeter of your camp.", category: "Building" },
  { id: "improvedShelter", name: "Reinforced shelter kit", output: "improvedShelter", quantity: 1, cost: { wood: 10, stone: 5, rope: 3 }, description: "Upgrade your base and recover more energy.", category: "Building" },
];

export const BUILDINGS = {
  campfire: { name: "Campfire", item: "campfire", description: "Cook raw food and keep warm." },
  shelter: { name: "Palm shelter", item: "shelter", description: "Sleep to restore energy and advance the day." },
  improvedShelter: { name: "Reinforced shelter", item: "improvedShelter", description: "A sturdy base with better recovery." },
  storage: { name: "Storage box", item: "storage", description: "Store and retrieve supplies." },
  collector: { name: "Water collector", item: "collector", description: "Collect fresh water at your base." },
  fence: { name: "Fence", item: "fence", description: "A practical boundary for your base." },
};

export const LOCATIONS = [
  { id: "beach", name: "Wreckage Beach", x: 0, z: 82, radius: 18, kind: "beach", description: "The only place you can call home—for now." },
  { id: "crash", name: "Airplane Wreck", x: -12, z: 60, radius: 17, kind: "crash", description: "Flight 217 came down here. Search the debris." },
  { id: "survivor", name: "Surviving Passenger", x: -5, z: 56, radius: 9, kind: "survivor", description: "Maya is alive. She knows something about the island." },
  { id: "water", name: "Freshwater Spring", x: -28, z: 5, radius: 13, kind: "water", description: "A hidden spring. The first sign of life inland." },
  { id: "forest", name: "Verdant Forest", x: 8, z: 12, radius: 20, kind: "forest", description: "Dense canopy, rich soil, and something watching." },
  { id: "cave", name: "Echo Cave", x: 42, z: -30, radius: 14, kind: "cave", description: "A cool opening in the rock. The walls are marked." },
  { id: "research", name: "Research Station", x: -43, z: -29, radius: 16, kind: "research", description: "An abandoned station with a stubborn emergency radio." },
  { id: "valley", name: "Hidden Valley", x: 51, z: 34, radius: 15, kind: "valley", description: "A secluded basin beyond the eastern ridge." },
  { id: "monument", name: "The Island Heart", x: 0, z: -49, radius: 15, kind: "monument", description: "The strange structure at the centre of the island." },
  { id: "ridge", name: "North Ridge", x: -82, z: -62, radius: 18, kind: "ridge", description: "A windswept ridge beyond the old forest." },
  { id: "cove", name: "Emerald Cove", x: 115, z: 43, radius: 17, kind: "cove", description: "A quiet tropical cove at the eastern shore." },
  { id: "grove", name: "Whispering Grove", x: -68, z: 48, radius: 16, kind: "grove", description: "An old grove filled with birdsong and fallen timber." },
];

export const MISSIONS = [
  {
    id: "crash", day: 1, title: "Survive the crash", short: "Find the wreck and gather what you can.",
    objectives: [
      { id: "wreck", label: "Discover the airplane wreck", type: "discover", key: "crash", target: 1 },
      { id: "passenger", label: "Find a surviving passenger", type: "talk", key: "survivor", target: 1 },
      { id: "wood", label: "Gather 3 driftwood", type: "gather", key: "wood", target: 3 },
      { id: "stone", label: "Gather 2 stone", type: "gather", key: "stone", target: 2 },
    ], reward: { medical: 1 }, rewardLabel: "Field bandage",
  },
  {
    id: "water", day: 2, title: "Find water", short: "Follow the island inward to fresh water.",
    objectives: [
      { id: "spring", label: "Discover the freshwater spring", type: "discover", key: "water", target: 1 },
      { id: "drink", label: "Collect 2 fresh water", type: "collectWater", key: "water", target: 2 },
    ], reward: { food: 2 }, rewardLabel: "2 cooked food",
  },
  {
    id: "forest", day: 3, title: "Explore the forest", short: "Learn the island and gather palm fibre.",
    objectives: [
      { id: "forest", label: "Discover the Verdant Forest", type: "discover", key: "forest", target: 1 },
      { id: "leaves", label: "Gather 5 palm leaves", type: "gather", key: "leaves", target: 5 },
      { id: "rope", label: "Craft a fibrous rope", type: "craft", key: "rope", target: 1 },
    ], reward: { rope: 1 }, rewardLabel: "Fibrous rope",
  },
  {
    id: "shelter", day: 5, title: "Build your shelter", short: "Make a safe place to sleep.",
    objectives: [
      { id: "shelter", label: "Place a palm shelter", type: "build", key: "shelter", target: 1 },
      { id: "rest", label: "Sleep at your shelter", type: "sleep", key: "shelter", target: 1 },
    ], reward: { food: 2, water: 2 }, rewardLabel: "Food and water",
  },
  {
    id: "caves", day: 7, title: "Explore the caves", short: "The rock remembers more than it should.",
    objectives: [
      { id: "cave", label: "Discover Echo Cave", type: "discover", key: "cave", target: 1 },
      { id: "clue", label: "Inspect the cave markings", type: "clue", key: "cave", target: 1 },
    ], reward: { scrap: 2 }, rewardLabel: "Aircraft scrap",
  },
  {
    id: "base", day: 10, title: "Establish your base", short: "Turn a shelter into a survival base.",
    objectives: [
      { id: "fire", label: "Place a campfire", type: "build", key: "campfire", target: 1 },
      { id: "storage", label: "Place a storage box", type: "build", key: "storage", target: 1 },
    ], reward: { medical: 2 }, rewardLabel: "2 field bandages",
  },
  {
    id: "mystery", day: 15, title: "Discover the mystery", short: "Investigate the abandoned research station.",
    objectives: [
      { id: "research", label: "Discover the research station", type: "discover", key: "research", target: 1 },
      { id: "terminal", label: "Access the station terminal", type: "clue", key: "research", target: 1 },
    ], reward: { scrap: 3 }, rewardLabel: "3 aircraft scrap",
  },
  {
    id: "unknown", day: 20, title: "Explore the unknown", short: "Look beyond the familiar shoreline.",
    objectives: [
      { id: "valley", label: "Discover the Hidden Valley", type: "discover", key: "valley", target: 1 },
      { id: "monument", label: "Find the Island Heart", type: "discover", key: "monument", target: 1 },
    ], reward: { water: 3 }, rewardLabel: "3 fresh water",
  },
  {
    id: "secret", day: 30, title: "The island secret", short: "Assemble the three pieces of the puzzle.",
    objectives: [
      { id: "clues", label: "Recover 3 island clues", type: "clueCount", key: "clues", target: 3 },
      { id: "heart", label: "Examine the Island Heart", type: "clue", key: "monument", target: 1 },
    ], reward: { medical: 2 }, rewardLabel: "2 field bandages",
  },
  {
    id: "escape", day: 30, title: "Escape the island", short: "Repair the rescue beacon and signal for help.",
    objectives: [
      { id: "beacon", label: "Repair the research station beacon", type: "escape", key: "beacon", target: 1 },
    ], reward: {}, rewardLabel: "A way home",
  },
];

export const DEFAULT_INVENTORY = {
  wood: 0, stone: 0, leaves: 0, rope: 0, food: 1, rawFood: 0,
  water: 1, medical: 1, scrap: 0, axe: 0, campfire: 0, shelter: 0,
  improvedShelter: 0, storage: 0, collector: 0, fence: 0,
};

export const DEFAULT_SETTINGS = {
  quality: "medium",
  sensitivity: 1,
  master: 0.7,
  music: 0.35,
  sfx: 0.8,
  touchLayout: "classic",
  controlScale: 1,
};

export function freshMissionProgress() {
  return Object.fromEntries(MISSIONS.map((mission) => [mission.id, Object.fromEntries(mission.objectives.map((objective) => [objective.id, 0]))]));
}

export function formatTime(hours) {
  const total = ((hours % 24) + 24) % 24;
  const h = Math.floor(total);
  const m = Math.floor((total - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
