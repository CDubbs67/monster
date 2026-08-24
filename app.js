// Cyber Hunter GO - Core Game Engine

// 1. GAME CONSTANTS & STATE
const MONSTER_TYPES = [
  { id: 'goblin', name: 'Nano Goblin', emoji: '🧌', color: '#39ff14', hp: 30, score: 100 },
  { id: 'skeleton', name: 'Cyber Skeleton', emoji: '💀', color: '#e0e0e0', hp: 40, score: 150 },
  { id: 'werewolf', name: 'Holo Werewolf', emoji: '🐺', color: '#ff5500', hp: 60, score: 250 },
  { id: 'demon', name: 'Abyss Demon', emoji: '😈', color: '#ff0055', hp: 80, score: 400 },
  { id: 'orc', name: 'Plague Orc', emoji: '👹', color: '#7cfc00', hp: 50, score: 200 },
  { id: 'wraith', name: 'Specter Wraith', emoji: '👻', color: '#bd00ff', hp: 45, score: 180 },
  { id: 'zombie', name: 'Neon Zombie', emoji: '🧟', color: '#00ffaa', hp: 35, score: 120 },
  { id: 'medusa', name: 'Vector Medusa', emoji: '🐍', color: '#00ff33', hp: 65, score: 300 },
  { id: 'golem', name: 'Lithium Golem', emoji: '🗿', color: '#8b8b8b', hp: 100, score: 500 },
  { id: 'beholder', name: 'Omni Beholder', emoji: '👁️', color: '#00f0ff', hp: 75, score: 450 },
  { id: 'minotaur', name: 'Plasma Minotaur', emoji: '🐂', color: '#a52a2a', hp: 90, score: 480 },
  { id: 'vampire', name: 'Vampire Lord', emoji: '🧛', color: '#800020', hp: 70, score: 380 },
  { id: 'troll', name: 'Bio Troll', emoji: '🧌', color: '#228b22', hp: 85, score: 350 },
  { id: 'lich', name: 'Apex Lich', emoji: '🧙‍♂️', color: '#da70d6', hp: 110, score: 600 },
  { id: 'fire_elemental', name: 'Solar Flare', emoji: '🔥', color: '#ffd700', hp: 55, score: 280 },
  { id: 'death_knight', name: 'Void Knight', emoji: '⚔️', color: '#4b0082', hp: 120, score: 700 },
  { id: 'spider', name: 'Nexus Spider', emoji: '🕷️', color: '#ff1493', hp: 25, score: 80 },
  { id: 'mummy', name: 'Crypt Mummy', emoji: '🧟‍♂️', color: '#f0e68c', hp: 50, score: 220 }
];

let gameState = {
  player: {
    lat: 40.7580, // Default Times Square New York (falls back to real GPS immediately)
    lng: -73.9855,
    level: 1,
    score: 0,
    heading: 0, // In degrees (0 = North, 90 = East, etc.)
    bestiary: {} // id -> count captured
  },
  monsters: [], // Active monsters spawned around
  selectedMonster: null, // Monster currently fighting in AR
  isGPSReal: true, // Real GPS active by default
  isAudioOn: false,
  isARMode: false,
  zoomLevel: 15,
  cameraStream: null,
  watchId: null,
  fov: 60 // Horizontal Field of View for AR
};

// Initialize Bestiary State
MONSTER_TYPES.forEach(m => {
  gameState.player.bestiary[m.id] = 0;
});

// 2. WEB AUDIO API SYNTHESIZER
let audioCtx = null;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

function playSound(type) {
  if (!gameState.isAudioOn) return;
  initAudio();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  const now = audioCtx.currentTime;
  
  switch(type) {
    case 'laser': {
      // High pitch sweep down
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.2);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.2);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
      break;
    }
    case 'hit': {
      // White noise explosion crunch
      const bufferSize = audioCtx.sampleRate * 0.15;
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = audioCtx.createBufferSource();
      noise.buffer = buffer;
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(800, now);
      filter.frequency.exponentialRampToValueAtTime(50, now + 0.15);
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.15);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      noise.start(now);
      noise.stop(now + 0.15);
      break;
    }
    case 'capture': {
      // Success arcade level up chords
      const notes = [261.63, 329.63, 392.00, 523.25]; // C, E, G, C
      notes.forEach((freq, index) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.15, now + index * 0.08 + 0.02);
        gain.gain.linearRampToValueAtTime(0, now + index * 0.08 + 0.2);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + index * 0.08);
        osc.stop(now + index * 0.08 + 0.2);
      });
      break;
    }
    case 'scan': {
      // Soft sonar pulse
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(900, now + 0.5);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.linearRampToValueAtTime(0, now + 0.5);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.5);
      break;
    }
  }
}

