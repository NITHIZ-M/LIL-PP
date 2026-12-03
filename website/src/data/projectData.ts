export interface ComponentExplosionSpec {
  id: string;
  nodeName: string;
  stepNumber: string;
  title: string;
  subtitle: string;
  layer: 'Sensing' | 'Processing' | 'Power & Chassis' | 'Feedback';
  accentColor: string;
  costRs: number;
  highlight: string;
  specs: { label: string; value: string }[];
  description: string;
  paperNote: string;
  explodeOffset: [number, number, number];
  explodeRotation: [number, number, number];
  orbitAzimuth: number;
  orbitElevation: number;
  orbitRadius: number;
  calloutAnchor: [number, number, number];
}

export const HARDWARE_COMPONENTS: ComponentExplosionSpec[] = [
  {
    id: 'frame',
    nodeName: 'frame_chassis',
    stepNumber: '01',
    title: 'Smart Eyewear Frame & Conduit Pods',
    subtitle: 'Meta-Style Chassis · Internal Wire Channels & Dual PLA Pods',
    layer: 'Power & Chassis',
    accentColor: '#0866FF',
    costRs: 500,
    highlight: 'Sculpted brow & temple channels conceal power and GPIO wiring inside the frame',
    specs: [
      { label: 'Enclosure', value: 'Dual Left/Right PLA Pods' },
      { label: 'Frame', value: 'Curved acetate + brow conduit' },
      { label: 'Lenses', value: 'Anti-reflective smoked' },
      { label: 'Balance', value: 'Dual-temple weight split' },
    ],
    description:
      'Houses electronics inside balanced left and right temple PLA pods, with an internal brow-bridge conduit that explains the subtle frame thickness while keeping all wiring hidden.',
    paperNote:
      'Eye-level mounting captures signs and faces along natural gaze while routing power and data invisibly across the bridge.',
    explodeOffset: [0, 0.14, 0.55],
    explodeRotation: [0, 0, 0],
    orbitAzimuth: 0.62,
    orbitElevation: 0.34,
    orbitRadius: 4.35,
    calloutAnchor: [0, 0.22, 0.58],
  },
  {
    id: 'camera',
    nodeName: 'camera_module',
    stepNumber: '02',
    title: 'Front Camera (NoIR / OV2640)',
    subtitle: 'On-Demand Eye-Level Visual Capture',
    layer: 'Sensing',
    accentColor: '#F59E0B',
    costRs: 2800,
    highlight: '1600×1200 px capture for OCR & YOLO detection',
    specs: [
      { label: 'Sensor', value: 'NoIR Cam 3 / 2MP OV2640' },
      { label: 'Resolution', value: '1600 × 1200 px' },
      { label: 'Interface', value: '15-pin MIPI CSI-2' },
      { label: 'Capture', value: 'Voice or touch triggered' },
    ],
    description:
      'Mounted on the front brow corner to grab sharp frames on demand for text reading and object detection.',
    paperNote:
      'Selective OpenCV denoising boosts low-light OCR clarity without slowing clear shots.',
    explodeOffset: [0.48, 0.14, 0.98],
    explodeRotation: [0.04, 0.18, 0],
    orbitAzimuth: 0.62,
    orbitElevation: 0.22,
    orbitRadius: 1.85,
    calloutAnchor: [0.77, 0.14, 0.58],
  },
  {
    id: 'ribbon',
    nodeName: 'csi_ribbon',
    stepNumber: '03',
    title: 'MIPI CSI-2 Flex Ribbon',
    subtitle: 'Direct High-Speed Camera Bus',
    layer: 'Sensing',
    accentColor: '#EA580C',
    costRs: 0,
    highlight: 'Zero-lag wired DMA transfer from brow to temple',
    specs: [
      { label: 'Material', value: 'Kapton copper flex' },
      { label: 'Route', value: 'Brow camera → Pi CSI port' },
      { label: 'Transfer', value: 'Direct DMA raw stream' },
      { label: 'Lock', value: 'Strain-relieved ZIF latch' },
    ],
    description:
      'Links the front camera directly to the Raspberry Pi CSI port along the right temple with minimal delay.',
    paperNote:
      'Firm ZIF latch seating prevents silent camera drops during everyday head movement.',
    explodeOffset: [0.85, 0.36, 0.22],
    explodeRotation: [0, 0.12, 0.06],
    orbitAzimuth: 1.05,
    orbitElevation: 0.32,
    orbitRadius: 1.95,
    calloutAnchor: [0.91, 0.13, 0.15],
  },
  {
    id: 'pi',
    nodeName: 'raspberry_pi',
    stepNumber: '04',
    title: 'Raspberry Pi Zero 2 W',
    subtitle: 'Offline Quad-Core Edge AI Controller',
    layer: 'Processing',
    accentColor: '#10B981',
    costRs: 3200,
    highlight: '100% local AI execution—no internet required',
    specs: [
      { label: 'CPU', value: 'Quad-Core A53 @ 1 GHz' },
      { label: 'Memory', value: '512 MB · Wi-Fi + BT 4.2' },
      { label: 'Models', value: 'Tesseract · YOLO · Vosk · Argos' },
      { label: 'Scheduler', value: 'Single active module only' },
    ],
    description:
      'Runs OCR, object detection, speech, and translation locally on the right temple by loading only one model at a time.',
    paperNote:
      'Local processing keeps private photos on-device and works in basements, trains, or rural areas.',
    explodeOffset: [0.96, 0.12, -0.22],
    explodeRotation: [0, -0.15, 0],
    orbitAzimuth: 1.28,
    orbitElevation: 0.24,
    orbitRadius: 1.95,
    calloutAnchor: [0.85, 0.12, -0.02],
  },
  {
    id: 'touch_mic',
    nodeName: 'touch_mic_module',
    stepNumber: '05',
    title: 'TTP223 Touch & MEMS Mic',
    subtitle: 'Voice Commands + Silent Tap Fallback',
    layer: 'Sensing',
    accentColor: '#7C3AED',
    costRs: 50,
    highlight: 'Discreet ₹50 touch fallback for noisy or public spaces',
    specs: [
      { label: 'Touch IC', value: 'TTP223 Capacitive Pad' },
      { label: 'Microphone', value: 'Noise-reducing omnidirectional' },
      { label: 'Commands', value: 'Read · Detect · Translate · Stop' },
      { label: 'Fallback', value: 'Silent temple mode cycling' },
    ],
    description:
      'Pairs offline Vosk voice recognition with a flush left-temple touch pad for quiet, discreet mode switching.',
    paperNote:
      'Blind users told us they often prefer physical taps in public to avoid drawing attention.',
    explodeOffset: [-0.65, 0.32, 0.34],
    explodeRotation: [0, 0.12, -0.06],
    orbitAzimuth: -1.12,
    orbitElevation: 0.26,
    orbitRadius: 1.72,
    calloutAnchor: [-0.79, 0.11, 0.28],
  },
  {
    id: 'battery',
    nodeName: 'battery_power_module',
    stepNumber: '06',
    title: 'Li-Po, TP4056 & 5V Boost',
    subtitle: 'Counterbalanced Left-Temple Power Supply',
    layer: 'Power & Chassis',
    accentColor: '#EF4444',
    costRs: 1050,
    highlight: '3.7V cell stepped up to regulated 5V and wired across the brow to power the Pi',
    specs: [
      { label: 'Battery', value: '3.7V Li-Po (300–2500 mAh)' },
      { label: 'Regulator', value: 'TP4056 USB-C + 5V Boost' },
      { label: 'Output', value: '5V/GND bus across brow' },
      { label: 'Placement', value: 'Balances Pi weight on left arm' },
    ],
    description:
      'Tucked in the left rear temple to balance the Raspberry Pi, stepping 3.7V up to a protected 5V rail that feeds both the left sensors and the Pi Zero 2 W via internal frame wiring.',
    paperNote:
      'Task-on-demand execution cuts idle drain; routing power through the brow channel keeps left/right temple weight balanced.',
    explodeOffset: [-0.72, -0.10, -0.35],
    explodeRotation: [0, 0.16, 0],
    orbitAzimuth: -1.32,
    orbitElevation: 0.22,
    orbitRadius: 1.82,
    calloutAnchor: [-0.80, 0.11, -0.28],
  },
  {
    id: 'wiring',
    nodeName: 'internal_wiring_harness',
    stepNumber: '07',
    title: 'Internal Frame Power & GPIO Loom',
    subtitle: 'Hidden Brow-Bridge Conduit · 5V Power + Sensor Bus',
    layer: 'Power & Chassis',
    accentColor: '#E11D48',
    costRs: 0,
    highlight: 'Connects left-temple Li-Po (5V/GND) & Touch/Mic directly to Pi GPIO on the right',
    specs: [
      { label: 'Power Rails', value: 'Red +5V & Black GND leads' },
      { label: 'Signal Bus', value: 'Touch GPIO17 + Mic audio' },
      { label: 'Routing', value: 'Left arm → Brow → Right arm' },
      { label: 'Termination', value: 'JST power + 6-pin Pi GPIO' },
    ],
    description:
      'A 4-wire insulated micro-harness tucked inside the brow bridge and hinge channels—delivering regulated 5V power from the left battery and Touch/Mic signals straight to the Pi GPIO header.',
    paperNote:
      'Routing the 5V power and GPIO bus internally through the upper brow bridge avoids external cords while preserving temple symmetry.',
    explodeOffset: [0, 0.42, 0.16],
    explodeRotation: [0.06, 0, 0],
    orbitAzimuth: 0.44,
    orbitElevation: 0.58,
    orbitRadius: 2.95,
    calloutAnchor: [0.0, 0.186, 0.572],
  },
  {
    id: 'earbuds',
    nodeName: 'audio_earbuds',
    stepNumber: '08',
    title: 'Wireless Audio Earbuds',
    subtitle: 'Bluetooth Low-Latency Spoken Feedback',
    layer: 'Feedback',
    accentColor: '#0284C7',
    costRs: 900,
    highlight: 'Wire-free short cues preserve ambient street awareness',
    specs: [
      { label: 'Output', value: 'True wireless earbuds (BT)' },
      { label: 'Responses', value: 'Brief spatial phrases only' },
      { label: 'Cadence', value: 'Clear, unhurried speech rate' },
      { label: 'Safety', value: 'Leaves ambient sounds audible' },
    ],
    description:
      'True wireless earbuds deliver concise spoken alerts (“Door on the left”) over Bluetooth 4.2 without dangling cords or blocking traffic sounds.',
    paperNote:
      'Short cues recover faster from mistakes and keep users aware of surrounding hazards.',
    explodeOffset: [0, -0.62, -0.30],
    explodeRotation: [0.10, 0, 0],
    orbitAzimuth: 0.42,
    orbitElevation: -0.04,
    orbitRadius: 2.35,
    calloutAnchor: [0.58, -0.18, -0.42],
  },
];

