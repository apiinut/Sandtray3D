export type Language = 'th' | 'en';

export interface Translations {
  lang: Language;
  // App / Brand
  appTitle: string;
  byAuthor: string;

  // TopBar
  sculpt: string;
  move: string;
  moveSelect: string;
  raise: string;
  dig: string;
  smooth: string;
  rake: string;
  water: string;
  waterHint: string;
  waterTooltip: string;
  size: string;
  brushSize: string;
  rakeGrooves: string;
  strength: string;
  brushSettings: string;
  reset: string;
  resetSand: string;
  resetSandTooltip: string;
  clear: string;
  clearObjects: string;
  clearObjectsTooltip: string;
  restart: string;
  restartTooltip: string;
  confirmRestart: string;
  confirmResetSandTitle: string;
  confirmResetSandMessage: string;
  confirmResetSandBtn: string;
  confirmClearObjectsTitle: string;
  confirmClearObjectsMessage: string;
  confirmClearObjectsBtn: string;
  confirmRestartTitle: string;
  confirmRestartMessage: string;
  confirmRestartBtn: string;
  confirmSaveBeforeAction: string;
  toastRestarted: string;
  undo: string;
  redo: string;
  lockCamera: string;
  unlockCamera: string;
  toastCameraLocked: string;
  toastCameraUnlocked: string;
  selectHint: string;

  // Mobile Dock
  miniatures: string;
  scene: string;
  sceneSettings: string;

  // ObjectSidebar
  searchMiniatures: string;
  all: string;
  key17: string;
  tapToPlace: string;
  clickOrDragToPlace: string;
  noMiniaturesFound: string;
  key17Tooltip: string;
  expandLibrary: string;
  collapseLibrary: string;
  closeMiniatures: string;

  // Categories
  categories: Record<string, string>;
  subcategories: Record<string, string>;

  // ObjectControlsBar
  rotX: string;
  rotY: string;
  rotZ: string;
  rotate: string;
  resetRotation: string;
  scale: string;
  height: string;
  copy: string;
  duplicate: string;
  delete: string;
  deselect: string;
  rotateLeft: string;
  rotateRight: string;
  freeRotate: string;
  fineTune: string;
  floatObject: string;
  dropObject: string;
  writeNote: string;
  writeNotePlaceholder: string;
  doneNote: string;
  clearNote: string;
  posture: string;
  customPosture: string;
  postures: Record<string, string>;
  shortcutRotate: string;
  shortcutPosture: string;
  shortcutMove: string;
  shortcutRemove: string;
  shortcutDeselect: string;

  // ScenePresetsBar
  cameraView: string;
  cameraPresets: Record<string, string>;
  trayColor: string;
  trayRimColor: string;
  trayInnerColor: string;
  trayFloorColor: string;
  custom: string;
  pickCustomColor: string;
  pickCustomInnerColor: string;
  pickCustomFloorColor: string;
  trayColors: Record<string, string>;
  trayInnerColors: Record<string, string>;
  sandTheme: string;
  sandThemes: Record<string, string>;
  fillWater: string;
  drainAllWater: string;
  trayShape: string;
  trayShapes: Record<string, string>;
  exportAndSave: string;
  save: string;
  load: string;
  takeSnapshot: string;
  recordVideo: string;
  stopRecording: string;
  recording: string;
  recordMicOn: string;
  recordMicOff: string;
  expandScene: string;
  collapseScene: string;
  closeSceneSettings: string;

  // SetupModal
  setupSubtitle: string;
  step1TrayShape: string;
  step2TrayColor: string;
  step3SandTheme: string;
  startSandtray: string;

  // Toasts
  toastSandReset: string;
  toastObjectsCleared: string;
  toastDigHoleFirst: string;
  toastHoleFilledWater: string;
  toastWaterDrained: string;
  toastWaterToolActive: string;
  toastAllWaterDrained: string;
  toastSceneSaved: string;
  toastInvalidSceneFile: string;
  toastSceneLoaded: string;
  toastSceneLoadedWithUnknown: (count: number) => string;
  toastParseError: string;
  toastSnapshotFailed: string;
  toastSnapshotDownloaded: string;
  toastRecordingStarted: string;
  toastRecordingStartedNoAudio: string;
  toastRecordingSaved: string;
  toastRecordingUnsupported: string;
  toastRecordingFailed: string;

  // Admin & Import GLB
  cancel: string;
  browse: string;
  adminMode: string;
  adminModeActive: string;
  adminModeTooltip: string;
  adminExitTooltip: string;
  adminModeTitle: string;
  adminModeSubtitle: string;
  adminPasswordLabel: string;
  adminPasswordPlaceholder: string;
  adminUnlock: string;
  adminInvalidPassword: string;
  adminNotConfigured: string;
  adminAuthFailed: string;
  addGlbObject: string;
  importGlbTitle: string;
  importGlbSubtitle: string;
  importBrowsePrompt: string;
  importBrowseHint: string;
  importChangeFile: string;
  importModelName: string;
  importModelNamePlaceholder: string;
  importCategory: string;
  importSubcategory: string;
  importSizeFactor: string;
  importMarkKey17: string;
  importSubmit: string;
  importUploading: string;
  importGlbOnlyError: string;
  importFileTooLarge: string;
  importUploadFailed: string;
  deleteCustomItem: string;
  confirmDeleteCustomItem: (name: string) => string;
  toastAdminEnabled: string;
  toastAdminDisabled: string;
  toastGlbImported: (name: string) => string;
  toastCustomItemDeleted: (name: string) => string;
  toastCustomItemDeleteFailed: string;