// 3. MAP CONTROLLER & GPS
let map = null;
let playerMarker = null;
let monsterMarkers = [];

function initMap() {
  map = L.map('map', {
    zoomControl: false,
    minZoom: 4,
    maxZoom: 20
  }).setView([gameState.player.lat, gameState.player.lng], gameState.zoomLevel);

  // Custom Dark Mode styling for Leaflet using OpenStreetMap tiles
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);

  // Player Marker: Neon Circle with orientation pointer
  const playerIcon = L.divIcon({
    className: 'player-icon',
    html: `
      <div style="position: relative; width: 30px; height: 30px; border-radius: 50%; background: rgba(0, 240, 255, 0.4); border: 2px solid var(--neon-cyan); box-shadow: 0 0 15px var(--neon-cyan); display: flex; align-items: center; justify-content: center;">
        <div id="player-dir-arrow" style="width: 0; height: 0; border-left: 6px solid transparent; border-right: 6px solid transparent; border-bottom: 10px solid var(--neon-cyan); transform: rotate(${gameState.player.heading}deg); transform-origin: 50% 100%; position: absolute; top: -12px;"></div>
        <div style="width: 10px; height: 10px; border-radius: 50%; background: var(--neon-cyan);"></div>
      </div>
    `,
    iconSize: [30, 30],
    iconAnchor: [15, 15]
  });

  playerMarker = L.marker([gameState.player.lat, gameState.player.lng], { icon: playerIcon }).addTo(map);

  // Hide simulated joystick by default in Real GPS mode
  document.getElementById('joystick-overlay').style.display = 'none';

  // Immediately boot Geolocation tracking
  startRealGPSTracking();

  // Monitor Zoom
  map.on('zoomend', () => {
    const currentZoom = map.getZoom();
    gameState.zoomLevel = currentZoom;
    document.getElementById('zoom-indicator').innerText = currentZoom;
    
    // Zoom levels >= 19 enters AR view
    if (currentZoom >= 19 && !gameState.isARMode) {
      enterARMode();
    } else if (currentZoom < 19 && gameState.isARMode) {
      exitARMode();
    }
  });

  // Periodically Scan / Pulse Sonar
  setInterval(() => {
    if (!gameState.isARMode) {
      playSound('scan');
      document.getElementById('radar-scanner').style.transform = 'translate(-50%, -50%) scale(1)';
      document.getElementById('radar-scanner').style.opacity = '0.7';
      setTimeout(() => {
        document.getElementById('radar-scanner').style.transform = 'translate(-50%, -50%) scale(0.1)';
        document.getElementById('radar-scanner').style.opacity = '0';
      }, 1500);
    }
  }, 4000);

  // Generate initial monsters
  generateMonsters();
  updateHUD();
}

function updatePlayerPosition(lat, lng) {
  gameState.player.lat = lat;
  gameState.player.lng = lng;
  playerMarker.setLatLng([lat, lng]);
  
  if (!gameState.isARMode) {
    map.setView([lat, lng], map.getZoom());
  }
  
  document.getElementById('gps-coords').innerText = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  
  // Re-generate / filter distant monsters
  filterAndRespawnMonsters();
}

function startRealGPSTracking() {
  if (navigator.geolocation) {
    gameState.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        updatePlayerPosition(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        console.error("GPS Error:", err);
        document.getElementById('gps-coords').innerText = "GPS Access Denied / Error";
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 10000 }
    );
  } else {
    document.getElementById('gps-coords').innerText = "GPS Not Supported";
  }
}