export const BOM_ITEMS = [
  { id: 'pi', component: 'Raspberry Pi Zero 2 W', qty: 1, cost: 3200, color: '#10B981', role: 'Quad-core offline edge AI core' },
  { id: 'camera', component: 'Camera Module (NoIR / OV2640)', qty: 1, cost: 2800, color: '#F59E0B', role: 'Eye-level CSI visual capture' },
  { id: 'battery', component: 'Li-Po Battery + TP4056 Power', qty: 1, cost: 1050, color: '#EF4444', role: '3.7V cell (₹800) + USB-C charger (₹250)' },
  { id: 'earbuds', component: 'Wireless Audio Earbuds & Mic', qty: 1, cost: 900, color: '#0284C7', role: 'Voice input & wireless TTS audio' },
  { id: 'frame', component: '3D-Printed PLA Pod & Frame', qty: 1, cost: 500, color: '#0866FF', role: 'Wearable protective chassis' },
  { id: 'touch_mic', component: 'TTP223 Touch Sensor', qty: 1, cost: 50, color: '#7C3AED', role: 'Silent physical mode tap' },
];

export const COMPETITOR_PRICING = [
  { name: 'Sensory Steps (Prototype BOM)', priceRs: 8500, color: '#0866FF', tag: '42× Lower Cost' },
  { name: 'OrCam MyEye', priceRs: 358858, color: '#94A3B8', tag: 'Commercial Wearable' },
  { name: 'Envision Glasses', priceRs: 360544, color: '#64748B', tag: 'Commercial Wearable' },
];