  // Admin: Edit Object & Manage Categories
  done: string;
  manageCategories: string;
  manageCategoriesTitle: string;
  manageCategoriesSubtitle: string;
  newCategoryPlaceholder: string;
  createCategory: string;
  renameCategory: string;
  categoryAlreadyExists: string;
  categoryNotEmptyError: (count: number) => string;
  confirmDeleteCategory: (name: string) => string;
  editObject: string;
  editObjectTitle: string;
  editObjectSubtitle: string;
  adminSaveFailed: string;
  toastObjectUpdated: (name: string) => string;
  toastCategoryCreated: (name: string) => string;
  toastCategoryRenamed: (name: string) => string;
  toastCategoryDeleted: (name: string) => string;

  // Live Session (Online Real-Time Viewing)
  liveSession: string;
  liveBtn: string;
  joinBtn: string;
  liveSessionHosting: string;
  liveSessionViewing: string;
  liveModalTitle: string;
  liveModalSubtitle: string;
  hostTabTitle: string;
  hostTabDesc: string;
  startLiveSession: string;
  joinTabTitle: string;
  joinTabDesc: string;
  roomCodeLabel: string;
  enterRoomCodePlaceholder: string;
  joinRoomBtn: string;
  shareLinkLabel: string;
  copyCode: string;
  copyShareLink: string;
  copied: string;
  stopHosting: string;
  leaveSession: string;
  liveBadge: string;
  viewOnlyBadge: string;
  viewersCount: (n: number) => string;
  followHostCamera: string;
  followingHostCamera: string;
  hostOffline: string;
  connectingLive: string;
  reconnectingLive: string;
  toastLiveStarted: (code: string) => string;
  toastJoinedLive: (code: string) => string;
  toastLiveEnded: string;
  toastLeftLive: string;
  toastHostClosedRoom: string;
  toastRoomNotFound: string;
  toastInvalidRoomCode: string;
  toastLiveNotConfigured: string;
  toastLinkCopied: string;
  toastCodeCopied: string;
  joinVoice: string;
  leaveVoice: string;
  voiceMicOn: string;
  voiceMicMuted: string;
  liveRecordPromptTitle: string;
  liveRecordPromptMessage: string;
  liveRecordConfirm: string;
  liveRecordDecline: string;
  snapshotPreviewTitle: string;
  snapshotLongPressHint: string;
  downloadImage: string;
  toastVoiceMicDenied: string;
  toastVoiceUnsupported: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    lang: 'en',
    appTitle: 'Sandtray 3D',
    byAuthor: 'by Muzzy',

    sculpt: 'Sculpt',
    move: 'Move',
    moveSelect: 'Move / Select',
    raise: 'Raise',
    dig: 'Dig',
    smooth: 'Smooth',
    rake: 'Rake',
    water: 'Water',
    waterHint: 'Click a dug hole to fill or drain water',
    waterTooltip: 'Click inside a dug hole to fill or drain water',
    size: 'Size',
    brushSize: 'Brush Size',
    rakeGrooves: 'Grooves',
    strength: 'Strength',
    brushSettings: 'Brush Size & Strength',
    reset: 'Reset',
    resetSand: 'Reset Sand',
    resetSandTooltip: 'Reset sand to flat',
    clear: 'Clear',
    clearObjects: 'Clear',
    clearObjectsTooltip: 'Clear all objects from tray',
    restart: 'Restart',
    restartTooltip: 'Restart from the beginning (reset tray, sand & objects)',
    confirmRestart: 'Start over from the beginning? All sand sculpting and placed objects will be reset.',
    confirmResetSandTitle: 'Reset Sand to Flat?',
    confirmResetSandMessage:
      'All sculpted sand terrain and water will be erased. If you have not saved your scene yet, please save it first before resetting.',
    confirmResetSandBtn: 'Reset Sand',
    confirmClearObjectsTitle: 'Clear All Objects?',
    confirmClearObjectsMessage:
      'All placed miniatures will be removed from the tray. If you have not saved your scene yet, please save it first before clearing.',
    confirmClearObjectsBtn: 'Clear Objects',
    confirmRestartTitle: 'Restart from the Beginning?',
    confirmRestartMessage:
      'All sand, water, objects, and tray settings will be permanently lost and cannot be undone. Please save your scene first if you want to keep it!',
    confirmRestartBtn: 'Restart Everything',
    confirmSaveBeforeAction: 'Save Scene First (JSON)',
    toastRestarted: 'Started a fresh sandtray',
    undo: 'Undo (Ctrl+Z)',
    redo: 'Redo (Ctrl+Y)',
    lockCamera: 'Lock tray rotation',
    unlockCamera: 'Unlock tray rotation',
    toastCameraLocked: 'Tray rotation locked',
    toastCameraUnlocked: 'Tray rotation unlocked',
    selectHint: 'Click to select · Drag to move · Middle-drag to orbit',

    miniatures: 'Miniatures',
    scene: 'Scene',
    sceneSettings: 'Scene Settings',

    searchMiniatures: 'Search miniatures...',
    all: 'All',
    key17: 'Key 17',
    tapToPlace: 'Tap an item to place onto the sand',
    clickOrDragToPlace: 'Click or drag onto the sand',
    noMiniaturesFound: 'No miniatures found',
    key17Tooltip: 'Significant Thesis Symbol (Appendix J)',
    expandLibrary: 'Expand miniature library',
    collapseLibrary: 'Collapse miniature library',
    closeMiniatures: 'Close miniatures',

    categories: {
      People: 'People',
      Animals: 'Animals',
      'Plants & Trees': 'Plants & Trees',
      Buildings: 'Buildings',
      Vehicles: 'Vehicles',
      'Food & Drinks': 'Food & Drinks',
      'Household & Tools': 'Household & Tools',
      'Weapons & Armor': 'Weapons & Armor',
      'Nature & Terrain': 'Nature & Terrain',
      'Fences & Outdoors': 'Fences & Outdoors',
      Space: 'Space',
      'Fantasy & Space': 'Space',
      'Spiritual - Mystical': 'Spiritual - Mystical',
      'Spiritual / Mystical': 'Spiritual - Mystical',
    },
    subcategories: {
      Figures: 'Figures',
      'Military & Weapons': 'Military & Weapons',
      'Objects & Furniture': 'Objects & Furniture',
      'Food & Drinks': 'Food & Drinks',
    },