function toggleGPSMode() {
  gameState.isGPSReal = !gameState.isGPSReal;
  const btn = document.getElementById('btn-gps-toggle');
  
  if (gameState.isGPSReal) {
    btn.innerText = 'REAL GPS';
    btn.classList.add('active');
    document.getElementById('joystick-overlay').style.display = 'none';
    startRealGPSTracking();
  } else {
    btn.innerText = 'SIMULATOR ON';
    btn.classList.remove('active');
    document.getElementById('joystick-overlay').style.display = 'block';
    if (gameState.watchId) {
      navigator.geolocation.clearWatch(gameState.watchId);
      gameState.watchId = null;
    }
  }
}


// 4. MONSTER SPAWNING & GEODETICS
// Calculate distance between two lat/lng in meters (Haversine formula)
function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth radius in meters
  const phi1 = lat1 * Math.PI / 180;
  const phi2 = lat2 * Math.PI / 180;
  const deltaPhi = (lat2 - lat1) * Math.PI / 180;
  const deltaLambda = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // In meters
}

// Calculate bearing/angle from point 1 to point 2 in degrees
function getBearing(lat1, lon1, lat2, lon2) {
  const phi1 = lat1 * Math.PI / 180;
  const phi2 = lat2 * Math.PI / 180;
  const deltaLambda = (lon2 - lon1) * Math.PI / 180;

  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) -
            Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);
  
  let brng = Math.atan2(y, x) * 180 / Math.PI;
  return (brng + 360) % 360; // Normalize to [0, 360]
}

function generateMonsters() {
  // Clear existing
  monsterMarkers.forEach(m => map.removeLayer(m));
  monsterMarkers = [];
  gameState.monsters = [];

  // Spawn 6-10 monsters around the player
  const numMonsters = 8;
  for (let i = 0; i < numMonsters; i++) {
    spawnSingleMonster();
  }
}

function spawnSingleMonster() {
  const mType = MONSTER_TYPES[Math.floor(Math.random() * MONSTER_TYPES.length)];
  
  // Random offset in meters (within 250m)
  const angle = Math.random() * Math.PI * 2;
  const distance = 40 + Math.random() * 200; // between 40m and 240m

  // Approximate lat/lng delta: 111,111 meters per degree of lat
  const latDelta = (distance * Math.cos(angle)) / 111111;
  const lngDelta = (distance * Math.sin(angle)) / (111111 * Math.cos(gameState.player.lat * Math.PI / 180));

  const mLat = gameState.player.lat + latDelta;
  const mLng = gameState.player.lng + lngDelta;

  const newMonster = {
    id: Date.now() + '-' + Math.floor(Math.random()*1000),
    type: mType,
    lat: mLat,
    lng: mLng,
    currentHp: mType.hp,
    maxHp: mType.hp
  };

  gameState.monsters.push(newMonster);

  // Map Marker representation
  const monsterIcon = L.divIcon({
    className: 'monster-icon-map',
    html: `
      <div style="font-size: 28px; line-height: 1; filter: drop-shadow(0 0 8px ${mType.color}); cursor: pointer; transition: transform 0.2s ease;" class="map-monster-bounce">
        ${mType.emoji}
      </div>
    `,
    iconSize: [30, 30],
    iconAnchor: [15, 15]
  });

  const marker = L.marker([mLat, mLng], { icon: monsterIcon }).addTo(map);
  
  // Handle click on map monster
  marker.on('click', () => {
    // Check if player is close enough (< 100 meters) to capture/fight
    const dist = getDistance(gameState.player.lat, gameState.player.lng, mLat, mLng);
    if (dist <= 100) {
      gameState.selectedMonster = newMonster;
      enterARMode();
    } else {
      document.getElementById('help-title').innerText = "Target Too Far";
      document.getElementById('help-text').innerText = `You are ${Math.round(dist)}m away. Move closer (within 100m) to launch AR Combat.`;
      playSound('scan');
    }
  });

  monsterMarkers.push(marker);
}

function filterAndRespawnMonsters() {
  // If any monster is further than 400m, remove it and spawn a new one close by
  for (let i = gameState.monsters.length - 1; i >= 0; i--) {
    const m = gameState.monsters[i];
    const dist = getDistance(gameState.player.lat, gameState.player.lng, m.lat, m.lng);
    if (dist > 400) {
      // Remove marker
      map.removeLayer(monsterMarkers[i]);
      monsterMarkers.splice(i, 1);
      gameState.monsters.splice(i, 1);
      // Spawn replacements
      spawnSingleMonster();
    }
  }
}