export const SOFTWARE_PIPELINE = [
  {
    stage: '01 · Capture & Cleanup',
    badge: 'Fast Stage',
    scoreLabel: 'Adaptive Grayscale & Denoise',
    title: 'Conditioning Frames for Lighting',
    details: 'Grabs stills on demand and runs selective OpenCV denoising only when light is dim.',
    tech: ['OpenCV', 'MIPI CSI-2'],
    componentId: 'camera',
  },
  {
    stage: '02 · Visual Recognition',
    badge: 'Primary Compute',
    scoreLabel: 'Confidence Cutoff ≥ 0.50',
    title: 'Tesseract OCR & Object Detection',
    details: 'Extracts printed text and filters object detections into short spatial alerts.',
    tech: ['Tesseract OCR', 'YOLO / MobileNet'],
    componentId: 'pi',
  },
  {
    stage: '03 · Voice & Translation',
    badge: '4 Offline Commands',
    scoreLabel: '5 Offline Language Packs',
    title: 'Vosk Voice & Argos Translate',
    details: 'Recognizes 4 narrow commands offline and translates across English, Tamil, French, German & Japanese.',
    tech: ['Vosk ASR', 'Argos NMT'],
    componentId: 'touch_mic',
  },
  {
    stage: '04 · Spoken Output',
    badge: 'Primary Audio Step',
    scoreLabel: 'Ambient-Safe Short Cues',
    title: 'Concise Wireless Audio',
    details: 'Speaks brief phrases (“chair to the left”, “nothing recognized”) via wireless earbuds & FastAPI UI.',
    tech: ['Offline TTS', 'FastAPI UI'],
    componentId: 'earbuds',
  },
];