    rotX: 'Rot X',
    rotY: 'Rot Y',
    rotZ: 'Rot Z',
    rotate: 'Rotate',
    resetRotation: 'Reset rotation',
    scale: 'Scale',
    height: 'Height',
    copy: 'Copy',
    duplicate: 'Duplicate',
    delete: 'Delete',
    deselect: 'Deselect',
    rotateLeft: 'Rotate left 45°',
    rotateRight: 'Rotate right 45° (R)',
    freeRotate: 'Free 3D Rotate (drag sphere)',
    fineTune: 'Size, Height & 360° Rotate',
    floatObject: 'Float',
    dropObject: 'Drop to Ground',
    writeNote: 'Write note',
    writeNotePlaceholder: 'Type your note here...',
    doneNote: 'Done',
    clearNote: 'Clear',
    posture: 'Posture (T)',
    customPosture: 'Custom',
    postures: {
      standing: 'Standing',
      faceUp: 'Face up',
      faceDown: 'Face down',
      leftSide: 'Left side',
      rightSide: 'Right side',
      upsideDown: 'Upside down',
    },
    shortcutRotate: 'rotate',
    shortcutPosture: 'posture',
    shortcutMove: 'move',
    shortcutRemove: 'remove',
    shortcutDeselect: 'deselect',

    cameraView: 'Camera View',
    cameraPresets: {
      perspective: 'Perspective',
      topDown: 'Top-Down',
      eyeLevel: 'Eye-Level',
    },
    trayColor: 'Tray Color',
    trayRimColor: 'Outer Rim',
    trayInnerColor: 'Inner Wall',
    trayFloorColor: 'Tray Bottom',
    custom: 'Custom',
    pickCustomColor: 'Pick custom tray rim color',
    pickCustomInnerColor: 'Pick custom inner wall color',
    pickCustomFloorColor: 'Pick custom tray bottom color',
    trayColors: {
      honey: 'Honey Wood',
      walnut: 'Dark Walnut',
      oak: 'Natural Oak',
      cream: 'Cream White',
      sage: 'Sage Green',
      slate: 'Slate Blue',
      terracotta: 'Terracotta',
      charcoal: 'Charcoal',
    },
    trayInnerColors: {
      pantone298c: 'Pantone 298 C',
      ocean: 'Classic Blue',
      sky: 'Soft Sky',
      wood: 'Natural Wood',
      sand: 'Warm Sand',
      sage: 'Sage Mist',
      charcoal: 'Charcoal',
      white: 'Pure White',
    },
    sandTheme: 'Sand Theme',
    sandThemes: {
      natural: 'Natural Sand',
      zen: 'White Zen Sand',
      earth: 'Dark Earth',
      snow: 'Snow',
    },
    fillWater: 'Fill Water (Click Hole)',
    drainAllWater: 'Drain All Water',
    trayShape: 'Tray Shape',
    trayShapes: {
      standard: 'Standard (49.5×72 cm)',
      rectangle: 'Rectangle',
      square: 'Square',
      circle: 'Circle',
      hexagon: 'Hexagon',
      octagon: 'Octagon',
    },
    exportAndSave: 'Export & Save',
    save: 'Save',
    load: 'Load',
    takeSnapshot: 'Take Snapshot',
    recordVideo: 'Record Video',
    stopRecording: 'Stop',
    recording: 'REC',
    recordMicOn: 'Mic ON (click to mute)',
    recordMicOff: 'Mic OFF (click to enable)',
    expandScene: 'Expand scene panel',
    collapseScene: 'Collapse scene panel',
    closeSceneSettings: 'Close scene settings',

    setupSubtitle: 'Choose your sandtray style to begin (changeable anytime)',
    step1TrayShape: '1. Tray Shape',
    step2TrayColor: '2. Choose Tray Color',
    step3SandTheme: '3. Sand Theme',
    startSandtray: 'Start Sandtray',

    toastSandReset: 'Sand reset to flat',
    toastObjectsCleared: 'All objects cleared',
    toastDigHoleFirst: 'Dig a hole first, then click inside it to fill water',
    toastHoleFilledWater: 'Hole filled with water',
    toastWaterDrained: 'Water drained from hole',
    toastWaterToolActive: 'Click inside a dug hole to fill or drain water',
    toastAllWaterDrained: 'All water drained',
    toastSceneSaved: 'Scene saved as JSON',
    toastInvalidSceneFile: 'Invalid scene file: heightmap mismatch or non-numeric values',
    toastSceneLoaded: 'Scene loaded',
    toastSceneLoadedWithUnknown: (count) =>
      `Scene loaded (${count} unknown item${count > 1 ? 's' : ''} replaced with rock)`,
    toastParseError: 'Could not parse JSON scene file',
    toastSnapshotFailed: 'Snapshot failed',
    toastSnapshotDownloaded: 'Snapshot downloaded',
    toastRecordingStarted: 'Video & audio recording started',
    toastRecordingStartedNoAudio: 'Video recording started (microphone unavailable)',
    toastRecordingSaved: 'Video saved',
    toastRecordingUnsupported: 'Video recording is not supported in this browser',
    toastRecordingFailed: 'Could not start video recording',