// Active Monster Movement loop: makes monsters wander around dynamically
setInterval(() => {
  if (!map || gameState.monsters.length === 0) return;
  
  gameState.monsters.forEach((m, idx) => {
    // 1. Move slightly in GPS coordinates (0.2 meters) to maintain map updates without jumping
    const angle = Math.random() * Math.PI * 2;
    const distance = 0.2;

    const latDelta = (distance * Math.cos(angle)) / 111111;
    const lngDelta = (distance * Math.sin(angle)) / (111111 * Math.cos(gameState.player.lat * Math.PI / 180));

    m.lat += latDelta;
    m.lng += lngDelta;

    // Update map marker position
    if (monsterMarkers[idx]) {
      monsterMarkers[idx].setLatLng([m.lat, m.lng]);
    }

    // 2. Adjust screen pixel offsets by 10 pixels at a time
    if (m.xOffset === undefined) m.xOffset = 0;
    if (m.yOffset === undefined) m.yOffset = 0;

    // Step of exactly 10 pixels in a random direction
    const stepAngle = Math.random() * Math.PI * 2;
    m.xOffset = Math.max(-120, Math.min(120, m.xOffset + 10 * Math.cos(stepAngle)));
    m.yOffset = Math.max(-120, Math.min(120, m.yOffset + 10 * Math.sin(stepAngle)));
  });
}, 400);

// 5. FIRST PERSON AR ENGINE
let arAnimationId = null;

async function enterARMode() {
  gameState.isARMode = true;
  document.getElementById('ar-screen').classList.add('active');
  document.getElementById('btn-exit-ar').style.display = 'inline-flex';
  
  // If map zoom is low, force zoom in
  if (map.getZoom() < 19) {
    map.setZoom(19);
  }

  // Hide simulated joystick if in AR mode
  document.getElementById('joystick-overlay').style.display = 'none';

  // Lock target if none selected: find nearest
  if (!gameState.selectedMonster) {
    let nearest = null;
    let minDist = Infinity;
    gameState.monsters.forEach(m => {
      const dist = getDistance(gameState.player.lat, gameState.player.lng, m.lat, m.lng);
      if (dist < minDist) {
        minDist = dist;
        nearest = m;
      }
    });

    if (nearest && minDist <= 100) {
      gameState.selectedMonster = nearest;
    }
  }

  document.getElementById('help-title').innerText = "AR Combat Core Booted";
  if (gameState.selectedMonster) {
    document.getElementById('help-text').innerText = `Target detected: ${gameState.selectedMonster.type.name}. Look around to aim and FIRE!`;
  } else {
    document.getElementById('help-text').innerText = "No monsters nearby. Drag screen to pan AR scanner. Zoom OUT to move closer.";
  }

  // Request Camera Stream
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' }
    });
    gameState.cameraStream = stream;
    document.getElementById('camera-feed').srcObject = stream;
  } catch (e) {
    console.warn("Camera API not available or blocked. Running virtual scanner.");
    // Fallback virtual background is automatically shown via CSS z-index
  }

  // Enable Device Orientation if available (for gyroscopic looking on mobile)
  if (window.DeviceOrientationEvent) {
    window.addEventListener('deviceorientation', handleOrientation, true);
  }

  // Start AR Render Loop
  requestAnimationFrame(arRenderLoop);
}

function exitARMode() {
  gameState.isARMode = false;
  gameState.selectedMonster = null;
  document.getElementById('ar-screen').classList.remove('active');
  document.getElementById('btn-exit-ar').style.display = 'none';
  document.getElementById('joystick-overlay').style.display = 'block';

  // Stop camera
  if (gameState.cameraStream) {
    gameState.cameraStream.getTracks().forEach(track => track.stop());
    gameState.cameraStream = null;
  }

  window.removeEventListener('deviceorientation', handleOrientation);
  
  if (arAnimationId) {
    cancelAnimationFrame(arAnimationId);
    arAnimationId = null;
  }

  // Clean AR screen container
  document.getElementById('ar-monsters-layer').innerHTML = '';

  document.getElementById('help-title').innerText = "GPS Map Interface";
  document.getElementById('help-text').innerText = "Zoom OUT to scan for targets. Walk closer and zoom in to fire.";
  
  // Return map zoom to normal
  if (map.getZoom() >= 19) {
    map.setZoom(17);
  }
}