export const SYSTEM_LAYERS = [
  {
    layer: '01 · Sensing',
    title: 'Capture & Quiet Control',
    items: ['Eye-level brow camera', '4 offline voice commands', '₹50 TTP223 touch fallback'],
    componentId: 'camera',
  },
  {
    layer: '02 · Processing',
    title: 'Single-Task Edge AI',
    items: ['Pi Zero 2 W (1 GHz A53)', 'Runs 1 active model at a time', 'Works offline, keeps data local'],
    componentId: 'pi',
  },
  {
    layer: '03 · Power & Fit',
    title: 'Balanced Temple Weight',
    items: ['3.7V Li-Po + 5V boost on left arm', 'TP4056 USB-C charge guard', 'Internal brow wire loom + dual PLA pods'],
    componentId: 'battery',
  },
  {
    layer: '04 · Feedback',
    title: 'Wireless Spoken Cues',
    items: ['True wireless audio earbuds', 'Short ambient-safe phrases', 'Accessible FastAPI web UI'],
    componentId: 'earbuds',
  },
];

export const LATENCY_STAGES = [
  { label: 'Frame Capture', share: 8, tier: 'Fast', color: '#38BDF8', note: 'CSI-2 direct frame grab' },
  { label: 'Preprocessing', share: 10, tier: 'Fast', color: '#0866FF', note: 'Selective resize & threshold' },
  { label: 'AI Inference', share: 46, tier: 'Dominant', color: '#10B981', note: 'Tesseract OCR / YOLO on Pi CPU' },
  { label: 'Post-Cleanup', share: 6, tier: 'Fast', color: '#7C3AED', note: '0.50 confidence filter & phrase format' },
  { label: 'Speech Output', share: 30, tier: 'Dominant', color: '#F59E0B', note: 'Offline TTS synthesis & audio play' },
];