    cancel: 'Cancel',
    browse: 'Browse',
    adminMode: 'Admin',
    adminModeActive: 'Admin ON',
    adminModeTooltip: 'Enable Admin Mode to import .glb models',
    adminExitTooltip: 'Click to exit Admin Mode',
    adminModeTitle: 'Admin Mode',
    adminModeSubtitle: 'Enter admin password to manage .glb models',
    adminPasswordLabel: 'Admin Password',
    adminPasswordPlaceholder: 'Enter password...',
    adminUnlock: 'Unlock Admin Mode',
    adminInvalidPassword: 'Incorrect admin password',
    adminNotConfigured: 'ADMIN_PASSWORD is not configured on Cloudflare Pages yet',
    adminAuthFailed: 'Could not verify admin password',
    addGlbObject: 'Add .glb Object',
    importGlbTitle: 'Import .glb Object',
    importGlbSubtitle: 'Upload to Cloudflare R2 & update catalog JSON',
    importBrowsePrompt: 'Browse or drop a .glb file here',
    importBrowseHint: 'Binary glTF (.glb), up to 25 MB',
    importChangeFile: 'Click to change file',
    importModelName: 'Object Name',
    importModelNamePlaceholder: 'e.g. Wooden Chair',
    importCategory: 'Category',
    importSubcategory: 'Subcategory',
    importSizeFactor: 'Relative Size (sizeFactor)',
    importMarkKey17: 'Mark as Key 17 symbol',
    importSubmit: 'Upload & Add to Catalog',
    importUploading: 'Uploading to Cloudflare...',
    importGlbOnlyError: 'Please select a .glb file only',
    importFileTooLarge: 'File size exceeds 25 MB limit',
    importUploadFailed: 'Upload failed. Check Cloudflare R2 & Admin settings.',
    deleteCustomItem: 'Delete custom model',
    confirmDeleteCustomItem: (name) => `Delete "${name}" from Cloudflare catalog?`,
    toastAdminEnabled: 'Admin Mode enabled',
    toastAdminDisabled: 'Exited Admin Mode',
    toastGlbImported: (name) => `Added "${name}" to catalog`,
    toastCustomItemDeleted: (name) => `Deleted "${name}" from catalog`,
    toastCustomItemDeleteFailed: 'Could not delete item',

    done: 'Done',
    manageCategories: 'Categories',
    manageCategoriesTitle: 'Manage Categories',
    manageCategoriesSubtitle: 'Create new categories or rename existing ones',
    newCategoryPlaceholder: 'New category name...',
    createCategory: 'Add',
    renameCategory: 'Rename category',
    categoryAlreadyExists: 'This category already exists',
    categoryNotEmptyError: (count) => `Move ${count} item(s) out of this category before deleting`,
    confirmDeleteCategory: (name) => `Delete category "${name}"?`,
    editObject: 'Edit name / category',
    editObjectTitle: 'Edit Object',
    editObjectSubtitle: 'Rename object or move to another category',
    adminSaveFailed: 'Could not save changes to Cloudflare',
    toastObjectUpdated: (name) => `Updated "${name}"`,
    toastCategoryCreated: (name) => `Created category "${name}"`,
    toastCategoryRenamed: (name) => `Renamed category to "${name}"`,
    toastCategoryDeleted: (name) => `Deleted category "${name}"`,