// Gyroscopic Look Handlers
function handleOrientation(event) {
  // alpha represents device rotation around z axis [0, 360]
  if (event.alpha !== null) {
    // webkitCompassHeading is absolute compass direction (North = 0)
    let heading = event.webkitCompassHeading || (360 - event.alpha);
    gameState.player.heading = heading;
    
    // Update player icon direction on Leaflet
    const arrow = document.getElementById('player-dir-arrow');
    if (arrow) {
      arrow.style.transform = `rotate(${heading}deg)`;
    }
  }
}

// Manual Drag-to-look (Desktop & Touch Swipe)
let isDragging = false;
let startX = 0;
const arScreen = document.getElementById('ar-screen');

arScreen.addEventListener('mousedown', (e) => {
  isDragging = true;
  startX = e.clientX;
});

window.addEventListener('mousemove', (e) => {
  if (!isDragging || !gameState.isARMode) return;
  const deltaX = e.clientX - startX;
  startX = e.clientX;
  
  // Scale mapping client movements to degrees
  gameState.player.heading = (gameState.player.heading - deltaX * 0.15 + 360) % 360;
  
  const arrow = document.getElementById('player-dir-arrow');
  if (arrow) {
    arrow.style.transform = `rotate(${gameState.player.heading}deg)`;
  }
});

window.addEventListener('mouseup', () => isDragging = false);

// Touch drag support
arScreen.addEventListener('touchstart', (e) => {
  isDragging = true;
  startX = e.touches[0].clientX;
}, { passive: true });

arScreen.addEventListener('touchmove', (e) => {
  if (!isDragging || !gameState.isARMode) return;
  const deltaX = e.touches[0].clientX - startX;
  startX = e.touches[0].clientX;
  
  gameState.player.heading = (gameState.player.heading - deltaX * 0.2 + 360) % 360;
  
  const arrow = document.getElementById('player-dir-arrow');
  if (arrow) {
    arrow.style.transform = `rotate(${gameState.player.heading}deg)`;
  }
}, { passive: true });

arScreen.addEventListener('touchend', () => isDragging = false);