export const READINESS_SCORECARDS = [
  {
    label: 'Offline Core Autonomy',
    value: '100%',
    fill: 100,
    color: '#10B981',
    detail: '4/4 core tasks (OCR, Detection, Vosk, Argos) run locally without Wi-Fi',
  },
  {
    label: 'Table II Feature Coverage',
    value: '7 / 8',
    fill: 88,
    color: '#0866FF',
    detail: '7 active capabilities live; depth/haptic obstacle sensing planned next',
  },
  {
    label: 'User Need Validation',
    value: '77.8%',
    fill: 78,
    color: '#7C3AED',
    detail: '14 of 18 interviewed elders/caregivers confirmed demand for this aid',
  },
  {
    label: 'Confidence Safety Gate',
    value: '0.50 θ',
    fill: 50,
    color: '#F59E0B',
    detail: 'Suppresses low-score guesses; speaks “nothing recognized” instead',
  },
];

export const SDG_GOALS = [
  {
    goal: 'SDG 3',
    title: 'Good Health & Well-being',
    targets: ['Safe Navigation', 'Confidence', 'Emergency Support'],
    color: '#10B981',
  },
  {
    goal: 'SDG 8',
    title: 'Decent Work & Growth',
    targets: ['User Training', 'Employment', 'Accessibility'],
    color: '#0866FF',
  },
  {
    goal: 'SDG 10',
    title: 'Reduced Inequalities',
    targets: ['Info Equality', 'Community', 'Partnerships'],
    color: '#7C3AED',
  },
];

export const COMPARISON_ROWS = [
  { feature: 'Physical obstacle awareness', cane: 'Yes', app: 'Limited', sensory: 'Planned (Depth)' },
  { feature: 'Printed-text reading (OCR)', cane: 'No', app: 'Yes', sensory: 'Yes (Tesseract)' },
  { feature: 'Object recognition', cane: 'No', app: 'Yes', sensory: 'Yes (YOLO)' },
  { feature: 'Offline processing', cane: 'N/A', app: 'Limited', sensory: 'Yes (On-device)' },
  { feature: 'Open customizable code', cane: 'N/A', app: 'Limited', sensory: 'Yes (Modular)' },
  { feature: 'Voice + touch fallback', cane: 'N/A', app: 'Phone only', sensory: 'Yes (Vosk + TTP223)' },
];

export const PROJECT_META = {
  title: 'Sensory Steps',
  subtitle: 'A Synergistic Hybrid AI Framework Combining Vision, Speech, and Language for Assistive Interaction with the Visually Impaired',
  institution: 'Dept. of AI & Data Science · Sri Sairam Engineering College, Chennai',
  authors: ['Anirudh R K', 'Dakshini K', 'Dhivya S', 'Nithish M'],
  mentors: ['Ms. Annal Priyanga M', 'Ms. Varalakshmi K'],
  patent: {
    appNo: '202541114795 A',
    filingDate: '21/11/2025',
    pubDate: '16/01/2026',
    claims: 10,
    pages: 22,
  },
  survey: {
    totalInterviewed: 18,
    wantSolution: 14,
    wantPercent: 77.8,
    dontNeedCount: 4,
    dontNeedPercent: 22.2,
  },
  hackathon: '1st Prize — 24h Hackathon (Innovators Day 2025), SMVEC Puducherry',
  totalCostRs: 8500,
};