    liveSession: 'Share Live',
    liveBtn: 'Live',
    joinBtn: 'Join',
    liveSessionHosting: 'Live Hosting',
    liveSessionViewing: 'Live Viewing',
    liveModalTitle: 'Live Sandtray Session',
    liveModalSubtitle: 'Share your sandtray in real time or join a room to observe',
    hostTabTitle: 'Host a Live Room',
    hostTabDesc:
      'Generate a 6-digit room code and shareable link so a therapist or observer can watch your sandtray live (View-Only).',
    startLiveSession: 'Start Live Session',
    joinTabTitle: 'Join a Live Room',
    joinTabDesc: 'Enter a 6-digit room code to watch another sandtray session in real time.',
    roomCodeLabel: '6-Digit Room Code',
    enterRoomCodePlaceholder: 'e.g. 482910',
    joinRoomBtn: 'Join Room',
    shareLinkLabel: 'Shareable Viewer Link',
    copyCode: 'Copy Code',
    copyShareLink: 'Copy Share Link',
    copied: 'Copied!',
    stopHosting: 'End Live Session',
    leaveSession: 'Leave Room',
    liveBadge: 'LIVE',
    viewOnlyBadge: 'View-Only',
    viewersCount: (n) => (n === 1 ? '1 viewer' : `${n} viewers`),
    followHostCamera: 'Follow Host Camera',
    followingHostCamera: 'Following Host',
    hostOffline: 'Host offline',
    connectingLive: 'Connecting...',
    reconnectingLive: 'Reconnecting...',
    toastLiveStarted: (code) => `Live room ${code} is open`,
    toastJoinedLive: (code) => `Joined live room ${code} (View-Only)`,
    toastLiveEnded: 'Live session ended',
    toastLeftLive: 'Left live room — restored your sandtray',
    toastHostClosedRoom: 'The host ended the live session',
    toastRoomNotFound: 'Live room not found or already closed',
    toastInvalidRoomCode: 'Please enter a 6-digit room code',
    toastLiveNotConfigured:
      'Live server is not configured yet (bind SANDTRAY_ROOMS Durable Object)',
    toastLinkCopied: 'Share link copied to clipboard',
    toastCodeCopied: 'Room code copied',
    joinVoice: 'Talk',
    leaveVoice: 'Leave Voice',
    voiceMicOn: 'Mic ON',
    voiceMicMuted: 'Muted',
    liveRecordPromptTitle: 'Record this Live Session?',
    liveRecordPromptMessage:
      'Would you like to record video (and audio) during this Live Session? The recording will save automatically when you stop or end the Live Session.',
    liveRecordConfirm: 'Start Recording',
    liveRecordDecline: 'Not Now',
    snapshotPreviewTitle: 'Snapshot Ready',
    snapshotLongPressHint: 'Press and hold the image to Save to Photos, or tap Download below.',
    downloadImage: 'Download Image',
    toastVoiceMicDenied: 'Microphone permission denied — allow mic access to talk',
    toastVoiceUnsupported: 'Voice chat is not supported in this browser (HTTPS required)',
  },

  th: {
    lang: 'th',
    appTitle: 'Sandtray 3D',
    byAuthor: 'โดย Muzzy',

    sculpt: 'ปั้นทราย',
    move: 'ย้ายวัตถุ',
    moveSelect: 'เลือก / ย้ายวัตถุ',
    raise: 'พูนทราย',
    dig: 'ขุดทราย',
    smooth: 'เกลี่ยเรียบ',
    rake: 'คราดทราย',
    water: 'เติมน้ำ',
    waterHint: 'คลิกในหลุมที่ขุดเพื่อเติมหรือระบายน้ำ',
    waterTooltip: 'คลิกในหลุมที่ขุดเพื่อเติมหรือระบายน้ำ',
    size: 'ขนาด',
    brushSize: 'ขนาดแปรง',
    rakeGrooves: 'จำนวนร่อง',
    strength: 'ความแรง',
    brushSettings: 'ขนาดและความแรงแปรง',
    reset: 'รีเซ็ต',
    resetSand: 'รีเซ็ตทราย',
    resetSandTooltip: 'ปรับทรายให้เรียบเหมือนเดิม',
    clear: 'ล้างวัตถุ',
    clearObjects: 'ล้างวัตถุทั้งหมด',
    clearObjectsTooltip: 'ลบวัตถุทั้งหมดออกจากถาด',
    restart: 'เริ่มใหม่',
    restartTooltip: 'เริ่มใหม่ตั้งแต่ต้น (รีเซ็ตถาด ทราย และวัตถุทั้งหมด)',
    confirmRestart: 'ต้องการเริ่มใหม่ตั้งแต่ต้นหรือไม่? ทรายและวัตถุทั้งหมดในฉากจะถูกรีเซ็ต',
    confirmResetSandTitle: 'ยืนยันรีเซ็ตทรายทั้งหมด?',
    confirmResetSandMessage:
      'ทรายที่ปั้นไว้และน้ำทั้งหมดจะหายไป หากยังไม่ได้บันทึกฉากไว้ ข้อมูลที่ปั้นจะหายไปทันที กรุณาบันทึกก่อนหากต้องการเก็บไว้',
    confirmResetSandBtn: 'ยืนยันรีเซ็ตทราย',
    confirmClearObjectsTitle: 'ยืนยันล้างวัตถุทั้งหมด?',
    confirmClearObjectsMessage:
      'วัตถุทั้งหมดที่จัดวางไว้ในถาดจะถูกลบออกทั้งหมด หากยังไม่ได้บันทึกฉากไว้ กรุณาบันทึกก่อนดำเนินการ',
    confirmClearObjectsBtn: 'ยืนยันล้างวัตถุ',
    confirmRestartTitle: 'ยืนยันเริ่มใหม่ตั้งแต่ต้น?',
    confirmRestartMessage:
      'ทราย น้ำ วัตถุทั้งหมด และการตั้งค่าถาดจะหายไปทั้งหมดและไม่สามารถกดย้อนกลับ (Undo) ได้ หากลืมเซฟข้อมูลจะหายทันที!',
    confirmRestartBtn: 'ยืนยันเริ่มใหม่ทั้งหมด',
    confirmSaveBeforeAction: 'บันทึกฉากเก็บไว้ก่อน (Save JSON)',
    toastRestarted: 'เริ่มถาดทรายใหม่เรียบร้อยแล้ว',
    undo: 'ย้อนกลับ (Ctrl+Z)',
    redo: 'ทำซ้ำ (Ctrl+Y)',
    lockCamera: 'ล็อคการหมุนถาด',
    unlockCamera: 'ปลดล็อคการหมุนถาด',
    toastCameraLocked: 'ล็อคการหมุนถาดแล้ว',
    toastCameraUnlocked: 'ปลดล็อคการหมุนถาดแล้ว',
    selectHint: 'คลิกเพื่อเลือก · ลากเพื่อย้าย · ลากปุ่มกลางเพื่อหมุนมุมกล้อง',

    miniatures: 'คลังวัตถุ',
    scene: 'ตั้งค่าฉาก',
    sceneSettings: 'ตั้งค่าฉาก',

    searchMiniatures: 'ค้นหาวัตถุ...',
    all: 'ทั้งหมด',
    key17: 'Key 17',
    tapToPlace: 'แตะที่วัตถุเพื่อวางลงในถาดทราย',
    clickOrDragToPlace: 'คลิกหรือลากวางลงในถาดทราย',
    noMiniaturesFound: 'ไม่พบวัตถุที่ค้นหา',
    key17Tooltip: 'สัญลักษณ์สำคัญทางสถิติจากงานวิจัย (Appendix J)',
    expandLibrary: 'ขยายคลังวัตถุ',
    collapseLibrary: 'ย่อคลังวัตถุ',
    closeMiniatures: 'ปิดคลังวัตถุ',

    categories: {
      People: 'ผู้คน',
      Animals: 'สัตว์',
      'Plants & Trees': 'ต้นไม้และพืช',
      Buildings: 'สิ่งปลูกสร้าง',
      Vehicles: 'ยานพาหนะ',
      'Food & Drinks': 'อาหารและเครื่องดื่ม',
      'Household & Tools': 'สิ่งของและอุปกรณ์',
      'Weapons & Armor': 'อาวุธและชุดเกราะ',
      'Nature & Terrain': 'ธรรมชาติและภูเขา',
      'Fences & Outdoors': 'รั้ว ป้าย และภูมิทัศน์',
      Space: 'อวกาศ',
      'Fantasy & Space': 'อวกาศ',
      'Spiritual - Mystical': 'จิตวิญญาณ',
      'Spiritual / Mystical': 'จิตวิญญาณ',
    },
    subcategories: {
      Figures: 'ตัวละคร/บุคคล',
      'Military & Weapons': 'ทหารและอาวุธ',
      'Objects & Furniture': 'สิ่งของและเฟอร์นิเจอร์',
      'Food & Drinks': 'อาหารและเครื่องดื่ม',
    },

    rotX: 'หมุน X',
    rotY: 'หมุน Y',
    rotZ: 'หมุน Z',
    rotate: 'หมุน',
    resetRotation: 'รีเซ็ตมุมหมุน',
    scale: 'ขนาด',
    height: 'ความสูง',
    copy: 'คัดลอก',
    duplicate: 'ทำซ้ำ',
    delete: 'ลบ',
    deselect: 'ยกเลิกการเลือก',
    rotateLeft: 'หมุนซ้าย 45°',
    rotateRight: 'หมุนขวา 45° (R)',
    freeRotate: 'หมุนอิสระ 3 มิติ (ลากวงแหวนรอบวัตถุ)',
    fineTune: 'ปรับขนาด ความสูง และหมุน 360°',
    floatObject: 'ลอย',
    dropObject: 'ตกลงพื้น',
    writeNote: 'เขียนข้อความ',
    writeNotePlaceholder: 'พิมพ์ข้อความบนกระดาษโน้ต...',
    doneNote: 'เสร็จสิ้น',
    clearNote: 'ล้าง',
    posture: 'ท่าทาง (T)',
    customPosture: 'ปรับเอง',
    postures: {
      standing: 'ยืนตรง',
      faceUp: 'นอนหงาย',
      faceDown: 'นอนคว่ำ',
      leftSide: 'ตะแคงซ้าย',
      rightSide: 'ตะแคงขวา',
      upsideDown: 'กลับหัว',
    },
    shortcutRotate: 'หมุน',
    shortcutPosture: 'ท่าทาง',
    shortcutMove: 'ย้าย',
    shortcutRemove: 'ลบ',
    shortcutDeselect: 'ยกเลิก',

    cameraView: 'มุมกล้อง',
    cameraPresets: {
      perspective: 'มุมมอง 3 มิติ',
      topDown: 'มองจากด้านบน',
      eyeLevel: 'ระดับสายตา',
    },
    trayColor: 'สีถาด',
    trayRimColor: 'สีขอบถาดด้านนอก',
    trayInnerColor: 'สีขอบด้านใน',
    trayFloorColor: 'สีก้นถาด',
    custom: 'กำหนดเอง',
    pickCustomColor: 'เลือกสีขอบถาดด้านนอกเอง',
    pickCustomInnerColor: 'เลือกสีขอบด้านในเอง',
    pickCustomFloorColor: 'เลือกสีก้นถาดเอง',
    trayColors: {
      honey: 'ไม้สีน้ำผึ้ง',
      walnut: 'ไม้วอลนัทเข้ม',
      oak: 'ไม้โอ๊คธรรมชาติ',
      cream: 'ขาวครีม',
      sage: 'เขียวเสจ',
      slate: 'ฟ้าหม่น',
      terracotta: 'ดินเผา',
      charcoal: 'เทาชาร์โคล',
    },
    trayInnerColors: {
      pantone298c: 'ฟ้า Pantone 298 C',
      ocean: 'น้ำเงินคลาสสิก',
      sky: 'ฟ้าอ่อน',
      wood: 'ไม้ธรรมชาติ',
      sand: 'สีทรายอุ่น',
      sage: 'เขียวเสจ',
      charcoal: 'เทาชาร์โคล',
      white: 'ขาวล้วน',
    },
    sandTheme: 'สีและชนิดทราย',
    sandThemes: {
      natural: 'ทรายธรรมชาติ',
      zen: 'ทรายขาวเซน',
      earth: 'ดินสีเข้ม',
      snow: 'หิมะ',
    },
    fillWater: 'เติมน้ำ (คลิกที่หลุม)',
    drainAllWater: 'ระบายน้ำทั้งหมด',
    trayShape: 'รูปทรงถาด',
    trayShapes: {
      standard: 'มาตรฐาน (49.5×72 ซม.)',
      rectangle: 'สี่เหลี่ยมผืนผ้า',
      square: 'สี่เหลี่ยมจัตุรัส',
      circle: 'วงกลม',
      hexagon: 'หกเหลี่ยม',
      octagon: 'แปดเหลี่ยม',
    },
    exportAndSave: 'บันทึกและส่งออก',
    save: 'บันทึก',
    load: 'เปิดไฟล์',
    takeSnapshot: 'ถ่ายภาพนิ่ง',
    recordVideo: 'บันทึกวิดีโอ',
    stopRecording: 'หยุด',
    recording: 'บันทึก',
    recordMicOn: 'ไมค์เปิด (คลิกเพื่อปิดไมค์)',
    recordMicOff: 'ไมค์ปิด (คลิกเพื่อเปิดไมค์)',
    expandScene: 'ขยายแผงตั้งค่าฉาก',
    collapseScene: 'ย่อแผงตั้งค่าฉาก',
    closeSceneSettings: 'ปิดตั้งค่าฉาก',

    setupSubtitle: 'เลือกรูปแบบถาดทรายเพื่อเริ่มต้น (เปลี่ยนได้ตลอดเวลา)',
    step1TrayShape: '1. รูปทรงถาด',
    step2TrayColor: '2. เลือกสีขอบถาด',
    step3SandTheme: '3. ชนิดของทราย',
    startSandtray: 'เริ่มใช้งานถาดทราย',

    toastSandReset: 'ปรับทรายเรียบเรียบร้อยแล้ว',
    toastObjectsCleared: 'ลบวัตถุทั้งหมดแล้ว',
    toastDigHoleFirst: 'กรุณาขุดหลุมก่อน แล้วคลิกในหลุมเพื่อเติมน้ำ',
    toastHoleFilledWater: 'เติมน้ำลงในหลุมแล้ว',
    toastWaterDrained: 'ระบายน้ำออกจากหลุมแล้ว',
    toastWaterToolActive: 'คลิกในหลุมที่ขุดเพื่อเติมหรือระบายน้ำ',
    toastAllWaterDrained: 'ระบายน้ำทั้งหมดแล้ว',
    toastSceneSaved: 'บันทึกฉากเป็นไฟล์ JSON แล้ว',
    toastInvalidSceneFile: 'ไฟล์ไม่ถูกต้อง: ข้อมูลความสูงทรายไม่ตรงรูปแบบ',
    toastSceneLoaded: 'โหลดฉากเรียบร้อยแล้ว',
    toastSceneLoadedWithUnknown: (count) =>
      `โหลดฉากแล้ว (แทนที่วัตถุที่ไม่รู้จัก ${count} ชิ้นด้วยก้อนหิน)`,
    toastParseError: 'ไม่สามารถอ่านไฟล์ JSON ได้',
    toastSnapshotFailed: 'ถ่ายภาพไม่สำเร็จ',
    toastSnapshotDownloaded: 'ดาวน์โหลดภาพนิ่งแล้ว',
    toastRecordingStarted: 'เริ่มบันทึกวิดีโอพร้อมเสียงแล้ว',
    toastRecordingStartedNoAudio: 'เริ่มบันทึกวิดีโอแล้ว (ไม่ได้เปิดไมโครโฟน)',
    toastRecordingSaved: 'บันทึกไฟล์วิดีโอเรียบร้อยแล้ว',
    toastRecordingUnsupported: 'เบราว์เซอร์นี้ไม่รองรับการบันทึกวิดีโอ',
    toastRecordingFailed: 'ไม่สามารถเริ่มบันทึกวิดีโอได้',

    cancel: 'ยกเลิก',
    browse: 'เลือกไฟล์',
    adminMode: 'แอดมิน',
    adminModeActive: 'โหมดแอดมิน',
    adminModeTooltip: 'เปิดโหมดแอดมินเพื่อเพิ่มไฟล์โมเดล .glb',
    adminExitTooltip: 'คลิกเพื่อออกจากโหมดแอดมิน',
    adminModeTitle: 'เข้าสู่โหมดแอดมิน',
    adminModeSubtitle: 'กรอกรหัสผ่านแอดมินเพื่อจัดการและนำเข้าไฟล์ .glb',
    adminPasswordLabel: 'รหัสผ่านแอดมิน',
    adminPasswordPlaceholder: 'กรอกรหัสผ่าน...',
    adminUnlock: 'เปิดใช้งานโหมดแอดมิน',
    adminInvalidPassword: 'รหัสผ่านแอดมินไม่ถูกต้อง',
    adminNotConfigured: 'ยังไม่ได้ตั้งค่า ADMIN_PASSWORD บน Cloudflare Pages',
    adminAuthFailed: 'ไม่สามารถตรวจสอบรหัสผ่านแอดมินได้',
    addGlbObject: 'เพิ่มโมเดล .glb',
    importGlbTitle: 'นำเข้าไฟล์โมเดล .glb',
    importGlbSubtitle: 'อัปโหลดเข้า Cloudflare R2 และอัปเดต catalog JSON อัตโนมัติ',
    importBrowsePrompt: 'กดเลือกไฟล์ หรือลากไฟล์ .glb มาวางที่นี่',
    importBrowseHint: 'รองรับไฟล์ .glb ขนาดไม่เกิน 25 MB',
    importChangeFile: 'คลิกเพื่อเปลี่ยนไฟล์',
    importModelName: 'ชื่อวัตถุ',
    importModelNamePlaceholder: 'เช่น เก้าอี้ไม้ / Wooden Chair',
    importCategory: 'หมวดหมู่ (Category)',
    importSubcategory: 'หมวดหมู่ย่อย (Subcategory)',
    importSizeFactor: 'สัดส่วนขนาดวัตถุ (sizeFactor)',
    importMarkKey17: 'ระบุเป็นสัญลักษณ์สำคัญ Key 17',
    importSubmit: 'อัปโหลดและเพิ่มลงคลังวัตถุ',
    importUploading: 'กำลังอัปโหลดเข้า Cloudflare...',
    importGlbOnlyError: 'กรุณาเลือกไฟล์นามสกุล .glb เท่านั้น',
    importFileTooLarge: 'ขนาดไฟล์เกิน 25 MB',
    importUploadFailed: 'อัปโหลดไม่สำเร็จ กรุณาตรวจสอบการตั้งค่า Cloudflare R2',
    deleteCustomItem: 'ลบโมเดลที่เพิ่มเอง',
    confirmDeleteCustomItem: (name) => `ต้องการลบ "${name}" ออกจากคลัง Cloudflare หรือไม่?`,
    toastAdminEnabled: 'เปิดใช้งานโหมดแอดมินแล้ว',
    toastAdminDisabled: 'ออกจากโหมดแอดมินแล้ว',
    toastGlbImported: (name) => `เพิ่ม "${name}" เข้าคลังวัตถุเรียบร้อยแล้ว`,
    toastCustomItemDeleted: (name) => `ลบ "${name}" ออกจากคลังวัตถุแล้ว`,
    toastCustomItemDeleteFailed: 'ไม่สามารถลบรายการได้',

    done: 'เสร็จสิ้น',
    manageCategories: 'จัดการหมวดหมู่',
    manageCategoriesTitle: 'จัดการหมวดหมู่ (Category)',
    manageCategoriesSubtitle: 'สร้างหมวดหมู่ใหม่ หรือเปลี่ยนชื่อหมวดหมู่เดิม',
    newCategoryPlaceholder: 'ชื่อหมวดหมู่ใหม่...',
    createCategory: 'สร้าง',
    renameCategory: 'เปลี่ยนชื่อหมวดหมู่',
    categoryAlreadyExists: 'มีหมวดหมู่นี้อยู่แล้ว',
    categoryNotEmptyError: (count) => `ยังมีวัตถุอยู่ในหมวดนี้ ${count} ชิ้น กรุณาย้ายออกก่อนลบ`,
    confirmDeleteCategory: (name) => `ต้องการลบหมวดหมู่ "${name}" หรือไม่?`,
    editObject: 'แก้ไขชื่อ / ย้ายหมวดหมู่',
    editObjectTitle: 'แก้ไขข้อมูลวัตถุ',
    editObjectSubtitle: 'เปลี่ยนชื่อวัตถุ หรือย้ายไปยังหมวดหมู่อื่น',
    adminSaveFailed: 'ไม่สามารถบันทึกข้อมูลเข้า Cloudflare ได้',
    toastObjectUpdated: (name) => `อัปเดต "${name}" เรียบร้อยแล้ว`,
    toastCategoryCreated: (name) => `สร้างหมวดหมู่ "${name}" แล้ว`,
    toastCategoryRenamed: (name) => `เปลี่ยนชื่อหมวดหมู่เป็น "${name}" แล้ว`,
    toastCategoryDeleted: (name) => `ลบหมวดหมู่ "${name}" แล้ว`,

    liveSession: 'เปิดห้องดูสด',
    liveBtn: 'เปิด Live',
    joinBtn: 'เข้าร่วม',
    liveSessionHosting: 'กำลังเปิดดูสด',
    liveSessionViewing: 'กำลังรับชมสด',
    liveModalTitle: 'ห้องดูสดถาดทราย (Live Session)',
    liveModalSubtitle: 'แชร์ถาดทรายให้ผู้ชมดูแบบเรียลไทม์ หรือกรอกรหัสเพื่อเข้าชม',
    hostTabTitle: 'เปิดห้องดูสด (สำหรับเจ้าของถาด)',
    hostTabDesc:
      'สร้างรหัสห้อง 6 หลักและลิงก์แชร์ เพื่อให้ผู้ชมหรือนักบำบัดเข้ามาดูการปั้นทรายและวางโมเดลแบบสด ๆ (ดูอย่างเดียว)',
    startLiveSession: 'เปิดห้องดูสด (Share Live)',
    joinTabTitle: 'เข้าร่วมดูสด (สำหรับผู้ชม / นักบำบัด)',
    joinTabDesc: 'กรอกรหัสห้อง 6 หลักเพื่อเข้าชมถาดทรายของเจ้าของห้องแบบเรียลไทม์',
    roomCodeLabel: 'รหัสห้อง 6 หลัก',
    enterRoomCodePlaceholder: 'เช่น 482910',
    joinRoomBtn: 'เข้าร่วมดูสด',
    shareLinkLabel: 'ลิงก์สำหรับส่งให้ผู้ชม',
    copyCode: 'คัดลอกรหัส',
    copyShareLink: 'คัดลอกลิงก์แชร์',
    copied: 'คัดลอกแล้ว!',
    stopHosting: 'ปิดห้องดูสด',
    leaveSession: 'ออกจากห้อง',
    liveBadge: 'สด',
    viewOnlyBadge: 'โหมดดูสด (View-Only)',
    viewersCount: (n) => `ผู้ชม ${n} คน`,
    followHostCamera: 'ตามมุมกล้องผู้เล่น',
    followingHostCamera: 'กำลังตามมุมกล้องผู้เล่น',
    hostOffline: 'เจ้าของห้องออฟไลน์ชั่วคราว',
    connectingLive: 'กำลังเชื่อมต่อ...',
    reconnectingLive: 'กำลังเชื่อมต่อใหม่...',
    toastLiveStarted: (code) => `เปิดห้องดูสดรหัส ${code} แล้ว`,
    toastJoinedLive: (code) => `เข้าร่วมห้องดูสด ${code} แล้ว (ดูอย่างเดียว)`,
    toastLiveEnded: 'ปิดห้องดูสดเรียบร้อยแล้ว',
    toastLeftLive: 'ออกจากห้องดูสดแล้ว — คืนค่าถาดทรายของคุณเรียบร้อย',
    toastHostClosedRoom: 'เจ้าของห้องปิดการดูสดแล้ว',
    toastRoomNotFound: 'ไม่พบห้องดูสดรหัสนี้ หรือห้องถูกปิดไปแล้ว',
    toastInvalidRoomCode: 'กรุณากรอกรหัสห้องเป็นตัวเลข 6 หลัก',
    toastLiveNotConfigured:
      'ยังไม่ได้เชื่อมต่อ Live Server (กรุณาผูก SANDTRAY_ROOMS Durable Object)',
    toastLinkCopied: 'คัดลอกลิงก์แชร์ห้องดูสดแล้ว',
    toastCodeCopied: 'คัดลอกรหัสห้องแล้ว',
    joinVoice: 'เปิดไมค์คุย',
    leaveVoice: 'ปิดการสนทนา',
    voiceMicOn: 'ไมค์เปิด',
    voiceMicMuted: 'ปิดไมค์อยู่',
    liveRecordPromptTitle: 'บันทึกวิดีโอระหว่าง Live ไหม?',
    liveRecordPromptMessage:
      'ต้องการบันทึกวิดีโอ (พร้อมเสียง) ระหว่าง Live Session นี้หรือไม่? ระบบจะเซฟไฟล์วิดีโอให้อัตโนมัติเมื่อกดหยุดหรือจบ Live',
    liveRecordConfirm: 'บันทึกวิดีโอ',
    liveRecordDecline: 'ไม่บันทึก',
    snapshotPreviewTitle: 'ภาพถ่ายพร้อมบันทึกแล้ว',
    snapshotLongPressHint: 'แตะค้างที่รูปภาพด้านบนเพื่อ "บันทึกลงรูปภาพ" (Save to Photos) หรือกดปุ่มดาวน์โหลดด้านล่าง',
    downloadImage: 'ดาวน์โหลดรูปภาพ',
    toastVoiceMicDenied: 'ไม่ได้รับสิทธิ์ใช้ไมโครโฟน กรุณาอนุญาตไมค์เพื่อสนทนา',
    toastVoiceUnsupported: 'เบราว์เซอร์ไม่รองรับการคุยด้วยเสียง (ต้องเปิดผ่าน HTTPS)',
  },
};