// AR Render Loop: Computes screen positions for monsters
function arRenderLoop() {
  if (!gameState.isARMode) return;

  const monstersLayer = document.getElementById('ar-monsters-layer');
  monstersLayer.innerHTML = ''; // Redraw monsters

  let isAimed = false;

  gameState.monsters.forEach(m => {
    // 1. Distance & Bearing
    const dist = getDistance(gameState.player.lat, gameState.player.lng, m.lat, m.lng);
    // Ignore monsters too far away (only render if within 150m in AR)
    if (dist > 150) return;

    const bearing = getBearing(gameState.player.lat, gameState.player.lng, m.lat, m.lng);
    
    // 2. Relative Angle (Offset from user's current camera gaze)
    let diff = bearing - gameState.player.heading;
    
    // Normalize to range [-180, 180]
    while (diff < -180) diff += 360;
    while (diff > 180) diff -= 360;

    // Is it within our Field of View (horizontal)
    const fovHalf = gameState.fov / 2;
    if (Math.abs(diff) <= fovHalf) {
      // Calculate horizontal pixel position (0% is left screen edge, 100% is right)
      // Normalize from [-fovHalf, fovHalf] to [0, 1], then apply 10-pixel screen offset limits
      const screenXPercent = 0.5 + (diff / gameState.fov);
      const leftPx = screenXPercent * window.innerWidth + (m.xOffset || 0);
      
      // Calculate vertical position (distance-based depth scaling + simple hovering bob)
      // Close monsters are lower, far monsters are higher towards the horizon
      const baseVertical = window.innerHeight * 0.55;
      const verticalOffset = (dist / 150) * -120; // 0m -> 0 offset, 150m -> -120px offset
      const topPx = baseVertical + verticalOffset + (m.yOffset || 0);

      // Scale monster size based on distance
      // Closer = bigger (e.g. 5m -> size scale 1.8, 150m -> size scale 0.25)
      const sizeScale = Math.max(0.2, 1.8 - (dist / 80));

      // Check if monster is directly centered in reticle (aimed)
      // Center range +- 8% of screen width
      const centerTolerance = 0.08 * window.innerWidth;
      const isTargeted = Math.abs(leftPx - window.innerWidth / 2) < centerTolerance && 
                         Math.abs(topPx - window.innerHeight / 2) < 100;
      
      if (isTargeted) {
        isAimed = true;
        // Target whatever we are currently aiming at
        gameState.selectedMonster = m;
      }

      // Create AR Monster DOM node
      const monsterEl = document.createElement('div');
      monsterEl.className = 'ar-monster';
      monsterEl.style.left = `${leftPx}px`;
      monsterEl.style.top = `${topPx}px`;
      monsterEl.style.transform = `translate(-50%, -50%) scale(${sizeScale})`;
      
      // Draw monster body
      monsterEl.innerHTML = `
        <div class="ar-monster-name">${m.type.name} (${Math.round(dist)}m)</div>
        <div class="ar-monster-hp">
          <div class="ar-monster-hp-fill" style="width: ${(m.currentHp / m.maxHp) * 100}%"></div>
        </div>
        <div style="font-size: 100px; display: flex; justify-content: center; align-items: center; width: 100%; height: 100%;">
          ${m.type.emoji}
        </div>
      `;

      // Handle direct tap on monster (deals damage directly to it)
      monsterEl.addEventListener('click', (e) => {
        e.stopPropagation();
        gameState.selectedMonster = m;
        fireWeapon(m, leftPx, topPx);
      });

      monstersLayer.appendChild(monsterEl);
    }
  });

  // Reticle feedback state
  const reticle = document.getElementById('reticle');
  if (isAimed) {
    reticle.classList.add('aimed');
  } else {
    reticle.classList.remove('aimed');
  }

  // virtual skybox/grid shift based on heading
  const grid = document.getElementById('virtual-grid');
  if (grid) {
    grid.style.transform = `perspective(500px) rotateX(60deg) rotateZ(${-gameState.player.heading}deg)`;
  }

  arAnimationId = requestAnimationFrame(arRenderLoop);
}

// 6. COMBAT CONTROLLER
let ammo = 100;
let isRecharging = false;

function fireWeapon(targetMonster = null, targetX = null, targetY = null) {
  if (!gameState.isARMode) return;

  // If called directly via click event listener, ignore the Event arguments
  if (targetMonster instanceof Event) {
    targetMonster = null;
    targetX = null;
    targetY = null;
  }

  if (ammo < 20) {
    // Out of ammo sound
    playSound('hit');
    return;
  }

  // Spend Ammo
  ammo -= 20;
  updateAmmoUI();
  playSound('laser');
  
  // Render Laser Beam on Screen Canvas
  if (typeof targetX === 'number' && typeof targetY === 'number') {
    drawLaserEffectTo(targetX, targetY);
  } else {
    drawLaserEffect();
  }

  // Handle direct tap target or currently selection target
  if (targetMonster && targetMonster.id) {
    dealDamage(targetMonster);
  } else if (gameState.selectedMonster) {
    const m = gameState.selectedMonster;
    const dist = getDistance(gameState.player.lat, gameState.player.lng, m.lat, m.lng);
    const bearing = getBearing(gameState.player.lat, gameState.player.lng, m.lat, m.lng);
    
    let diff = bearing - gameState.player.heading;
    while (diff < -180) diff += 360;
    while (diff > 180) diff -= 360;

    // Check hit range
    const fovHalf = gameState.fov / 2;
    const screenXPercent = 0.5 + (diff / gameState.fov);
    const leftPx = screenXPercent * window.innerWidth;
    const baseVertical = window.innerHeight * 0.55;
    const verticalOffset = (dist / 150) * -120;
    const topPx = baseVertical + verticalOffset;
    
    const centerTolerance = 0.08 * window.innerWidth;
    const hit = Math.abs(leftPx - window.innerWidth / 2) < centerTolerance && 
                Math.abs(topPx - window.innerHeight / 2) < 100;

    if (hit) {
      dealDamage(m);
    }
  }

  // Ammo Recharge Logic
  if (!isRecharging) {
    isRecharging = true;
    const rechargeInterval = setInterval(() => {
      if (ammo < 100) {
        ammo = Math.min(100, ammo + 10);
        updateAmmoUI();
      } else {
        clearInterval(rechargeInterval);
        isRecharging = false;
      }
    }, 400);
  }
}

function dealDamage(monster) {
  monster.currentHp -= 10;
  playSound('hit');
  
  // Flash Screen Red
  arScreen.classList.add('damage-flash');
  setTimeout(() => arScreen.classList.remove('damage-flash'), 400);

  if (monster.currentHp <= 0) {
    // Capture / Defeat
    playSound('capture');
    captureMonster(monster);
  }
}

function captureMonster(monster) {
  // Add to bestiary
  gameState.player.bestiary[monster.type.id]++;
  gameState.player.score += monster.type.score;
  
  // Calculate Level Up: 500 score per level
  gameState.player.level = Math.floor(gameState.player.score / 500) + 1;

  // Remove from map list
  const idx = gameState.monsters.findIndex(m => m.id === monster.id);
  if (idx > -1) {
    map.removeLayer(monsterMarkers[idx]);
    monsterMarkers.splice(idx, 1);
    gameState.monsters.splice(idx, 1);
  }

  gameState.selectedMonster = null;
  updateHUD();
  updateBestiaryUI();

  document.getElementById('help-title').innerText = "Target Eliminated";
  document.getElementById('help-text').innerText = `Successfully captured: ${monster.type.name}! Zoom out or scan for other anomalies.`;

  // Spawn replacement monster on map
  setTimeout(spawnSingleMonster, 3000);
}

function updateAmmoUI() {
  document.getElementById('ammo-bar-fill').style.width = `${ammo}%`;
}

function drawLaserEffect() {
  const canvas = document.getElementById('ar-canvas');
  const ctx = canvas.getContext('2d');
  
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const startX = window.innerWidth / 2;
  const startY = window.innerHeight;
  const targetX = window.innerWidth / 2 + (Math.random() * 20 - 10);
  const targetY = window.innerHeight / 2 + (Math.random() * 20 - 10);

  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = 6;
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 15;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(targetX, targetY);
  ctx.stroke();

  // Core white energy beam
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(targetX, targetY);
  ctx.stroke();

  setTimeout(() => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, 100);
}

function drawLaserEffectTo(targetX, targetY) {
  const canvas = document.getElementById('ar-canvas');
  const ctx = canvas.getContext('2d');
  
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const startX = window.innerWidth / 2;
  const startY = window.innerHeight;

  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = 6;
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 15;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(targetX, targetY);
  ctx.stroke();

  // Core white energy beam
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(targetX, targetY);
  ctx.stroke();

  setTimeout(() => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, 100);
}

// 7. KEYBOARD CONTROLS & JOYSTICK
// Simulated movement keys
const keysPressed = {};
window.addEventListener('keydown', (e) => {
  keysPressed[e.key.toLowerCase()] = true;
});
window.addEventListener('keyup', (e) => {
  keysPressed[e.key.toLowerCase()] = false;
});

// Update loop for keyboard navigation (Simulated GPS mode)
setInterval(() => {
  if (gameState.isGPSReal || gameState.isARMode) return;

  const moveSpeed = 0.00004; // scale factor for coordinates
  let dx = 0;
  let dy = 0;

  if (keysPressed['w'] || keysPressed['arrowup']) dy += moveSpeed;
  if (keysPressed['s'] || keysPressed['arrowdown']) dy -= moveSpeed;
  if (keysPressed['d'] || keysPressed['arrowright']) dx += moveSpeed;
  if (keysPressed['a'] || keysPressed['arrowleft']) dx -= moveSpeed;

  if (dx !== 0 || dy !== 0) {
    // Update player orientation heading based on movement vector
    const rad = Math.atan2(dx, dy);
    gameState.player.heading = (rad * 180 / Math.PI + 360) % 360;

    const arrow = document.getElementById('player-dir-arrow');
    if (arrow) {
      arrow.style.transform = `rotate(${gameState.player.heading}deg)`;
    }

    const nextLat = gameState.player.lat + dy;
    const nextLng = gameState.player.lng + dx;
    updatePlayerPosition(nextLat, nextLng);
  }
}, 50);

// Virtual Joystick Logic for touch devices in simulated mode
const joystickKnob = document.getElementById('joystick-knob');
const joystickContainer = document.getElementById('joystick-container');
let joystickActive = false;
let joystickStartPos = { x: 0, y: 0 };

joystickContainer.addEventListener('touchstart', (e) => {
  joystickActive = true;
  const rect = joystickContainer.getBoundingClientRect();
  joystickStartPos = {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2
  };
}, { passive: true });

window.addEventListener('touchmove', (e) => {
  if (!joystickActive || gameState.isGPSReal || gameState.isARMode) return;
  
  const touch = e.touches[0];
  const deltaX = touch.clientX - joystickStartPos.x;
  const deltaY = touch.clientY - joystickStartPos.y;
  
  // Clamp joystick movement to boundary
  const dist = Math.min(35, Math.hypot(deltaX, deltaY));
  const angle = Math.atan2(deltaY, deltaX);
  
  const moveX = dist * Math.cos(angle);
  const moveY = dist * Math.sin(angle);
  
  joystickKnob.style.transform = `translate(${moveX}px, ${moveY}px)`;

  // Simulate movement
  const moveSpeed = 0.000045 * (dist / 35);
  const dy = -Math.sin(angle) * moveSpeed;
  const dx = Math.cos(angle) * moveSpeed;

  gameState.player.heading = (angle * 180 / Math.PI + 90 + 360) % 360;
  const arrow = document.getElementById('player-dir-arrow');
  if (arrow) {
    arrow.style.transform = `rotate(${gameState.player.heading}deg)`;
  }

  updatePlayerPosition(gameState.player.lat + dy, gameState.player.lng + dx);
});

window.addEventListener('touchend', () => {
  joystickActive = false;
  joystickKnob.style.transform = 'translate(0px, 0px)';
});

// 8. INTERFACE & WINDOW WRAPPER BINDINGS
function updateHUD() {
  document.getElementById('player-level').innerText = gameState.player.level;
  document.getElementById('player-score').innerText = gameState.player.score;
}

function updateBestiaryUI() {
  const container = document.getElementById('bestiary-list');
  container.innerHTML = '';

  MONSTER_TYPES.forEach(m => {
    const count = gameState.player.bestiary[m.id];
    const unlocked = count > 0;

    const item = document.createElement('div');
    item.className = `bestiary-item ${unlocked ? 'unlocked' : ''}`;
    item.innerHTML = `
      <div style="font-size: 28px; width: 50px; height: 50px; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.3); border-radius: 6px; border: 1px solid ${unlocked ? m.color : '#333'}">
        ${unlocked ? m.emoji : '❓'}
      </div>
      <div class="bestiary-info">
        <div class="bestiary-name">${unlocked ? m.name : 'Unknown Target'}</div>
        <div class="bestiary-count">${unlocked ? `Captured: ${count}` : 'Undetected'}</div>
      </div>
    `;
    container.appendChild(item);
  });
}

// Wire Up Action Toggles
document.getElementById('btn-gps-toggle').addEventListener('click', toggleGPSMode);

document.getElementById('btn-audio-toggle').addEventListener('click', () => {
  gameState.isAudioOn = !gameState.isAudioOn;
  const btn = document.getElementById('btn-audio-toggle');
  btn.innerText = `SOUND: ${gameState.isAudioOn ? 'ON' : 'OFF'}`;
  btn.classList.toggle('active', gameState.isAudioOn);
  if (gameState.isAudioOn) {
    initAudio();
  }
});

const bestiary = document.getElementById('bestiary-panel');
document.getElementById('btn-bestiary').addEventListener('click', () => {
  updateBestiaryUI();
  bestiary.classList.add('open');
});
document.getElementById('btn-close-bestiary').addEventListener('click', () => {
  bestiary.classList.remove('open');
});

document.getElementById('btn-exit-ar').addEventListener('click', exitARMode);

// Fire weapons
document.getElementById('btn-fire').addEventListener('click', fireWeapon);
document.getElementById('reticle').addEventListener('click', fireWeapon);

// Init call on load
window.addEventListener('load', () => {
  initMap();
  updateBestiaryUI();
  
  // Set button state for Real GPS on load
  const gpsBtn = document.getElementById('btn-gps-toggle');
  gpsBtn.innerText = 'REAL GPS';
  gpsBtn.classList.add('active');
});
