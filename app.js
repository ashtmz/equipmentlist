const STORAGE_KEYS = {
  equipment: "equipment-manager-equipment",
  history: "equipment-manager-history",
  nextId: "equipment-manager-next-id",
  selectionProjects: "equipment-manager-selection-projects",
  dependencyRules: "equipment-manager-dependency-rules",
  packs: "equipment-manager-packs",
  estimateProjects: "equipment-manager-estimate-projects",
  extraFeeTemplates: "equipment-manager-extra-fee-templates",
  appSettings: "equipment-manager-app-settings",
};

const LEGACY_SAMPLE_EQUIPMENT = [
  { id: 1, manufacturer: "SHURE", name: "SM58", genre: "マイク", types: ["ボーカル"], stock: 8, price: 0, notes: "定番ダイナミックマイク", imageUrl: "", imageFileData: "", imageFileName: "", manualUrl: "", manualFileData: "", manualFileName: "", ownerships: [{ name: "音響部", qty: 8 }] },
  { id: 2, manufacturer: "SENNHEISER", name: "e935", genre: "マイク", types: ["ボーカル"], stock: 4, price: 0, notes: "", imageUrl: "", imageFileData: "", imageFileName: "", manualUrl: "", manualFileData: "", manualFileName: "", ownerships: [{ name: "音響部", qty: 4 }] },
  { id: 3, manufacturer: "DPA", name: "4099", genre: "マイク", types: ["楽器収音"], stock: 6, price: 0, notes: "クリップ式コンデンサー", imageUrl: "", imageFileData: "", imageFileName: "", manualUrl: "", manualFileData: "", manualFileName: "", ownerships: [{ name: "音響部", qty: 6 }] },
  { id: 4, manufacturer: "YAMAHA", name: "CL5", genre: "ミキサー", types: ["PA"], stock: 1, price: 0, notes: "デジタルコンソール", imageUrl: "", imageFileData: "", imageFileName: "", manualUrl: "", manualFileData: "", manualFileName: "", ownerships: [{ name: "音響部", qty: 1 }] },
  { id: 5, manufacturer: "QSC", name: "K12.2", genre: "スピーカー", types: ["PA"], stock: 4, price: 0, notes: "パワードスピーカー", imageUrl: "", imageFileData: "", imageFileName: "", manualUrl: "", manualFileData: "", manualFileName: "", ownerships: [{ name: "音響部", qty: 4 }] },
  { id: 6, manufacturer: "ETC", name: "Ion Xe", genre: "調光卓", types: ["照明"], stock: 1, price: 0, notes: "", imageUrl: "", imageFileData: "", imageFileName: "", manualUrl: "", manualFileData: "", manualFileName: "", ownerships: [{ name: "照明部", qty: 1 }] },
  { id: 7, manufacturer: "ETC", name: "Source Four", genre: "灯体", types: ["照明"], stock: 12, price: 0, notes: "750W エリスポ", imageUrl: "", imageFileData: "", imageFileName: "", manualUrl: "", manualFileData: "", manualFileName: "", ownerships: [{ name: "照明部", qty: 12 }] },
  { id: 8, manufacturer: "Blackmagic Design", name: "ATEM Mini Extreme", genre: "スイッチャー", types: ["映像", "配信"], stock: 2, price: 0, notes: "配信用", imageUrl: "", imageFileData: "", imageFileName: "", manualUrl: "", manualFileData: "", manualFileName: "", ownerships: [{ name: "映像部", qty: 2 }] },
  { id: 9, manufacturer: "Canon", name: "XA75", genre: "カメラ", types: ["映像"], stock: 3, price: 0, notes: "業務用カムコーダー", imageUrl: "", imageFileData: "", imageFileName: "", manualUrl: "", manualFileData: "", manualFileName: "", ownerships: [{ name: "映像部", qty: 3 }] },
  { id: 10, manufacturer: "Sennheiser", name: "EW-D", genre: "ワイヤレス", types: ["PA"], stock: 6, price: 0, notes: "デジタルワイヤレスシステム", imageUrl: "", imageFileData: "", imageFileName: "", manualUrl: "", manualFileData: "", manualFileName: "", ownerships: [{ name: "音響部", qty: 6 }] },
];

const INITIAL_EQUIPMENT = [];

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    return fallback;
  }
}

function toPositiveInt(value, fallback = 0) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function createAppSettings(seed = {}) {
  const pageTitle = String(seed?.pageTitle ?? APP_CONFIG.pageTitle ?? "機材管理ボード").trim();
  return {
    pageTitle: pageTitle || "機材管理ボード",
    estimatePageSettings: createEstimateExportSettings(seed?.estimatePageSettings || {}),
  };
}

function createEstimateExportSettings(seed = {}) {
  return {
    showCostPrice: Boolean(seed?.showCostPrice),
    showStock: Boolean(seed?.showStock),
    ignoreStockLimit: Boolean(seed?.showStock) ? false : Boolean(seed?.ignoreStockLimit),
    showAdjustments: Boolean(seed?.showAdjustments),
  };
}

const APP_CONFIG = window.APP_CONFIG ?? {};
const SHARED_STORE_CONFIG = APP_CONFIG.sharedStore ?? {};
const REMOTE_STORE = {
  mode: String(SHARED_STORE_CONFIG.mode || "").trim(),
  webAppUrl: String(SHARED_STORE_CONFIG.webAppUrl || "").trim(),
  pollMs: Math.max(3000, toPositiveInt(SHARED_STORE_CONFIG.pollMs, 8000)),
};

function isRemoteStoreEnabled() {
  return REMOTE_STORE.mode === "apps-script" && Boolean(REMOTE_STORE.webAppUrl);
}

function mergeOwnerships(ownerships) {
  const merged = new Map();

  ownerships.forEach((entry) => {
    const name = String(entry?.name ?? "").trim();
    const qty = toPositiveInt(entry?.qty, 0);
    if (!name) {
      return;
    }
    merged.set(name, (merged.get(name) ?? 0) + qty);
  });

  return Array.from(merged.entries()).map(([name, qty]) => ({ name, qty }));
}

function normalizeOwnerships(rawOwnerships, fallbackOwner, fallbackStock) {
  const merged = mergeOwnerships(Array.isArray(rawOwnerships) ? rawOwnerships : []);

  if (merged.length > 0) {
    return merged;
  }

  const stock = toPositiveInt(fallbackStock, 0);
  return [{ name: String(fallbackOwner || "未設定").trim() || "未設定", qty: stock }];
}

function normalizeEquipment(item, index) {
  const ownerships = normalizeOwnerships(item?.ownerships, item?.owner, item?.stock);
  const ownershipTotal = ownerships.reduce((sum, entry) => sum + entry.qty, 0);
  const stock = ownershipTotal;
  const rawName = String(item?.name ?? "").trim();
  const rawManufacturer = String(item?.manufacturer ?? "").trim();
  const nameParts = rawName.split(/\s+/).filter(Boolean);
  const manufacturer = rawManufacturer || (nameParts.length >= 2 ? nameParts[0] : "");
  const name = rawManufacturer
    ? rawName
    : nameParts.length >= 2
      ? nameParts.slice(1).join(" ")
      : rawName;
  const rawGenres = Array.isArray(item?.genres) ? item.genres : [item?.genre ?? ""];
  const genres = [...new Set(rawGenres.map((entry) => String(entry ?? "").trim()).filter(Boolean))];
  const rawTypes = Array.isArray(item?.types) ? item.types : [item?.type ?? item?.purpose ?? ""];
  const types = [...new Set(rawTypes.map((entry) => String(entry ?? "").trim()).filter(Boolean))];

  return {
    id: toPositiveInt(item?.id, index + 1),
    createdAt: String(item?.createdAt ?? "").trim(),
    manufacturer,
    name,
    genres,
    genre: genres[0] || "",
    types,
    stock,
    price: toPositiveInt(item?.price, 0),
    notes: String(item?.notes ?? "").trim(),
    isNetPrice: Boolean(item?.isNetPrice),
    priceLower: toPositiveInt(item?.priceLower, 0),
    imageUrl: String(item?.imageUrl ?? "").trim(),
    imageFileData: String(item?.imageFileData ?? "").trim(),
    imageFileName: String(item?.imageFileName ?? "").trim(),
    manualUrl: String(item?.manualUrl ?? "").trim(),
    manualFileData: String(item?.manualFileData ?? "").trim(),
    manualFileName: String(item?.manualFileName ?? "").trim(),
    ownerships,
  };
}

function buildEquipmentSignature(equipment) {
  return (Array.isArray(equipment) ? equipment : [])
    .map((item) => {
      const ownershipSignature = (item.ownerships || [])
        .map((entry) => `${String(entry.name || "").trim()}:${toPositiveInt(entry.qty, 0)}`)
        .sort()
        .join(",");
      return [
        toPositiveInt(item.id, 0),
        String(item.manufacturer || "").trim(),
        String(item.name || "").trim(),
        toPositiveInt(item.stock, 0),
        ownershipSignature,
      ].join("|");
    })
    .sort()
    .join("||");
}

const LEGACY_SAMPLE_SIGNATURE = buildEquipmentSignature(LEGACY_SAMPLE_EQUIPMENT.map(normalizeEquipment));
const LEGACY_SAMPLE_KEY_SET = new Set(
  LEGACY_SAMPLE_EQUIPMENT
    .map((item, index) => normalizeEquipment(item, index))
    .map((item) => `${item.id}|${String(item.manufacturer || "").trim()}|${String(item.name || "").trim()}`)
);

function getLegacySampleKey(item) {
  return `${toPositiveInt(item?.id, 0)}|${String(item?.manufacturer || "").trim()}|${String(item?.name || "").trim()}`;
}

function purgeLegacySampleEquipmentFromSnapshot(snapshot) {
  if (!snapshot) {
    return { snapshot, stripped: false };
  }

  const equipment = Array.isArray(snapshot.equipment) ? snapshot.equipment : [];
  const removedIds = new Set(
    equipment
      .filter((item) => LEGACY_SAMPLE_KEY_SET.has(getLegacySampleKey(item)))
      .map((item) => toPositiveInt(item.id, 0))
      .filter((id) => id > 0)
  );

  if (removedIds.size === 0) {
    return { snapshot, stripped: false };
  }

  const nextEquipment = equipment.filter((item) => !removedIds.has(toPositiveInt(item.id, 0)));
  const nextPacks = (Array.isArray(snapshot.packs) ? snapshot.packs : []).map((pack) => ({
    ...pack,
    items: (Array.isArray(pack.items) ? pack.items : []).filter((entry) => !removedIds.has(toPositiveInt(entry.equipId, 0))),
  }));
  const nextHistory = (Array.isArray(snapshot.history) ? snapshot.history : []).filter((entry) => !removedIds.has(toPositiveInt(entry.equipId, 0)));
  const nextEstimateProjects = (Array.isArray(snapshot.estimateProjects) ? snapshot.estimateProjects : []).map((project) => ({
    ...project,
    items: (Array.isArray(project.items) ? project.items : []).filter((entry) => !removedIds.has(toPositiveInt(entry.equipId, 0))),
  }));
  const nextSelectionProjects = (Array.isArray(snapshot.selectionProjects) ? snapshot.selectionProjects : []).map((project) => ({
    ...project,
    items: (Array.isArray(project.items) ? project.items : []).filter((entry) => !removedIds.has(toPositiveInt(entry.equipId, 0))),
  }));
  const nextDependencyRules = (Array.isArray(snapshot.dependencyRules) ? snapshot.dependencyRules : []).filter((rule) => (
    !removedIds.has(toPositiveInt(rule.sourceEquipId, 0)) && !removedIds.has(toPositiveInt(rule.targetEquipId, 0))
  ));
  const maxId = nextEquipment.reduce((max, item) => Math.max(max, toPositiveInt(item.id, 0)), 0);

  return {
    stripped: true,
    snapshot: {
      ...snapshot,
      equipment: nextEquipment,
      packs: nextPacks,
      history: nextHistory,
      estimateProjects: nextEstimateProjects,
      selectionProjects: nextSelectionProjects,
      dependencyRules: nextDependencyRules,
      nextId: nextEquipment.length === 0
        ? 1
        : Math.max(toPositiveInt(snapshot.nextId, maxId + 1), maxId + 1),
    },
  };
}

function shouldStripLegacySampleState(snapshot) {
  if (!snapshot) {
    return false;
  }

  const equipment = Array.isArray(snapshot.equipment) ? snapshot.equipment : [];
  if (equipment.length === 0) {
    return false;
  }

  return (
    buildEquipmentSignature(equipment) === LEGACY_SAMPLE_SIGNATURE
    && (snapshot.packs || []).length === 0
    && (snapshot.extraFeeTemplates || []).length === 0
    && (snapshot.history || []).length === 0
    && (snapshot.estimateProjects || []).length === 0
    && (snapshot.selectionProjects || []).length === 0
    && (snapshot.dependencyRules || []).length === 0
  );
}

function stripLegacySampleState(snapshot) {
  const purgedSnapshot = purgeLegacySampleEquipmentFromSnapshot(snapshot);
  if (purgedSnapshot.stripped) {
    return purgedSnapshot;
  }

  if (!shouldStripLegacySampleState(snapshot)) {
    return { snapshot, stripped: false };
  }

  return {
    stripped: true,
    snapshot: {
      ...snapshot,
      equipment: [],
      nextId: 1,
    },
  };
}

function getSnapshotContentCount(snapshot) {
  if (!snapshot) {
    return 0;
  }

  return (
    (snapshot.equipment || []).length
    + (snapshot.packs || []).length
    + (snapshot.extraFeeTemplates || []).length
    + (snapshot.history || []).length
    + (snapshot.estimateProjects || []).length
    + (snapshot.selectionProjects || []).length
    + (snapshot.dependencyRules || []).length
  );
}

function getCurrentStateSnapshot() {
  return {
    equipment: state.equipment,
    packs: state.packs,
    extraFeeTemplates: state.extraFeeTemplates,
    history: state.history,
    estimateProjects: state.estimateProjects,
    selectionProjects: state.selectionProjects,
    dependencyRules: state.dependencyRules,
    nextId: state.nextId,
  };
}

function shouldPreferLocalSnapshot(remoteSnapshot) {
  const normalizedRemote = stripLegacySampleState(remoteSnapshot).snapshot;
  const normalizedLocal = stripLegacySampleState(getCurrentStateSnapshot()).snapshot;
  const remoteContentCount = getSnapshotContentCount(normalizedRemote);
  const localContentCount = getSnapshotContentCount(normalizedLocal);
  const remoteHadLegacySamples = purgeLegacySampleEquipmentFromSnapshot(remoteSnapshot).stripped;
  const localHadLegacySamples = purgeLegacySampleEquipmentFromSnapshot(getCurrentStateSnapshot()).stripped;

  if (localContentCount === 0) {
    return false;
  }

  if (remoteContentCount === 0) {
    return true;
  }

  if (remoteHadLegacySamples && !localHadLegacySamples) {
    return true;
  }

  return false;
}

function normalizeAllocations(rawAllocations, fallbackOwnerships, qty) {
  const merged = mergeOwnerships(
    Array.isArray(rawAllocations)
      ? rawAllocations.map((entry) => ({ name: entry?.ownerName ?? entry?.name, qty: entry?.qty }))
      : []
  );

  if (merged.length === 0) {
    const fallbackName = fallbackOwnerships[0]?.name || "未設定";
    return [{ ownerName: fallbackName, qty }];
  }

  const result = merged.map((entry) => ({ ownerName: entry.name, qty: entry.qty }));
  const total = result.reduce((sum, entry) => sum + entry.qty, 0);

  if (total < qty) {
    result[0].qty += qty - total;
  }

  if (total > qty && result.length > 0) {
    let overflow = total - qty;
    for (let index = result.length - 1; index >= 0 && overflow > 0; index -= 1) {
      const used = Math.min(result[index].qty, overflow);
      result[index].qty -= used;
      overflow -= used;
    }
  }

  return result.filter((entry) => entry.qty > 0);
}

function splitHistoryEntryByAllocation(item, fallbackOwnerships, index) {
  const qty = toPositiveInt(item?.qty, 0);
  const allocations = normalizeAllocations(item?.allocations, fallbackOwnerships, qty);
  const baseEntry = {
    equipId: toPositiveInt(item?.equipId, 0),
    projectName: String(item?.projectName ?? "").trim(),
    person: String(item?.person ?? "").trim(),
    destination: String(item?.destination ?? "").trim(),
    startDate: String(item?.startDate ?? "").trim(),
    endDate: String(item?.endDate ?? "").trim(),
    date: String(item?.date ?? "").trim(),
    returned: Boolean(item?.returned),
    returnDate: item?.returnDate ? String(item.returnDate) : null,
  };
  const baseId = String(item?.id ?? `history-${Date.now()}-${index}`);

  if (allocations.length <= 1) {
    const allocation = allocations[0] ?? { ownerName: fallbackOwnerships[0]?.name || "未設定", qty };
    return [{
      id: baseId,
      ...baseEntry,
      qty: allocation.qty,
      allocations: [allocation],
    }];
  }

  return allocations.map((allocation, allocationIndex) => ({
    id: `${baseId}-${allocationIndex}`,
    ...baseEntry,
    qty: allocation.qty,
    allocations: [allocation],
  }));
}

function normalizeHistory(rawHistory, equipment) {
  return (Array.isArray(rawHistory) ? rawHistory : []).flatMap((item, index) => {
    const equipId = toPositiveInt(item?.equipId, 0);
    const qty = toPositiveInt(item?.qty, 0);
    const linkedEquipment = equipment.find((entry) => entry.id === equipId);
    const fallbackOwnerships = linkedEquipment?.ownerships ?? [{ name: "未設定", qty }];
    const fallbackDate = String(item?.date ?? today()).trim();

    return splitHistoryEntryByAllocation({
      ...item,
      equipId,
      qty,
      startDate: String(item?.startDate ?? fallbackDate).trim(),
      endDate: String(item?.endDate ?? fallbackDate).trim(),
      date: fallbackDate,
    }, fallbackOwnerships, index);
  });
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function formatDateRange(startDate, endDate) {
  const start = String(startDate || "").trim();
  const end = String(endDate || "").trim();
  if (!start && !end) {
    return "-";
  }
  if (!start) {
    return end;
  }
  if (!end || start === end) {
    return start;
  }
  return `${start} - ${end}`;
}

function formatSyncStamp(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function getSyncStatusLabel() {
  if (!state.sync.configured) {
    return "ローカル保存";
  }
  if (state.sync.error) {
    return state.sync.error;
  }
  if (state.sync.saving) {
    return "共有保存中";
  }
  if (state.sync.loading) {
    return "共有保存先へ接続中";
  }
  if (state.sync.pendingRemote) {
    return state.sync.localRevision ? "共有反映待ち" : "他ユーザーの更新あり";
  }
  if (state.sync.lastSyncedAt) {
    return `共有同期済み ${formatSyncStamp(state.sync.lastSyncedAt)}`;
  }
  return "共有保存有効";
}

function getSyncStatusClass() {
  if (!state.sync.configured) {
    return "sync-status-local";
  }
  if (state.sync.error) {
    return "sync-status-error";
  }
  if (state.sync.saving || state.sync.loading) {
    return "sync-status-busy";
  }
  return "sync-status-ok";
}

function escapeHTML(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("File read failed"));
    reader.readAsDataURL(file);
  });
}

function getImageSource(item) {
  return item?.imageFileData || item?.imageUrl || "";
}

function hasImageAsset(item) {
  return Boolean(getImageSource(item));
}

function hasManualAsset(item) {
  return Boolean(item?.manualUrl || item?.manualFileData);
}

function createOwnershipRow(name = "", qty = 0) {
  return { id: `ownership-${Date.now()}-${Math.random().toString(16).slice(2)}`, name, qty };
}

function createDependencyRuleDraft(seed = {}) {
  return {
    id: String(seed.id ?? `dep-${Date.now()}-${Math.random().toString(16).slice(2)}`),
    targetEquipId: toPositiveInt(seed.targetEquipId, 0),
    sourcePerTarget: Math.max(1, toPositiveInt(seed.sourcePerTarget, 1)),
    description: String(seed.description ?? "").trim(),
    required: Boolean(seed.required),
  };
}

function createPriceAdjustment(seed = {}) {
  return {
    id: String(seed.id ?? `adj-${Date.now()}-${Math.random().toString(16).slice(2)}`),
    scope: String(seed.scope ?? "project"),
    type: String(seed.type ?? "discount-pct"),
    value: toPositiveInt(seed.value, 0),
    label: String(seed.label ?? "").trim(),
  };
}

function createPackItemRow(seed = {}) {
  return {
    id: String(seed.id ?? `pack-item-${Date.now()}-${Math.random().toString(16).slice(2)}`),
    equipId: toPositiveInt(seed.equipId, 0),
    qty: Math.max(1, toPositiveInt(seed.qty, 1)),
  };
}

function createPackForm(seed = {}) {
  return {
    name: String(seed.name ?? "").trim(),
    price: toPositiveInt(seed.price, 0),
    notes: String(seed.notes ?? "").trim(),
    items: Array.isArray(seed.items) && seed.items.length > 0
      ? seed.items.map((entry) => createPackItemRow(entry))
      : [createPackItemRow()],
  };
}

function createEstimateExtraItem(seed = {}) {
  return {
    id: String(seed.id ?? `estimate-extra-${Date.now()}-${Math.random().toString(16).slice(2)}`),
    extraFeeId: String(seed.extraFeeId ?? "").trim(),
    name: String(seed.name ?? "").trim(),
    category: String(seed.category ?? "その他").trim() || "その他",
    unitPrice: toPositiveInt(seed.unitPrice, 0),
    qty: Math.max(1, toPositiveInt(seed.qty, 1)),
    notes: String(seed.notes ?? "").trim(),
  };
}

function createExternalEquipmentItem(seed = {}) {
  return {
    id: String(seed.id ?? `external-${Date.now()}-${Math.random().toString(16).slice(2)}`),
    name: String(seed.name ?? "").trim(),
    supplier: String(seed.supplier ?? "").trim(),
    qty: Math.max(1, toPositiveInt(seed.qty, 1)),
    unitPrice: toPositiveInt(seed.unitPrice, 0),
    notes: String(seed.notes ?? "").trim(),
    sourceEstimateQty: toPositiveInt(seed.sourceEstimateQty, 0),
  };
}

function createExtraFeeTemplate(seed = {}) {
  return {
    id: String(seed.id ?? `extra-fee-${Date.now()}-${Math.random().toString(16).slice(2)}`),
    name: String(seed.name ?? "").trim(),
    category: String(seed.category ?? "その他").trim() || "その他",
    unitPrice: toPositiveInt(seed.unitPrice, 0),
    notes: String(seed.notes ?? "").trim(),
  };
}

function createExtraFeeForm(seed = {}) {
  return {
    name: String(seed.name ?? "").trim(),
    category: String(seed.category ?? "その他").trim() || "その他",
    unitPrice: toPositiveInt(seed.unitPrice, 0),
    notes: String(seed.notes ?? "").trim(),
  };
}

function normalizePackCatalog(rawPacks, equipment) {
  const validEquipIds = new Set((equipment || []).map((item) => item.id));
  return (Array.isArray(rawPacks) ? rawPacks : []).map((pack, index) => ({
    id: String(pack?.id ?? `pack-${Date.now()}-${index}`),
    name: String(pack?.name ?? "").trim() || `セット${index + 1}`,
    price: toPositiveInt(pack?.price, 0),
    notes: String(pack?.notes ?? "").trim(),
    items: (Array.isArray(pack?.items) ? pack.items : [])
      .map((entry, itemIndex) => ({
        id: String(entry?.id ?? `pack-item-${Date.now()}-${index}-${itemIndex}`),
        equipId: toPositiveInt(entry?.equipId, 0),
        qty: Math.max(1, toPositiveInt(entry?.qty, 1)),
      }))
      .filter((entry) => entry.equipId > 0 && (validEquipIds.size === 0 || validEquipIds.has(entry.equipId))),
  }));
}

function normalizeExtraFeeTemplates(rawTemplates) {
  return (Array.isArray(rawTemplates) ? rawTemplates : [])
    .map((item) => createExtraFeeTemplate(item))
    .filter((item) => Boolean(item.name));
}

function normalizeEstimateProjects(rawProjects, equipment, packs = [], extraFeeTemplates = []) {
  const validEquipIds = new Set((equipment || []).map((item) => item.id));
  const validPackIds = new Set((packs || []).map((item) => item.id));
  const templateMap = new Map((extraFeeTemplates || []).map((item) => [item.id, item]));

  return (Array.isArray(rawProjects) ? rawProjects : []).map((project, index) => ({
    id: String(project?.id ?? `estimate-${Date.now()}-${index}`),
    name: String(project?.name ?? "").trim() || `見積もり${index + 1}`,
    items: (Array.isArray(project?.items) ? project.items : [])
      .map((item, itemIndex) => ({
        id: String(item?.id ?? `estimate-item-${Date.now()}-${index}-${itemIndex}`),
        equipId: toPositiveInt(item?.equipId, 0),
        qty: Math.max(1, toPositiveInt(item?.qty, 1)),
      }))
      .filter((item) => item.equipId > 0 && (validEquipIds.size === 0 || validEquipIds.has(item.equipId))),
    packItems: (Array.isArray(project?.packItems) ? project.packItems : [])
      .map((item, itemIndex) => ({
        id: String(item?.id ?? `estimate-pack-${Date.now()}-${index}-${itemIndex}`),
        packId: String(item?.packId ?? "").trim(),
        qty: Math.max(1, toPositiveInt(item?.qty, 1)),
        unitPrice: toPositiveInt(item?.unitPrice, getPackPriceById(packs, item?.packId)),
      }))
      .filter((item) => item.packId && (validPackIds.size === 0 || validPackIds.has(item.packId))),
    extraItems: (Array.isArray(project?.extraItems) ? project.extraItems : []).map((item) => {
      const template = templateMap.get(String(item?.extraFeeId ?? "").trim());
      return createEstimateExtraItem({
        ...item,
        extraFeeId: String(item?.extraFeeId ?? "").trim(),
        name: String(item?.name ?? template?.name ?? "").trim(),
        category: String(item?.category ?? template?.category ?? "その他").trim() || "その他",
        unitPrice: toPositiveInt(item?.unitPrice, template?.unitPrice ?? 0),
        notes: String(item?.notes ?? template?.notes ?? "").trim(),
      });
    }).filter((item) => Boolean(item.name)),
    externalItems: (Array.isArray(project?.externalItems) ? project.externalItems : [])
      .map((item) => createExternalEquipmentItem(item))
      .filter((item) => Boolean(item.name)),
  }));
}

function getPackPriceById(packs, packId) {
  return (packs || []).find((pack) => pack.id === String(packId))?.price ?? 0;
}

function getEquipmentDependencyRules(sourceEquipId) {
  return state.dependencyRules
    .filter((rule) => rule.sourceEquipId === Number(sourceEquipId))
    .map((rule) => createDependencyRuleDraft(rule));
}

function createAddForm(seed = {}) {
  const ownerships = Array.isArray(seed.ownerships) && seed.ownerships.length > 0
    ? seed.ownerships.map((entry) => createOwnershipRow(entry.name, entry.qty))
    : [createOwnershipRow("", 1)];
  const ownershipTotal = ownerships.reduce((sum, entry) => sum + toPositiveInt(entry.qty, 0), 0);
  const genres = Array.isArray(seed.genres)
    ? seed.genres
    : seed.genre
      ? [seed.genre]
      : [];

  return {
    manufacturer: seed.manufacturer ?? "",
    name: seed.name ?? "",
    genres,
    genreDraft: seed.genreDraft ?? "",
    types: Array.isArray(seed.types) ? seed.types : [],
    typeDraft: seed.typeDraft ?? "",
    stock: seed.stock ?? (ownershipTotal || 1),
    price: seed.price ?? 0,
    notes: seed.notes ?? "",
    isNetPrice: seed.isNetPrice ?? false,
    priceLower: seed.priceLower ?? 0,
    imageUrl: seed.imageUrl ?? "",
    imageFileData: seed.imageFileData ?? "",
    imageFileName: seed.imageFileName ?? "",
    manualUrl: seed.manualUrl ?? "",
    manualFileData: seed.manualFileData ?? "",
    manualFileName: seed.manualFileName ?? "",
    ownerships,
    dependencyRules: Array.isArray(seed.dependencyRules)
      ? seed.dependencyRules.map((entry) => createDependencyRuleDraft(entry))
      : [],
  };
}

function normalizeSelectionProjects(rawProjects, equipment, packs = []) {
  const validEquipIds = new Set((equipment || []).map((item) => item.id));
  const validPackIds = new Set((packs || []).map((item) => item.id));

  return (Array.isArray(rawProjects) ? rawProjects : []).map((project, index) => {
    const items = (Array.isArray(project?.items) ? project.items : [])
      .map((item, itemIndex) => ({
        id: String(item?.id ?? `selection-${Date.now()}-${index}-${itemIndex}`),
        equipId: toPositiveInt(item?.equipId, 0),
        qty: Math.max(1, toPositiveInt(item?.qty, 1)),
      }))
      .filter((item) => item.equipId > 0 && (validEquipIds.size === 0 || validEquipIds.has(item.equipId)));

    const packItems = (Array.isArray(project?.packItems) ? project.packItems : [])
      .map((item, itemIndex) => ({
        id: String(item?.id ?? `pack-selection-${Date.now()}-${index}-${itemIndex}`),
        packId: String(item?.packId ?? "").trim(),
        qty: Math.max(1, toPositiveInt(item?.qty, 1)),
      }))
      .filter((item) => item.packId && (validPackIds.size === 0 || validPackIds.has(item.packId)));

    const externalItems = (Array.isArray(project?.externalItems) ? project.externalItems : [])
      .map((item) => createExternalEquipmentItem(item))
      .filter((item) => Boolean(item.name));

    const sourceEstimateId = String(project?.sourceEstimateId ?? "").trim();
    const storedSourceQuantities = project?.sourceEstimateQuantities && typeof project.sourceEstimateQuantities === "object"
      ? Object.entries(project.sourceEstimateQuantities).reduce((result, [equipId, qty]) => {
        const normalizedEquipId = toPositiveInt(equipId, 0);
        if (normalizedEquipId > 0 && (validEquipIds.size === 0 || validEquipIds.has(normalizedEquipId))) {
          result[normalizedEquipId] = toPositiveInt(qty, 0);
        }
        return result;
      }, {})
      : {};
    const sourceEstimateQuantities = sourceEstimateId && Object.keys(storedSourceQuantities).length === 0
      ? Object.fromEntries(items.map((item) => [item.equipId, item.qty]))
      : storedSourceQuantities;

    return {
      id: String(project?.id ?? `project-${Date.now()}-${index}`),
      name: String(project?.name ?? "").trim() || `現場${index + 1}`,
      sourceEstimateId,
      sourceEstimateName: String(project?.sourceEstimateName ?? "").trim(),
      sourceEstimateQuantities,
      items,
      packItems,
      externalItems,
    };
  });
}

function loadCachedSharedState() {
  const storedEquipment = loadJSON(STORAGE_KEYS.equipment, INITIAL_EQUIPMENT);
  const equipment = (Array.isArray(storedEquipment) ? storedEquipment : INITIAL_EQUIPMENT).map(normalizeEquipment);
  const packs = normalizePackCatalog(loadJSON(STORAGE_KEYS.packs, []), equipment);
  const extraFeeTemplates = normalizeExtraFeeTemplates(loadJSON(STORAGE_KEYS.extraFeeTemplates, []));
  const history = normalizeHistory(loadJSON(STORAGE_KEYS.history, []), equipment);
  const estimateProjects = normalizeEstimateProjects(loadJSON(STORAGE_KEYS.estimateProjects, []), equipment, packs, extraFeeTemplates);
  const selectionProjects = normalizeSelectionProjects(loadJSON(STORAGE_KEYS.selectionProjects, []), equipment, packs);
  const dependencyRules = normalizeDependencyRules(loadJSON(STORAGE_KEYS.dependencyRules, []), equipment);
  const appSettings = createAppSettings(loadJSON(STORAGE_KEYS.appSettings, {}));
  const maxId = equipment.reduce((max, item) => Math.max(max, toPositiveInt(item.id, 0)), 0);

  const initialSnapshot = {
    equipment,
    packs,
    extraFeeTemplates,
    history,
    estimateProjects,
    selectionProjects,
    dependencyRules,
    appSettings,
    nextId: Math.max(toPositiveInt(loadJSON(STORAGE_KEYS.nextId, maxId + 1), maxId + 1), maxId + 1),
  };

  return stripLegacySampleState(initialSnapshot).snapshot;
}

function normalizeDependencyRules(rawRules, equipment) {
  const validIds = new Set((equipment || []).map((item) => item.id));
  return (Array.isArray(rawRules) ? rawRules : [])
    .map((rule, index) => ({
      id: String(rule?.id ?? `rule-${Date.now()}-${index}`),
      sourceEquipId: toPositiveInt(rule?.sourceEquipId, 0),
      targetEquipId: toPositiveInt(rule?.targetEquipId, 0),
      sourcePerTarget: Math.max(1, toPositiveInt(rule?.sourcePerTarget, 1)),
      description: String(rule?.description ?? "").trim(),
      required: Boolean(rule?.required),
    }))
    .filter((rule) => (
      rule.sourceEquipId > 0
      && rule.targetEquipId > 0
      && rule.sourceEquipId !== rule.targetEquipId
      && (validIds.size === 0 || (validIds.has(rule.sourceEquipId) && validIds.has(rule.targetEquipId)))
    ));
}

const cachedSharedState = loadCachedSharedState();

const state = {
  tab: "list",
  equipment: cachedSharedState.equipment,
  packs: cachedSharedState.packs,
  extraFeeTemplates: cachedSharedState.extraFeeTemplates,
  history: cachedSharedState.history,
  nextId: cachedSharedState.nextId,
  estimateProjects: cachedSharedState.estimateProjects,
  selectionProjects: cachedSharedState.selectionProjects,
  dependencyRules: cachedSharedState.dependencyRules,
  appSettings: cachedSharedState.appSettings,
  activeEstimateProjectId: cachedSharedState.estimateProjects[0]?.id ?? null,
  activeSelectionProjectId: cachedSharedState.selectionProjects[0]?.id ?? null,
  showAddModal: false,
  showPackModal: false,
  showExtraFeeModal: false,
  editingEquipmentId: null,
  editingPackId: null,
  editingExtraFeeTemplateId: null,
  estimateSectionOpen: {
    packages: false,
    extras: false,
    external: false,
  },
  selectionExternalOpen: false,
  showCheckoutModal: false,
  showPriceCalcModal: false,
  estimateExportModal: null,
  showProjectModal: false,
  projectModalType: "",
  projectModalName: "",
  priceCalcProjectId: null,
  priceCalcAdjustments: [],
  returnModal: null,
  mediaViewer: null,
  searchText: "",
  filterManufacturer: "",
  filterGenre: "",
  filterType: "",
  filterOwnership: "",
  equipmentSort: "default",
  equipmentSortDirection: "asc",
  addForm: createAddForm(),
  packForm: createPackForm(),
  packFilterKeyword: "",
  packFilterManufacturer: "",
  packFilterGenre: "",
  packFilterType: "",
  packFilterOwnership: "",
  extraFeeForm: createExtraFeeForm(),
  checkoutForm: null,
  checkoutProjectId: null,
  sync: {
    configured: isRemoteStoreEnabled(),
    loading: isRemoteStoreEnabled(),
    saving: false,
    error: "",
    lastSyncedAt: "",
    revision: "",
    localRevision: "",
    pendingRemote: false,
  },
};

const app = document.getElementById("app");
let remotePollTimer = null;
let remoteSaveTimer = null;
let remoteSaveInFlight = false;
let remoteSaveQueued = false;

function createClientRevision() {
  return `client-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function writeLocalCache() {
  localStorage.setItem(STORAGE_KEYS.equipment, JSON.stringify(state.equipment));
  localStorage.setItem(STORAGE_KEYS.packs, JSON.stringify(state.packs));
  localStorage.setItem(STORAGE_KEYS.extraFeeTemplates, JSON.stringify(state.extraFeeTemplates));
  localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(state.history));
  localStorage.setItem(STORAGE_KEYS.nextId, JSON.stringify(state.nextId));
  localStorage.setItem(STORAGE_KEYS.estimateProjects, JSON.stringify(state.estimateProjects));
  localStorage.setItem(STORAGE_KEYS.selectionProjects, JSON.stringify(state.selectionProjects));
  localStorage.setItem(STORAGE_KEYS.dependencyRules, JSON.stringify(state.dependencyRules));
  localStorage.setItem(STORAGE_KEYS.appSettings, JSON.stringify(state.appSettings));
}

function serializeSharedState() {
  return {
    equipment: state.equipment,
    packs: state.packs,
    extraFeeTemplates: state.extraFeeTemplates,
    history: state.history,
    nextId: state.nextId,
    estimateProjects: state.estimateProjects,
    selectionProjects: state.selectionProjects,
    dependencyRules: state.dependencyRules,
    appSettings: state.appSettings,
    _meta: {
      clientRevision: state.sync.localRevision || "",
      savedAt: new Date().toISOString(),
    },
  };
}

function getRemoteClientRevision(rawState) {
  return String(rawState?._meta?.clientRevision || "").trim();
}

function applySharedState(rawState) {
  const equipment = (Array.isArray(rawState?.equipment) ? rawState.equipment : INITIAL_EQUIPMENT).map(normalizeEquipment);
  const hasPacks = Object.prototype.hasOwnProperty.call(rawState || {}, "packs");
  const hasExtraFeeTemplates = Object.prototype.hasOwnProperty.call(rawState || {}, "extraFeeTemplates");
  const hasEstimateProjects = Object.prototype.hasOwnProperty.call(rawState || {}, "estimateProjects");
  const hasSelectionProjects = Object.prototype.hasOwnProperty.call(rawState || {}, "selectionProjects");
  const hasDependencyRules = Object.prototype.hasOwnProperty.call(rawState || {}, "dependencyRules");
  const hasAppSettings = Object.prototype.hasOwnProperty.call(rawState || {}, "appSettings");
  const packs = hasPacks
    ? normalizePackCatalog(rawState?.packs, equipment)
    : normalizePackCatalog(state.packs, equipment);
  const extraFeeTemplates = hasExtraFeeTemplates
    ? normalizeExtraFeeTemplates(rawState?.extraFeeTemplates)
    : normalizeExtraFeeTemplates(state.extraFeeTemplates);
  const history = normalizeHistory(rawState?.history, equipment);
  const estimateProjects = hasEstimateProjects
    ? normalizeEstimateProjects(rawState?.estimateProjects, equipment, packs, extraFeeTemplates)
    : normalizeEstimateProjects(state.estimateProjects, equipment, packs, extraFeeTemplates);
  const selectionProjects = hasSelectionProjects
    ? normalizeSelectionProjects(rawState?.selectionProjects, equipment, packs)
    : normalizeSelectionProjects(state.selectionProjects, equipment, packs);
  const dependencyRules = hasDependencyRules
    ? normalizeDependencyRules(rawState?.dependencyRules, equipment)
    : normalizeDependencyRules(state.dependencyRules, equipment);
  const appSettings = hasAppSettings
    ? createAppSettings(rawState?.appSettings)
    : createAppSettings(state.appSettings);
  const maxId = equipment.reduce((max, item) => Math.max(max, toPositiveInt(item.id, 0)), 0);
  const nextSnapshot = stripLegacySampleState({
    equipment,
    packs,
    extraFeeTemplates,
    history,
    estimateProjects,
    selectionProjects,
    dependencyRules,
    appSettings,
    nextId: Math.max(toPositiveInt(rawState?.nextId, maxId + 1), maxId + 1),
  });

  state.equipment = nextSnapshot.snapshot.equipment;
  state.packs = nextSnapshot.snapshot.packs;
  state.extraFeeTemplates = nextSnapshot.snapshot.extraFeeTemplates;
  state.history = nextSnapshot.snapshot.history;
  state.nextId = nextSnapshot.snapshot.nextId;
  state.estimateProjects = nextSnapshot.snapshot.estimateProjects;
  state.selectionProjects = nextSnapshot.snapshot.selectionProjects;
  state.dependencyRules = nextSnapshot.snapshot.dependencyRules;
  state.appSettings = appSettings;

  if (!getEstimateProject(state.activeEstimateProjectId)) {
    state.activeEstimateProjectId = estimateProjects[0]?.id ?? null;
  }

  if (!getSelectionProject(state.activeSelectionProjectId)) {
    state.activeSelectionProjectId = selectionProjects[0]?.id ?? null;
  }

  if (state.checkoutProjectId && !getSelectionProject(state.checkoutProjectId)) {
    state.checkoutProjectId = null;
    state.checkoutForm = null;
    state.showCheckoutModal = false;
  }

  if (state.returnModal) {
    const remainingIds = state.returnModal.historyIds.filter((id) => state.history.some((entry) => entry.id === id && !entry.returned));
    state.returnModal = remainingIds.length > 0 ? { historyIds: remainingIds } : null;
  }

  writeLocalCache();
  return { strippedLegacySamples: nextSnapshot.stripped };
}

function canApplyRemoteStateImmediately() {
  return !state.showAddModal && !state.showPackModal && !state.showExtraFeeModal && !state.showCheckoutModal && !state.returnModal && !state.showPriceCalcModal && !state.estimateExportModal;
}

function buildJSONPUrl(params = {}) {
  const url = new URL(REMOTE_STORE.webAppUrl);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });
  return url.toString();
}

function requestRemoteJSONP(action, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const callbackName = `__equipmentSyncCallback_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    const script = document.createElement("script");
    const timeoutId = window.setTimeout(() => {
      cleanup();
      reject(new Error("Remote request timed out"));
    }, timeoutMs);

    function cleanup() {
      window.clearTimeout(timeoutId);
      delete window[callbackName];
      script.remove();
    }

    window[callbackName] = (payload) => {
      cleanup();
      resolve(payload);
    };

    script.onerror = () => {
      cleanup();
      reject(new Error("Remote script load failed"));
    };

    script.src = buildJSONPUrl({
      action: action,
      callback: callbackName,
      _: Date.now(),
    });
    document.head.appendChild(script);
  });
}

function fetchRemoteStateJSONP() {
  return requestRemoteJSONP("getState");
}

// リビジョンだけを取りに行く軽量リクエスト。
// 変化がなければ状態本体を取得しないので、Apps Script の実行時間と転送量を節約できる。
function fetchRemoteRevisionJSONP() {
  return requestRemoteJSONP("getRevision", 8000);
}

async function hasRemoteStateChanged() {
  if (!state.sync.revision) {
    return true;
  }

  try {
    const response = await fetchRemoteRevisionJSONP();
    if (!response?.ok) {
      return true;
    }

    if (!response.hasState) {
      return true;
    }

    const revision = String(response.revision || "");
    return !revision || revision !== state.sync.revision;
  } catch (error) {
    // リビジョン確認に失敗したときは、従来どおり本体取得へフォールバックする
    return true;
  }
}

async function postRemoteSharedState(snapshot) {
  const body = new URLSearchParams({
    action: "putState",
    payload: JSON.stringify(snapshot),
  });

  await fetch(REMOTE_STORE.webAppUrl, {
    method: "POST",
    mode: "no-cors",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
    },
    body,
  });
}

function delayMs(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

// 保存は no-cors で投げていて成否が読めないため、
// リビジョンが進んだかどうかで保存の成立を確認する。
async function waitForRemoteSaveAccepted(baselineRevision, attempts = 3, intervalMs = 1000) {
  for (let index = 0; index < attempts; index += 1) {
    await delayMs(intervalMs);

    try {
      const response = await fetchRemoteRevisionJSONP();
      if (!response?.ok) {
        continue;
      }

      const revision = String(response.revision || "");
      if (revision && revision !== baselineRevision) {
        return true;
      }
    } catch (error) {
      // 次の試行へ
    }
  }

  return false;
}

async function refreshRemoteState(options = {}) {
  if (!isRemoteStoreEnabled()) {
    return false;
  }

  if (!canApplyRemoteStateImmediately() && !options.force) {
    state.sync.pendingRemote = true;
    if (!options.silent) {
      render();
    }
    return false;
  }

  try {
    if (!options.force && !(await hasRemoteStateChanged())) {
      state.sync.loading = false;
      state.sync.error = "";
      return false;
    }

    if (!options.silent) {
      state.sync.loading = true;
      render();
    }

    const response = await fetchRemoteStateJSONP();
    if (!response?.ok) {
      throw new Error(response?.error || "Remote state load failed");
    }

    if (!response.hasState) {
      state.sync.loading = false;
      state.sync.error = "";
      if (!state.sync.revision && (
        state.equipment.length > 0
        || state.packs.length > 0
        || state.history.length > 0
        || state.estimateProjects.length > 0
        || state.selectionProjects.length > 0
        || state.dependencyRules.length > 0
      )) {
        if (!state.sync.localRevision) {
          state.sync.localRevision = createClientRevision();
        }
        state.sync.pendingRemote = true;
        scheduleRemoteSync(true);
      } else {
        render();
      }
      return false;
    }

    const revision = String(response.revision || "");
    const remoteClientRevision = getRemoteClientRevision(response.state);
    if (!options.force && revision && revision === state.sync.revision) {
      state.sync.loading = false;
      state.sync.error = "";
      return false;
    }

    if (state.sync.pendingRemote && state.sync.localRevision && remoteClientRevision !== state.sync.localRevision) {
      state.sync.loading = false;
      state.sync.error = "";
      return false;
    }

    if (shouldPreferLocalSnapshot(response.state)) {
      state.sync.loading = false;
      state.sync.error = "";
      if (!state.sync.localRevision) {
        state.sync.localRevision = createClientRevision();
      }
      state.sync.pendingRemote = true;
      scheduleRemoteSync(true);
      render();
      return false;
    }

    const applyResult = applySharedState(response.state);
    state.sync.loading = false;
    state.sync.error = "";
    state.sync.pendingRemote = false;
    state.sync.revision = revision;
    state.sync.lastSyncedAt = String(response.updatedAt || revision || "");
    state.sync.localRevision = remoteClientRevision || state.sync.localRevision || "";
    if (applyResult?.strippedLegacySamples) {
      state.sync.localRevision = createClientRevision();
      state.sync.pendingRemote = true;
      scheduleRemoteSync(true);
    }
    render();
    return true;
  } catch (error) {
    state.sync.loading = false;
    state.sync.error = "共有保存先と同期できません";
    render();
    return false;
  }
}

function scheduleRemoteSync(immediate = false) {
  if (!isRemoteStoreEnabled()) {
    return;
  }

  remoteSaveQueued = true;
  window.clearTimeout(remoteSaveTimer);
  remoteSaveTimer = window.setTimeout(() => {
    flushRemoteSync();
  }, immediate ? 0 : 500);
}

async function flushRemoteSync() {
  if (!isRemoteStoreEnabled() || remoteSaveInFlight || !remoteSaveQueued) {
    return;
  }

  remoteSaveQueued = false;
  remoteSaveInFlight = true;
  state.sync.saving = true;
  state.sync.error = "";
  render();

  try {
    const localSnapshot = serializeSharedState();
    const localContentCount = getSnapshotContentCount(stripLegacySampleState(localSnapshot).snapshot);

    if (localContentCount === 0) {
      await refreshRemoteState({ silent: true, force: true });

      if (getSnapshotContentCount(stripLegacySampleState(getCurrentStateSnapshot()).snapshot) > 0) {
        state.sync.saving = false;
        state.sync.pendingRemote = false;
        render();
        return;
      }
    }

    const baselineRevision = state.sync.revision;
    await postRemoteSharedState(localSnapshot);

    let accepted = await waitForRemoteSaveAccepted(baselineRevision);
    if (!accepted) {
      // 書き込みロックの競合などで保存が落ちた可能性があるため、一度だけ再送する
      await postRemoteSharedState(localSnapshot);
      accepted = await waitForRemoteSaveAccepted(baselineRevision);
    }

    state.sync.saving = false;
    if (accepted) {
      state.sync.error = "";
      refreshRemoteState({ silent: true });
    } else {
      // pendingRemote は立てたままにして、次の保存操作でまとめて再送されるようにする
      state.sync.error = "共有保存を確認できませんでした";
    }
    render();
  } catch (error) {
    state.sync.saving = false;
    state.sync.error = "共有保存に失敗しました";
    render();
  } finally {
    remoteSaveInFlight = false;
    if (remoteSaveQueued) {
      flushRemoteSync();
    }
  }
}

function startRemotePolling() {
  if (!isRemoteStoreEnabled() || remotePollTimer) {
    return;
  }

  remotePollTimer = window.setInterval(() => {
    if (!remoteSaveInFlight) {
      refreshRemoteState({ silent: true });
    }
  }, REMOTE_STORE.pollMs);
}

function persistState(options = {}) {
  writeLocalCache();
  if (options.remote !== false) {
    state.sync.localRevision = createClientRevision();
    state.sync.pendingRemote = true;
    scheduleRemoteSync();
  }
}

function buildExportPayload(settingsOverride = null) {
  const estimatePageSettings = createEstimateExportSettings(settingsOverride || state.appSettings?.estimatePageSettings || {});
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    equipment: state.equipment,
    packs: state.packs,
    extraFeeTemplates: state.extraFeeTemplates,
    history: state.history,
    nextId: state.nextId,
    estimateProjects: state.estimateProjects,
    selectionProjects: state.selectionProjects,
    dependencyRules: state.dependencyRules,
    appSettings: {
      ...state.appSettings,
      estimatePageSettings,
    },
  };
}

function buildLocalMasterMeta() {
  return {
    version: 1,
    id: `local-master-${Date.now()}`,
    generatedAt: new Date().toISOString(),
  };
}

function buildLocalMasterHtml(templateHtml, snapshot, meta) {
  const serializedMeta = JSON.stringify(meta, null, 2).replaceAll("</script>", "<\\/script>");
  const serializedSnapshot = JSON.stringify(snapshot, null, 2).replaceAll("</script>", "<\\/script>");

  const withMeta = templateHtml.replace(
    /\/\* LOCAL_MASTER_META \*\/\s*window\.__LOCAL_MASTER_META__ = [\s\S]*?;/,
    `/* LOCAL_MASTER_META */\nwindow.__LOCAL_MASTER_META__ = ${serializedMeta};`
  );
  const withSnapshot = withMeta.replace(
    /\/\* LOCAL_MASTER_STATE \*\/\s*window\.__LOCAL_MASTER_STATE__ = [\s\S]*?;/,
    `/* LOCAL_MASTER_STATE */\nwindow.__LOCAL_MASTER_STATE__ = ${serializedSnapshot};`
  );

  if (withSnapshot === templateHtml) {
    throw new Error("Local master markers not found");
  }

  return withSnapshot;
}

function buildLocalMasterSnapshot(settings = {}) {
  const pageTitle = String(settings.pageTitle || "").trim();
  return {
    ...buildExportPayload(),
    appSettings: {
      ...state.appSettings,
      pageTitle: pageTitle || state.appSettings.pageTitle,
    },
  };
}

function buildClientEstimatePageHtml(templateHtml, payload) {
  const serializedPayload = JSON.stringify(payload, null, 2).replaceAll("</script>", "<\\/script>");
  const withPayload = templateHtml.replace(
    /window\.__CLIENT_ESTIMATE_PAYLOAD__ = [\s\S]*?;/,
    `window.__CLIENT_ESTIMATE_PAYLOAD__ = ${serializedPayload};`
  );

  if (withPayload === templateHtml) {
    throw new Error("Client estimate payload marker not found");
  }

  return withPayload;
}

function buildClientEstimateSnapshot(projectId, settings) {
  const project = getEstimateProject(projectId);
  if (!project) {
    return null;
  }

  const packIds = new Set((project.packItems || []).map((entry) => String(entry.packId)).filter(Boolean));
  const equipIds = new Set((project.items || []).map((entry) => Number(entry.equipId)).filter((id) => id > 0));

  state.packs.forEach((pack) => {
    if (!packIds.has(String(pack.id))) {
      return;
    }

    (pack.items || []).forEach((entry) => {
      const equipId = Number(entry.equipId);
      if (equipId > 0) {
        equipIds.add(equipId);
      }
    });
  });

  const equipment = state.equipment
    .filter((item) => equipIds.has(Number(item.id)))
    .map((item) => ({
      id: item.id,
      manufacturer: item.manufacturer,
      name: item.name,
      genres: item.genres,
      genre: item.genre,
      types: item.types,
      stock: settings.showStock ? item.stock : 0,
      price: item.price,
      isNetPrice: settings.showCostPrice ? item.isNetPrice : false,
      priceLower: settings.showCostPrice ? item.priceLower : 0,
    }));

  const packs = state.packs
    .filter((pack) => packIds.has(String(pack.id)))
    .map((pack) => ({
      id: pack.id,
      name: pack.name,
      price: pack.price,
      items: (pack.items || [])
        .filter((entry) => equipIds.has(Number(entry.equipId)))
        .map((entry) => ({
          id: entry.id,
          equipId: entry.equipId,
          qty: entry.qty,
        })),
    }));

  const estimateProjects = [{
    id: project.id,
    name: project.name,
    items: (project.items || []).map((entry) => ({
      id: entry.id,
      equipId: entry.equipId,
      qty: entry.qty,
    })),
    packItems: (project.packItems || []).map((entry) => ({
      id: entry.id,
      packId: entry.packId,
      qty: entry.qty,
    })),
    extraItems: (project.extraItems || []).map((entry) => ({
      id: entry.id,
      name: entry.name,
      category: entry.category,
      unitPrice: entry.unitPrice,
      qty: entry.qty,
    })),
  }];

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    equipment,
    packs,
    extraFeeTemplates: [],
    history: [],
    nextId: state.nextId,
    estimateProjects,
    selectionProjects: [],
    dependencyRules: [],
    appSettings: {
      pageTitle: state.appSettings.pageTitle,
    },
  };
}

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  if (typeof window.showSaveFilePicker === "function") {
    const acceptMimeType = String(mimeType || "application/octet-stream").split(";")[0] || "application/octet-stream";
    const extensionMatch = String(filename || "").match(/(\.[^.]+)$/);
    const extension = extensionMatch ? extensionMatch[1] : ".txt";

    try {
      const pickerResult = window.showSaveFilePicker({
        suggestedName: filename,
        types: [{
          description: acceptMimeType,
          accept: {
            [acceptMimeType]: [extension],
          },
        }],
      });

      if (pickerResult && typeof pickerResult.then === "function") {
        void pickerResult.then(async (handle) => {
          const writable = await handle.createWritable();
          await writable.write(blob);
          await writable.close();
        }).catch((error) => {
          if (error?.name !== "AbortError") {
            console.error(error);
          }
        });
        return;
      }
    } catch (error) {
      if (error?.name !== "AbortError") {
        console.error(error);
      }
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(objectUrl);
  }, 60_000);
}

function sanitizeFileName(value) {
  const normalized = String(value ?? "")
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, "_");
  return normalized || "document";
}

function buildEquipmentLabel(item) {
  if (!item) {
    return "(不明)";
  }
  return [String(item.manufacturer || "").trim(), String(item.name || "").trim()]
    .filter(Boolean)
    .join(" ");
}

function mergeQtyMapValue(map, key, qty) {
  if (!key || qty <= 0) {
    return;
  }
  map.set(key, (map.get(key) ?? 0) + qty);
}

function getSelectionProjectRequirementMap(project) {
  const merged = new Map();

  (project?.items || []).forEach((entry) => {
    mergeQtyMapValue(merged, entry.equipId, toPositiveInt(entry.qty, 0));
  });

  (project?.packItems || []).forEach((entry) => {
    const pack = getPack(entry.packId);
    (pack?.items || []).forEach((packItem) => {
      mergeQtyMapValue(merged, packItem.equipId, toPositiveInt(packItem.qty, 0) * toPositiveInt(entry.qty, 0));
    });
  });

  return merged;
}

function getProjectHistoryEntries(projectName) {
  const normalizedProjectName = String(projectName || "").trim();
  return state.history.filter((item) => String(item.projectName || "").trim() === normalizedProjectName);
}

function groupHistoryEntries(entries) {
  const buckets = new Map();

  (entries || []).forEach((item) => {
    const key = `${item.projectName || ""}|${item.person}|${item.destination}|${item.startDate || item.date || ""}|${item.endDate || item.date || ""}`;
    if (!buckets.has(key)) {
      buckets.set(key, []);
    }
    buckets.get(key).push(item);
  });

  return Array.from(buckets.entries());
}

function renderPrintSummary(summaryItems, compact = false) {
  if (!Array.isArray(summaryItems) || summaryItems.length === 0) {
    return "";
  }

  return `
    <div class="print-summary-grid${compact ? " print-summary-grid-compact" : ""}">
      ${summaryItems.map((item) => `
        <div class="print-summary-card">
          <div class="print-summary-label">${escapeHTML(item.label)}</div>
          <div class="print-summary-value">${escapeHTML(item.value)}</div>
        </div>
      `).join("")}
    </div>
  `;
}

function renderPrintTable(headers, rows, emptyMessage = "出力対象がありません。") {
  const safeRows = Array.isArray(rows) ? rows : [];
  return `
    <table class="print-table">
      <thead>
        <tr>
          ${headers.map((header) => `<th>${escapeHTML(header)}</th>`).join("")}
        </tr>
      </thead>
      <tbody>
        ${safeRows.length > 0
          ? safeRows.map((cells) => `
              <tr>
                ${cells.map((cell) => `<td>${cell}</td>`).join("")}
              </tr>
            `).join("")
          : `<tr><td colspan="${headers.length}" class="print-empty">${escapeHTML(emptyMessage)}</td></tr>`}
      </tbody>
    </table>
  `;
}

function renderPrintSection(title, body, description = "") {
  return `
    <section class="print-section">
      <div class="print-section-head">
        <h2>${escapeHTML(title)}</h2>
        ${description ? `<p>${escapeHTML(description)}</p>` : ""}
      </div>
      ${body}
    </section>
  `;
}

function buildPrintDocument({ title, subtitle = "", sections = [] }) {
  return `<!doctype html>
<html lang="ja">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHTML(title)}</title>
    <style>
      :root {
        color-scheme: light;
        --line: #d7dee8;
        --text: #1f2937;
        --muted: #667085;
        --accent: #243b63;
        --accent-soft: #eef3fb;
        --surface: #ffffff;
      }

      * {
        box-sizing: border-box;
      }

      @page {
        size: A4;
        margin: 12mm;
      }

      body {
        margin: 0;
        color: var(--text);
        font-family: "Avenir Next", "Hiragino Sans", "Yu Gothic", sans-serif;
        background: #f7f8fa;
        font-size: 12px;
      }

      .print-shell {
        padding: 18px;
      }

      .print-header {
        display: flex;
        justify-content: space-between;
        gap: 16px;
        align-items: flex-start;
        padding: 16px 18px;
        border: 1px solid var(--line);
        border-radius: 16px;
        background: linear-gradient(180deg, #fff 0%, #f9fbfe 100%);
      }

      .print-header h1 {
        margin: 0;
        font-size: 21px;
      }

      .print-header p {
        margin: 5px 0 0;
        color: var(--muted);
        font-size: 11px;
      }

      .print-meta {
        min-width: 150px;
        text-align: right;
        color: var(--muted);
        font-size: 10px;
        line-height: 1.7;
      }

      .print-section {
        margin-top: 12px;
        padding: 12px 14px;
        border: 1px solid var(--line);
        border-radius: 14px;
        background: var(--surface);
        break-inside: avoid;
      }

      .print-section-head {
        margin-bottom: 8px;
      }

      .print-section-head h2,
      .print-subsection h3 {
        margin: 0;
        font-size: 15px;
      }

      .print-section-head p,
      .print-subsection p,
      .print-inline-note {
        margin: 4px 0 0;
        color: var(--muted);
        font-size: 11px;
      }

      .print-summary-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
        gap: 8px;
      }

      .print-summary-grid-compact {
        grid-template-columns: repeat(auto-fit, minmax(92px, 1fr));
        gap: 6px;
      }

      .print-summary-card {
        padding: 9px 10px;
        border-radius: 10px;
        background: var(--accent-soft);
        border: 1px solid #d8e2f3;
      }

      .print-summary-label {
        color: var(--muted);
        font-size: 10px;
      }

      .print-summary-value {
        margin-top: 4px;
        color: var(--accent);
        font-size: 15px;
        font-weight: 700;
      }

      .print-summary-grid-compact .print-summary-value {
        font-size: 13px;
      }

      .print-table {
        width: 100%;
        border-collapse: collapse;
      }

      .print-table th,
      .print-table td {
        padding: 6px 8px;
        border: 1px solid var(--line);
        font-size: 11px;
        vertical-align: top;
        text-align: left;
      }

      .print-table th {
        background: #f3f6fb;
        white-space: nowrap;
      }

      .print-empty {
        text-align: center;
        color: var(--muted);
      }

      .print-subsection {
        margin-top: 10px;
        padding-top: 10px;
        border-top: 1px dashed var(--line);
      }

      .print-subsection:first-child {
        margin-top: 0;
        padding-top: 0;
        border-top: 0;
      }

      .print-status {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 999px;
        background: #eef2f7;
        color: var(--accent);
        font-size: 10px;
        font-weight: 700;
      }

      .print-note-list {
        margin: 0;
        padding-left: 18px;
      }

      .print-note-list li + li {
        margin-top: 6px;
      }

      @media print {
        body {
          background: #fff;
        }

        .print-shell {
          padding: 0;
        }
      }
    </style>
  </head>
  <body>
    <div class="print-shell">
      <header class="print-header">
        <div>
          <h1>${escapeHTML(title)}</h1>
          ${subtitle ? `<p>${escapeHTML(subtitle)}</p>` : ""}
        </div>
        <div class="print-meta">
          出力日時<br />${escapeHTML(new Date().toLocaleString("ja-JP"))}
        </div>
      </header>
      ${sections.join("")}
    </div>
    <script>
      const runPrint = () => {
        window.focus();
        window.setTimeout(() => window.print(), 150);
      };

      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(runPrint);
      } else {
        window.addEventListener("load", runPrint, { once: true });
      }

      window.addEventListener("afterprint", () => {
        window.close();
      });
    </script>
  </body>
</html>`;
}

function openPrintDocument({ title, subtitle = "", sections = [] }) {
  const printWindow = window.open("about:blank", "_blank");
  if (!printWindow || printWindow.closed) {
    window.alert("PDF出力用の画面を開けませんでした。ポップアップを許可して再度お試しください。");
    return;
  }

  try {
    printWindow.opener = null;
  } catch (error) {
    // Some browsers disallow changing opener; printing can continue.
  }

  printWindow.document.open();
  printWindow.document.write(buildPrintDocument({ title, subtitle, sections }));
  printWindow.document.close();
}

function exportEstimatePdf(projectId = state.activeEstimateProjectId) {
  const project = getEstimateProject(projectId);
  if (!project) {
    window.alert("見積もりが見つかりませんでした。");
    return;
  }

  const calc = calcProjectPrice(project.id, []);
  const sections = [
    renderPrintSection(
      "見積サマリー",
      renderPrintSummary([
        { label: "機材明細", value: `${project.items.length} 件` },
        { label: "外部調達", value: `${(project.externalItems || []).length} 件` },
        { label: "セット", value: `${(project.packItems || []).length} 件` },
        { label: "追加費用", value: `${(project.extraItems || []).length} 件` },
        { label: "小計", value: formatPrice(calc.subtotal) },
        { label: "合計", value: formatPrice(calc.total) },
      ], true),
      project.name
    ),
    renderPrintSection(
      "見積明細",
      renderPrintTable(
        ["区分", "品目", "単価", "数量", "小計"],
        calc.items.map((entry) => [
          escapeHTML(entry.scopeKey.startsWith("equipment:") ? "機材" : entry.scopeKey.startsWith("pack:") ? "セット" : entry.scopeKey.startsWith("external:") ? "外部調達" : "追加費用"),
          escapeHTML(entry.name),
          escapeHTML(formatPrice(entry.unitPrice)),
          escapeHTML(String(entry.qty)),
          escapeHTML(formatPrice(entry.lineTotal)),
        ]),
        "見積明細がありません。"
      )
    ),
  ];

  if ((project.packItems || []).length > 0) {
    sections.push(
      renderPrintSection(
        "選択中のセット",
        renderPrintTable(
          ["セット名", "数量", "単価", "内容"],
          project.packItems.map((entry) => {
            const pack = getPack(entry.packId);
            return [
              escapeHTML(pack?.name || "(不明)"),
              escapeHTML(String(entry.qty)),
              escapeHTML(formatPrice(toPositiveInt(entry.unitPrice, pack?.price || 0))),
              escapeHTML(getPackItemSummary(pack) || "-"),
            ];
          })
        )
      )
    );
  }

  openPrintDocument({
    title: `見積書 ${project.name}`,
    subtitle: `保存時のファイル名目安: ${sanitizeFileName(`見積書_${project.name}`)}.pdf`,
    sections,
  });
}

function exportEquipmentListPdf() {
  const direction = state.equipmentSortDirection === "desc" ? "desc" : "asc";
  const items = sortEquipment(state.equipment, "default", direction);
  const totalStock = items.reduce((sum, item) => sum + toPositiveInt(item.stock, 0), 0);
  const totalAvailable = items.reduce((sum, item) => sum + getAvailable(item.id), 0);
  const directionLabel = direction === "desc" ? "降順" : "昇順";
  const sections = [
    renderPrintSection(
      "機材サマリー",
      renderPrintSummary([
        { label: "登録項目", value: `${items.length} 件` },
        { label: "在庫総数", value: `${totalStock} 点` },
        { label: "現在残数", value: `${totalAvailable} 点` },
        { label: "並び順", value: `標準・${directionLabel}` },
      ], true)
    ),
    renderPrintSection(
      "機材一覧",
      renderPrintTable(
        ["ジャンル", "種類", "メーカー", "機材名", "在庫", "現在残数", "所有", "価格", "メモ"],
        items.map((item) => [
          escapeHTML(formatTypesSummary(item.genres || []) || "-"),
          escapeHTML(formatTypesSummary(item.types || []) || "-"),
          escapeHTML(item.manufacturer || "-"),
          escapeHTML(item.name || "(名称未設定)"),
          escapeHTML(String(item.stock ?? 0)),
          escapeHTML(String(getAvailable(item.id))),
          escapeHTML(formatOwnershipSummary(item.ownerships || []) || "-"),
          escapeHTML((item.price > 0 || (item.isNetPrice && item.priceLower > 0))
            ? `${formatPrice(item.price)}${item.isNetPrice ? ` / ${formatPrice(item.priceLower)}` : ""}`
            : "-"),
          escapeHTML(item.notes || "-"),
        ]),
        "登録機材がありません。"
      ),
      `ジャンル（音響 → 映像 → 写真 → 照明）→ 種類名 → 機材名の${directionLabel}`
    ),
  ];

  openPrintDocument({
    title: `${state.appSettings.pageTitle} 機材一覧`,
    subtitle: `保存時のファイル名目安: ${sanitizeFileName(`${state.appSettings.pageTitle}_機材一覧`)}.pdf`,
    sections,
  });
}

function exportSelectionPdf(projectId = state.activeSelectionProjectId) {
  const project = getSelectionProject(projectId);
  if (!project) {
    window.alert("現場が見つかりませんでした。");
    return;
  }

  const requirementMap = getSelectionProjectRequirementMap(project);
  const rows = Array.from(requirementMap.entries())
    .map(([equipId, qty]) => {
      const item = getEquipment(equipId);
      return {
        name: buildEquipmentLabel(item),
        cells: [
          escapeHTML(item?.manufacturer || "-"),
          escapeHTML(item?.name || "(不明)"),
          escapeHTML(formatTypesSummary(item?.genres || []) || "-"),
          escapeHTML(formatTypesSummary(item?.types || []) || "-"),
          escapeHTML(String(qty)),
          escapeHTML(String(item?.stock ?? 0)),
          escapeHTML(String(getAvailable(equipId))),
          escapeHTML(formatOwnershipSummary(item?.ownerships || []) || "-"),
        ],
      };
    })
    .sort((a, b) => compareText(a.name, b.name));
  const warnings = getDependencyWarnings(project.id);
  const historyEntries = getProjectHistoryEntries(project.name);
  const activeCheckoutQty = historyEntries.filter((entry) => !entry.returned).reduce((sum, entry) => sum + entry.qty, 0);
  const sections = [
    renderPrintSection(
      "選定サマリー",
      renderPrintSummary([
        { label: "現場名", value: project.name },
        { label: "選定機材数", value: `${rows.length} 種類` },
        { label: "選定合計", value: `${rows.reduce((sum, entry) => sum + Number(entry.cells[4]), 0)} 点` },
        { label: "持ち出し中", value: `${activeCheckoutQty} 点` },
      ])
    ),
    renderPrintSection(
      "選定表",
      renderPrintTable(
        ["メーカー", "機材名", "ジャンル", "種類", "選定数", "在庫", "現在残数", "所有内訳"],
        rows.map((entry) => entry.cells),
        "選定済み機材がありません。"
      ),
      project.name
    ),
  ];

  if ((project.externalItems || []).length > 0) {
    sections.push(
      renderPrintSection(
        "在庫外・レンタル機材",
        renderPrintTable(
          ["機材名", "調達先", "数量", "参考単価", "メモ"],
          project.externalItems.map((item) => [
            escapeHTML(item.name),
            escapeHTML(item.supplier || "未定"),
            escapeHTML(String(item.qty)),
            escapeHTML(formatPrice(item.unitPrice)),
            escapeHTML(item.notes || "-"),
          ])
        ),
        "自社在庫の集計・持ち出し確定には含まれません。"
      )
    );
  }

  if (warnings.length > 0) {
    sections.push(
      renderPrintSection(
        "不足している関連機材",
        renderPrintTable(
          ["基準機材", "必要機材", "現在数", "必要数", "不足", "区分"],
          warnings.map((warning) => [
            escapeHTML(`${warning.sourceItem?.name || "?"} ×${warning.sourceQty}`),
            escapeHTML(warning.targetItem?.name || "?"),
            escapeHTML(String(warning.currentTargetQty)),
            escapeHTML(String(warning.neededTargetQty)),
            escapeHTML(String(warning.shortfall)),
            escapeHTML(warning.required ? "必須" : "推奨"),
          ])
        ),
        "選定条件に基づく補足です。"
      )
    );
  }

  openPrintDocument({
    title: `選定表 ${project.name}`,
    subtitle: `保存時のファイル名目安: ${sanitizeFileName(`選定表_${project.name}`)}.pdf`,
    sections,
  });
}

function exportCheckoutPdf(projectId = state.activeSelectionProjectId) {
  const project = getSelectionProject(projectId);
  if (!project) {
    window.alert("現場が見つかりませんでした。");
    return;
  }

  const historyEntries = getProjectHistoryEntries(project.name);
  if (historyEntries.length === 0) {
    window.alert("この現場には持ち出し履歴がありません。");
    return;
  }

  const groups = groupHistoryEntries(historyEntries);
  const sections = [
    renderPrintSection(
      "持ち出しサマリー",
      renderPrintSummary([
        { label: "現場名", value: project.name },
        { label: "持ち出し件数", value: `${groups.length} 件` },
        { label: "持ち出し点数", value: `${historyEntries.reduce((sum, entry) => sum + entry.qty, 0)} 点` },
        { label: "未返却", value: `${historyEntries.filter((entry) => !entry.returned).reduce((sum, entry) => sum + entry.qty, 0)} 点` },
      ])
    ),
  ];

  groups.forEach(([key, items], index) => {
    const [projectName, person, destination, startDate, endDate] = key.split("|");
    const allReturned = items.every((item) => item.returned);
    sections.push(
      renderPrintSection(
        `持ち出し ${index + 1}`,
        `
          <div class="print-subsection">
            <span class="print-status">${escapeHTML(allReturned ? "返却済み" : "持ち出し中")}</span>
            <p class="print-inline-note">担当: ${escapeHTML(person || "-")} / 持ち出し先: ${escapeHTML(destination || "-")} / 期間: ${escapeHTML(formatDateRange(startDate, endDate))}</p>
          </div>
          <div class="print-subsection">
            ${renderPrintTable(
              ["機材", "数量", "所有割当", "状態", "返却日"],
              items.map((item) => [
                escapeHTML(buildEquipmentLabel(getEquipment(item.equipId))),
                escapeHTML(String(item.qty)),
                escapeHTML(formatAllocationSummary(item.allocations) || "-"),
                escapeHTML(item.returned ? "返却済み" : "持ち出し中"),
                escapeHTML(item.returnDate || "-"),
              ])
            )}
          </div>
        `,
        projectName || project.name
      )
    );
  });

  openPrintDocument({
    title: `持ち出し表 ${project.name}`,
    subtitle: `保存時のファイル名目安: ${sanitizeFileName(`持ち出し表_${project.name}`)}.pdf`,
    sections,
  });
}

function exportHistoryGroupPdf(historyIdsRaw) {
  const historyIds = String(historyIdsRaw || "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  const items = historyIds
    .map((historyId) => state.history.find((entry) => entry.id === historyId))
    .filter(Boolean);

  if (items.length === 0) {
    window.alert("出力対象の持ち出し履歴が見つかりませんでした。");
    return;
  }

  const first = items[0];
  const allReturned = items.every((item) => item.returned);
  const label = first.projectName || first.destination || first.person || "履歴";

  openPrintDocument({
    title: `持ち出し表 ${label}`,
    subtitle: `保存時のファイル名目安: ${sanitizeFileName(`持ち出し表_${label}`)}.pdf`,
    sections: [
      renderPrintSection(
        "持ち出しサマリー",
        renderPrintSummary([
          { label: "現場名", value: first.projectName || "-" },
          { label: "担当", value: first.person || "-" },
          { label: "持ち出し先", value: first.destination || "-" },
          { label: "状態", value: allReturned ? "返却済み" : "持ち出し中" },
          { label: "期間", value: formatDateRange(first.startDate || first.date, first.endDate || first.date) },
          { label: "合計", value: `${items.reduce((sum, item) => sum + item.qty, 0)} 点` },
        ])
      ),
      renderPrintSection(
        "持ち出し明細",
        renderPrintTable(
          ["機材", "数量", "所有割当", "状態", "返却日"],
          items.map((item) => [
            escapeHTML(buildEquipmentLabel(getEquipment(item.equipId))),
            escapeHTML(String(item.qty)),
            escapeHTML(formatAllocationSummary(item.allocations) || "-"),
            escapeHTML(item.returned ? "返却済み" : "持ち出し中"),
            escapeHTML(item.returnDate || "-"),
          ])
        )
      ),
    ],
  });
}

function exportOverallResultPdf() {
  const aggregate = new Map();
  const externalRows = state.selectionProjects.flatMap((project) =>
    (project.externalItems || []).map((item) => ({ projectName: project.name, ...item }))
  );

  state.selectionProjects.forEach((project) => {
    getSelectionProjectRequirementMap(project).forEach((qty, equipId) => {
      const current = aggregate.get(equipId) ?? { qty: 0, projects: [] };
      current.qty += qty;
      current.projects.push(`${project.name} ×${qty}`);
      aggregate.set(equipId, current);
    });
  });

  if (aggregate.size === 0 && externalRows.length === 0 && state.history.length === 0) {
    window.alert("全体リザルトに出力できるデータがありません。");
    return;
  }

  const aggregateRows = Array.from(aggregate.entries())
    .map(([equipId, entry]) => {
      const item = getEquipment(equipId);
      return {
        name: buildEquipmentLabel(item),
        cells: [
          escapeHTML(item?.manufacturer || "-"),
          escapeHTML(item?.name || "(不明)"),
          escapeHTML(String(item?.stock ?? 0)),
          escapeHTML(String(entry.qty)),
          escapeHTML(String(getCheckedOutQty(equipId))),
          escapeHTML(String(getAvailable(equipId))),
          escapeHTML(entry.projects.join(" / ")),
        ],
      };
    })
    .sort((a, b) => compareText(a.name, b.name));

  const sections = [
    renderPrintSection(
      "全体サマリー",
      renderPrintSummary([
        { label: "現場数", value: `${state.selectionProjects.length} 件` },
        { label: "選定合計", value: `${aggregateRows.reduce((sum, entry) => sum + Number(entry.cells[3]), 0)} 点` },
        { label: "持ち出し中", value: `${state.history.filter((entry) => !entry.returned).reduce((sum, entry) => sum + entry.qty, 0)} 点` },
        { label: "機材種類", value: `${aggregateRows.length} 種類` },
        { label: "外部調達", value: `${externalRows.reduce((sum, item) => sum + item.qty, 0)} 点` },
      ])
    ),
    renderPrintSection(
      "全体リザルト",
      renderPrintTable(
        ["メーカー", "機材名", "在庫", "選定合計", "持ち出し中", "現在残数", "現場内訳"],
        aggregateRows.map((entry) => entry.cells),
        "集計対象の選定データがありません。"
      ),
      "全現場の選定状況を合算した一覧です。"
    ),
  ];

  if (externalRows.length > 0) {
    sections.push(
      renderPrintSection(
        "在庫外・レンタル機材",
        renderPrintTable(
          ["現場", "機材名", "調達先", "数量", "参考単価", "メモ"],
          externalRows.map((item) => [
            escapeHTML(item.projectName),
            escapeHTML(item.name),
            escapeHTML(item.supplier || "未定"),
            escapeHTML(String(item.qty)),
            escapeHTML(formatPrice(item.unitPrice)),
            escapeHTML(item.notes || "-"),
          ])
        ),
        "自社在庫とは分けて表示しています。"
      )
    );
  }

  state.selectionProjects.forEach((project) => {
    const projectRows = Array.from(getSelectionProjectRequirementMap(project).entries())
      .map(([equipId, qty]) => {
        const item = getEquipment(equipId);
        return {
          name: buildEquipmentLabel(item),
          cells: [
            escapeHTML(item?.manufacturer || "-"),
            escapeHTML(item?.name || "(不明)"),
            escapeHTML(String(qty)),
            escapeHTML(String(getCheckedOutQty(equipId))),
            escapeHTML(String(getAvailable(equipId))),
          ],
        };
      })
      .sort((a, b) => compareText(a.name, b.name));
    const projectHistory = getProjectHistoryEntries(project.name);
    sections.push(
      renderPrintSection(
        `現場別リザルト: ${project.name}`,
        `
          ${renderPrintSummary([
            { label: "選定種類", value: `${projectRows.length} 種類` },
            { label: "選定合計", value: `${projectRows.reduce((sum, entry) => sum + Number(entry.cells[2]), 0)} 点` },
            { label: "持ち出し履歴", value: `${projectHistory.length} 件` },
            { label: "未返却", value: `${projectHistory.filter((entry) => !entry.returned).reduce((sum, entry) => sum + entry.qty, 0)} 点` },
          ])}
          <div class="print-subsection">
            ${renderPrintTable(
              ["メーカー", "機材名", "選定数", "持ち出し中", "現在残数"],
              projectRows.map((entry) => entry.cells),
              "この現場の選定はありません。"
            )}
          </div>
        `
      )
    );
  });

  const activeHistory = state.history.filter((entry) => !entry.returned);
  if (activeHistory.length > 0) {
    sections.push(
      renderPrintSection(
        "持ち出し中一覧",
        renderPrintTable(
          ["現場", "機材", "数量", "持ち出し先", "担当", "期間", "所有割当"],
          activeHistory.map((entry) => [
            escapeHTML(entry.projectName || "-"),
            escapeHTML(buildEquipmentLabel(getEquipment(entry.equipId))),
            escapeHTML(String(entry.qty)),
            escapeHTML(entry.destination || "-"),
            escapeHTML(entry.person || "-"),
            escapeHTML(formatDateRange(entry.startDate || entry.date, entry.endDate || entry.date)),
            escapeHTML(formatAllocationSummary(entry.allocations) || "-"),
          ])
        )
      )
    );
  }

  openPrintDocument({
    title: "全体リザルト",
    subtitle: `保存時のファイル名目安: ${sanitizeFileName("全体リザルト")}.pdf`,
    sections,
  });
}

function exportAppData() {
  state.estimateExportModal = {
    settings: createEstimateExportSettings(state.appSettings?.estimatePageSettings || {}),
  };
  render();
}

function downloadExportDataJson(settingsOverride = null) {
  const stamp = new Date().toISOString().slice(0, 10);
  const payload = buildExportPayload(settingsOverride);
  downloadTextFile(`equipment-export-${stamp}.json`, JSON.stringify(payload, null, 2), "application/json");
}

function closeEstimateExportModal() {
  state.estimateExportModal = null;
  render();
  refreshRemoteStateIfPending();
}

function syncEstimateExportSettingsFromDOM() {
  const root = document.querySelector("[data-estimate-export-form]");
  if (!root || !state.estimateExportModal) {
    return;
  }

  const showStock = root.querySelector("#estimate-export-show-stock")?.checked ?? false;
  state.estimateExportModal.settings = createEstimateExportSettings({
    showCostPrice: root.querySelector("#estimate-export-show-cost-price")?.checked,
    showStock,
    ignoreStockLimit: showStock
      ? false
      : root.querySelector("#estimate-export-ignore-stock-limit")?.checked,
    showAdjustments: root.querySelector("#estimate-export-show-adjustments")?.checked,
  });
}

function parseImportedData(rawText) {
  const parsed = JSON.parse(rawText);

  if (Array.isArray(parsed)) {
    const equipment = parsed.map(normalizeEquipment);
    return {
      equipment,
      packs: [],
      extraFeeTemplates: [],
      history: [],
      nextId: parsed.reduce((max, item, index) => Math.max(max, toPositiveInt(item?.id, index + 1)), 0) + 1,
      estimateProjects: [],
      selectionProjects: [],
      dependencyRules: [],
    };
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("JSONの形式を認識できませんでした。");
  }

  if (!Array.isArray(parsed.equipment)) {
    throw new Error("機材データが見つかりませんでした。");
  }

  const equipment = parsed.equipment.map(normalizeEquipment);
  const packs = normalizePackCatalog(parsed.packs, equipment);
  const extraFeeTemplates = normalizeExtraFeeTemplates(parsed.extraFeeTemplates);
  const history = normalizeHistory(parsed.history, equipment);
  const estimateProjects = normalizeEstimateProjects(parsed.estimateProjects, equipment, packs, extraFeeTemplates);
  const selectionProjects = normalizeSelectionProjects(parsed.selectionProjects, equipment, packs);
  const dependencyRules = normalizeDependencyRules(parsed.dependencyRules, equipment);
  const appSettings = createAppSettings(parsed.appSettings);
  const maxId = equipment.reduce((max, item) => Math.max(max, toPositiveInt(item.id, 0)), 0);

  return {
    equipment,
    packs,
    extraFeeTemplates,
    history,
    nextId: Math.max(toPositiveInt(parsed.nextId, maxId + 1), maxId + 1),
    estimateProjects,
    selectionProjects,
    dependencyRules,
    appSettings,
  };
}

async function importAppData(file) {
  if (!file) {
    return;
  }

  if (!window.confirm("現在の公開側データを、このファイルの内容で置き換えます。よろしいですか？")) {
    return;
  }

  try {
    const rawText = await file.text();
    const imported = parseImportedData(rawText);
    state.equipment = imported.equipment;
    state.packs = imported.packs || [];
    state.extraFeeTemplates = imported.extraFeeTemplates || [];
    state.history = imported.history;
    state.nextId = imported.nextId;
    state.estimateProjects = imported.estimateProjects || [];
    state.selectionProjects = imported.selectionProjects;
    state.dependencyRules = imported.dependencyRules || [];
    state.appSettings = imported.appSettings || createAppSettings();
    state.activeEstimateProjectId = imported.estimateProjects?.[0]?.id ?? null;
    state.activeSelectionProjectId = imported.selectionProjects[0]?.id ?? null;
    state.searchText = "";
    state.filterManufacturer = "";
    state.filterGenre = "";
    state.filterType = "";
    state.filterOwnership = "";
    persistState();
    render();
    window.alert(`${state.equipment.length} 件の機材データを読み込みました。`);
  } catch (error) {
    window.alert("読み込みに失敗しました。JSONファイルの内容を確認してください。");
  }
}

function openImportPicker() {
  document.getElementById("import-data-file")?.click();
}

function getEquipment(id) {
  return state.equipment.find((item) => item.id === Number(id));
}

function getPack(packId) {
  return state.packs.find((item) => item.id === String(packId)) ?? null;
}

function getExtraFeeTemplate(templateId) {
  return state.extraFeeTemplates.find((item) => item.id === String(templateId)) ?? null;
}

function getOwnershipNames() {
  return [...new Set(state.equipment.flatMap((item) => item.ownerships.map((entry) => entry.name)).filter(Boolean))].sort(compareText);
}

function getManufacturerOptions() {
  return [...new Set(state.equipment.map((item) => item.manufacturer).filter(Boolean))].sort(compareText);
}

const japaneseCollator = new Intl.Collator("ja", { numeric: true, sensitivity: "base" });
const GENRE_DISPLAY_ORDER = ["音響", "映像", "写真", "照明"];

function compareText(a, b) {
  return japaneseCollator.compare(String(a || ""), String(b || ""));
}

function getGenreDisplayRank(value) {
  const text = String(value || "").trim();
  const rank = GENRE_DISPLAY_ORDER.findIndex((genre) => text.startsWith(genre));
  return rank === -1 ? GENRE_DISPLAY_ORDER.length : rank;
}

function compareGenres(a, b) {
  return getGenreDisplayRank(a) - getGenreDisplayRank(b) || compareText(a, b);
}

function compareOptionalText(a, b, comparator = compareText) {
  const aText = String(a || "").trim();
  const bText = String(b || "").trim();
  if (!aText && bText) return 1;
  if (aText && !bText) return -1;
  return comparator(aText, bText);
}

function getPrimarySortedValue(values, comparator = compareText) {
  return [...(values || [])].filter(Boolean).sort(comparator)[0] || "";
}

function getRegistrationValue(item) {
  const timestamp = Date.parse(item.createdAt || "");
  return Number.isFinite(timestamp) ? timestamp : toPositiveInt(item.id, 0);
}

function sortEquipment(items, sortMode = "default", direction = "asc") {
  const directionMultiplier = direction === "desc" ? -1 : 1;
  return [...items].sort((a, b) => {
    let comparison = 0;
    if (sortMode === "name") {
      comparison = compareOptionalText(a.name, b.name)
        || compareOptionalText(a.manufacturer, b.manufacturer)
        || a.id - b.id;
    } else if (sortMode === "registered") {
      comparison = getRegistrationValue(a) - getRegistrationValue(b)
        || compareOptionalText(a.name, b.name);
    } else if (sortMode === "stock") {
      comparison = getAvailable(a.id) - getAvailable(b.id)
        || a.stock - b.stock
        || compareOptionalText(a.name, b.name);
    } else {
      const aGenre = getPrimarySortedValue(a.genres, compareGenres);
      const bGenre = getPrimarySortedValue(b.genres, compareGenres);
      const aType = getPrimarySortedValue(a.types);
      const bType = getPrimarySortedValue(b.types);
      comparison = compareOptionalText(aGenre, bGenre, compareGenres)
        || compareOptionalText(aType, bType)
        || compareOptionalText(a.name, b.name)
        || compareOptionalText(a.manufacturer, b.manufacturer)
        || a.id - b.id;
    }
    return comparison * directionMultiplier;
  });
}

function getFieldOptions(fieldName) {
  const values = fieldName === "types"
    ? state.equipment.flatMap((item) => item.types || [])
    : fieldName === "genres"
      ? state.equipment.flatMap((item) => item.genres || [])
    : state.equipment.map((item) => String(item[fieldName] || "").trim());
  return [...new Set(values.map((item) => String(item || "").trim()).filter(Boolean))]
    .sort(fieldName === "genres" ? compareGenres : compareText);
}

function getCheckedOutQty(equipId) {
  return state.history
    .filter((item) => item.equipId === equipId && !item.returned)
    .reduce((sum, item) => sum + item.qty, 0);
}

function getCheckedOutOwnershipQty(equipId, ownerName) {
  return state.history
    .filter((item) => item.equipId === equipId && !item.returned)
    .reduce((sum, item) => {
      const qty = item.allocations
        .filter((allocation) => allocation.ownerName === ownerName)
        .reduce((allocationSum, allocation) => allocationSum + allocation.qty, 0);
      return sum + qty;
    }, 0);
}

function getSelectionProject(projectId) {
  return state.selectionProjects.find((project) => project.id === projectId) ?? null;
}

function getEstimateProject(projectId) {
  return state.estimateProjects.find((project) => project.id === projectId) ?? null;
}

function getActiveEstimateProject() {
  return getEstimateProject(state.activeEstimateProjectId);
}

function getEstimateSelections(projectId = state.activeEstimateProjectId) {
  return getEstimateProject(projectId)?.items ?? [];
}

function getEstimatePackSelections(projectId = state.activeEstimateProjectId) {
  return getEstimateProject(projectId)?.packItems ?? [];
}

function getEstimateExtraItems(projectId = state.activeEstimateProjectId) {
  return getEstimateProject(projectId)?.extraItems ?? [];
}

function getProjectExternalItems(project) {
  return project?.externalItems ?? [];
}

function getEstimateSelectedExtraQty(projectId, templateId) {
  return getEstimateExtraItems(projectId)
    .filter((item) => item.extraFeeId === String(templateId))
    .reduce((sum, item) => sum + item.qty, 0);
}

function getActiveSelectionProject() {
  return getSelectionProject(state.activeSelectionProjectId);
}

function getProjectSelections(projectId = state.activeSelectionProjectId) {
  return getSelectionProject(projectId)?.items ?? [];
}

function getProjectPackSelections(projectId = state.activeSelectionProjectId) {
  return getSelectionProject(projectId)?.packItems ?? [];
}

function getProjectSelectedQty(projectId, equipId) {
  return getProjectSelections(projectId).find((item) => item.equipId === Number(equipId))?.qty ?? 0;
}

function getEstimateSelectedQty(projectId, equipId) {
  return getEstimateSelections(projectId).find((item) => item.equipId === Number(equipId))?.qty ?? 0;
}

function getEstimateRequiredQty(projectId, equipId) {
  const project = getEstimateProject(projectId);
  if (!project) {
    return 0;
  }

  const targetId = Number(equipId);
  let qty = getEstimateSelectedQty(projectId, targetId);

  (project.packItems || []).forEach((entry) => {
    const pack = getPack(entry.packId);
    (pack?.items || []).forEach((packItem) => {
      if (packItem.equipId === targetId) {
        qty += packItem.qty * entry.qty;
      }
    });
  });

  return qty;
}

function getEstimateRemainingStock(projectId, equipId) {
  const item = getEquipment(equipId);
  if (!item) {
    return 0;
  }

  return item.stock - getEstimateRequiredQty(projectId, equipId);
}

function canAddEstimateSelection(projectId, equipId) {
  return Boolean(getEstimateProject(projectId) && getEquipment(equipId));
}

function canAddEstimatePackSelection(projectId, packId) {
  const project = getEstimateProject(projectId);
  const pack = getPack(packId);
  if (!project || !pack) {
    return false;
  }

  return true;
}

function getSelectedQty(equipId) {
  return getProjectSelectedQty(state.activeSelectionProjectId, equipId);
}

function getProjectSelectedPackQty(projectId, packId) {
  return getProjectPackSelections(projectId).find((item) => item.packId === String(packId))?.qty ?? 0;
}

function getEstimateSelectedPackQty(projectId, packId) {
  return getEstimatePackSelections(projectId).find((item) => item.packId === String(packId))?.qty ?? 0;
}

function getSelectedPackQty(packId) {
  return getProjectSelectedPackQty(state.activeSelectionProjectId, packId);
}

function getReservedSelectionQty(equipId) {
  return state.selectionProjects.reduce(
    (sum, project) => sum + getProjectSelectedQty(project.id, equipId),
    0
  );
}

function getSelectionStockIssues(project) {
  if (!project) {
    return [];
  }

  return (project.items || []).map((selection) => {
    const item = getEquipment(selection.equipId);
    if (!item) {
      return null;
    }
    // プランニング中の選定同士では在庫を仮押さえしない。
    // 実際に持ち出し確定された数量だけを差し引いて確定可否を判定する。
    const availableForProject = Math.max(
      0,
      item.stock - getCheckedOutQty(item.id)
    );
    const shortfall = Math.max(0, selection.qty - availableForProject);
    return shortfall > 0 ? { item, requestedQty: selection.qty, availableQty: availableForProject, shortfall } : null;
  }).filter(Boolean);
}

function getEstimateStockIssues(project) {
  if (!project) {
    return [];
  }

  return state.equipment.map((item) => {
    const requestedQty = getEstimateRequiredQty(project.id, item.id);
    if (requestedQty <= 0) {
      return null;
    }
    const availableQty = Math.max(0, item.stock - getCheckedOutQty(item.id) - getReservedSelectionQty(item.id));
    const shortfall = Math.max(0, requestedQty - availableQty);
    return shortfall > 0 ? { item, requestedQty, availableQty, shortfall } : null;
  }).filter(Boolean);
}

function confirmEstimateLinkedReduction(project, equipId, removingAll = false) {
  if (!project?.sourceEstimateId) {
    return true;
  }
  const estimateQty = toPositiveInt(project.sourceEstimateQuantities?.[equipId], 0);
  const currentQty = getProjectSelectedQty(project.id, equipId);
  const nextQty = removingAll ? 0 : Math.max(0, currentQty - 1);
  if (nextQty >= estimateQty) {
    return true;
  }
  const item = getEquipment(equipId);
  const actionLabel = removingAll ? "選定から外す" : "数量を減らす";
  return window.confirm(
    `この現場は見積もり「${project.sourceEstimateName || project.name}」から作成されています。\n${item?.name || "機材"} を${actionLabel}と、見積数量 ${estimateQty} より少なくなります。続けますか？`
  );
}

function getSelectionProjectTotals(project) {
  const items = project?.items ?? [];
  const packItems = project?.packItems ?? [];
  const externalItems = project?.externalItems ?? [];
  return {
    itemCount: items.length,
    qty: items.reduce((sum, item) => sum + item.qty, 0),
    packCount: packItems.length,
    packQty: packItems.reduce((sum, item) => sum + item.qty, 0),
    externalCount: externalItems.length,
    externalQty: externalItems.reduce((sum, item) => sum + item.qty, 0),
  };
}

function getEstimateProjectTotals(project) {
  const items = project?.items ?? [];
  const packItems = project?.packItems ?? [];
  const extraItems = project?.extraItems ?? [];
  const externalItems = project?.externalItems ?? [];
  return {
    itemCount: items.length,
    qty: items.reduce((sum, item) => sum + item.qty, 0),
    packCount: packItems.length,
    packQty: packItems.reduce((sum, item) => sum + item.qty, 0),
    extraCount: extraItems.length,
    externalCount: externalItems.length,
    externalQty: externalItems.reduce((sum, item) => sum + item.qty, 0),
  };
}

function getPackItemSummary(pack) {
  return (pack?.items || [])
    .map((entry) => {
      const item = getEquipment(entry.equipId);
      return item ? `${item.name} ×${entry.qty}` : "";
    })
    .filter(Boolean)
    .join(" / ");
}

function getTotalSelectionQty() {
  return state.selectionProjects.reduce((sum, project) => sum + getSelectionProjectTotals(project).qty, 0);
}

function getNextEstimateProjectName() {
  const names = new Set(state.estimateProjects.map((project) => project.name));
  let index = 1;
  while (names.has(`見積もり${index}`)) {
    index += 1;
  }
  return `見積もり${index}`;
}

function getNextSelectionProjectName() {
  const names = new Set(state.selectionProjects.map((project) => project.name));
  let index = 1;
  while (names.has(`現場${index}`)) {
    index += 1;
  }
  return `現場${index}`;
}

function createSelectionProject(name = "") {
  return {
    id: `project-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name: String(name || "").trim() || getNextSelectionProjectName(),
    sourceEstimateId: "",
    sourceEstimateName: "",
    sourceEstimateQuantities: {},
    items: [],
    packItems: [],
    externalItems: [],
  };
}

function createEstimateProject(name = "") {
  return {
    id: `estimate-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name: String(name || "").trim() || getNextEstimateProjectName(),
    items: [],
    packItems: [],
    extraItems: [],
    externalItems: [],
  };
}

function openProjectModal(type) {
  if (type !== "estimate" && type !== "selection") {
    return;
  }

  state.projectModalType = type;
  state.projectModalName = type === "estimate"
    ? getNextEstimateProjectName()
    : getNextSelectionProjectName();
  state.showProjectModal = true;
  render();
}

function closeProjectModal({ shouldRender = true } = {}) {
  state.showProjectModal = false;
  state.projectModalType = "";
  state.projectModalName = "";
  if (shouldRender) {
    render();
  }
}

function confirmProjectModal() {
  if (!state.showProjectModal || !state.projectModalType) {
    return;
  }

  if (state.projectModalType === "estimate") {
    const suggestedName = getNextEstimateProjectName();
    const project = createEstimateProject(state.projectModalName.trim() || suggestedName);
    state.estimateProjects.push(project);
    state.activeEstimateProjectId = project.id;
    state.tab = "estimate";
  } else {
    const suggestedName = getNextSelectionProjectName();
    const project = createSelectionProject(state.projectModalName.trim() || suggestedName);
    state.selectionProjects.push(project);
    state.activeSelectionProjectId = project.id;
    state.tab = "selected";
  }

  persistState();
  closeProjectModal({ shouldRender: false });
  render();
}

function refreshRemoteStateIfPending() {
  if (state.sync.pendingRemote) {
    refreshRemoteState({ silent: true, force: true });
  }
}

function ensureActiveSelectionProject() {
  const active = getActiveSelectionProject();
  if (active) {
    return active;
  }

  const project = createSelectionProject(getNextSelectionProjectName());
  state.selectionProjects.push(project);
  state.activeSelectionProjectId = project.id;
  return project;
}

function ensureActiveEstimateProject() {
  const active = getActiveEstimateProject();
  if (active) {
    return active;
  }

  const project = createEstimateProject(getNextEstimateProjectName());
  state.estimateProjects.push(project);
  state.activeEstimateProjectId = project.id;
  return project;
}

function setActiveSelectionProject(projectId) {
  if (!getSelectionProject(projectId)) {
    return;
  }
  state.activeSelectionProjectId = projectId;
  render();
}

function setActiveEstimateProject(projectId) {
  if (!getEstimateProject(projectId)) {
    return;
  }
  state.activeEstimateProjectId = projectId;
  render();
}

function createSelectionProjectFromPrompt() {
  openProjectModal("selection");
}

function createEstimateProjectFromPrompt() {
  openProjectModal("estimate");
}

function deleteSelectionProject(projectId) {
  const project = getSelectionProject(projectId);
  if (!project) {
    return;
  }

  if (!window.confirm(`「${project.name}」を削除しますか？`)) {
    return;
  }

  state.selectionProjects = state.selectionProjects.filter((entry) => entry.id !== projectId);
  if (state.activeSelectionProjectId === projectId) {
    state.activeSelectionProjectId = state.selectionProjects[0]?.id ?? null;
  }
  if (state.checkoutProjectId === projectId) {
    state.showCheckoutModal = false;
    state.checkoutForm = null;
    state.checkoutProjectId = null;
  }
  persistState();
  render();
}

function deleteEstimateProject(projectId) {
  const project = getEstimateProject(projectId);
  if (!project) {
    return;
  }

  if (!window.confirm(`「${project.name}」を削除しますか？`)) {
    return;
  }

  state.estimateProjects = state.estimateProjects.filter((entry) => entry.id !== projectId);
  if (state.activeEstimateProjectId === projectId) {
    state.activeEstimateProjectId = state.estimateProjects[0]?.id ?? null;
  }
  persistState();
  render();
}

function convertEstimateToSelection(projectId) {
  const estimate = getEstimateProject(projectId);
  if (!estimate) {
    return;
  }

  const merged = new Map();
  estimate.items.forEach((item) => {
    merged.set(item.equipId, (merged.get(item.equipId) ?? 0) + item.qty);
  });

  estimate.packItems.forEach((entry) => {
    const pack = getPack(entry.packId);
    (pack?.items || []).forEach((packItem) => {
      const qty = packItem.qty * entry.qty;
      merged.set(packItem.equipId, (merged.get(packItem.equipId) ?? 0) + qty);
    });
  });

  const overStockItems = Array.from(merged.entries()).map(([equipId, qty]) => {
    const item = getEquipment(equipId);
    return item && qty > item.stock ? { item, qty } : null;
  }).filter(Boolean);
  if (overStockItems.length > 0) {
    window.alert(`一現場で登録総数を超える機材は選定できません。\n${overStockItems.map(({ item, qty }) => `${item.name}：見積 ${qty} / 総数 ${item.stock}`).join("\n")}\n見積数量を総数以下に調整してから転用してください。`);
    return;
  }

  const project = createSelectionProject(`${estimate.name}`);
  project.sourceEstimateId = estimate.id;
  project.sourceEstimateName = estimate.name;
  project.sourceEstimateQuantities = Object.fromEntries(merged.entries());
  project.items = Array.from(merged.entries()).map(([equipId, qty]) => ({
    id: `selection-${Date.now()}-${equipId}`,
    equipId,
    qty,
  }));
  project.packItems = [];
  project.externalItems = (estimate.externalItems || []).map((item) => createExternalEquipmentItem({
    ...item,
    sourceEstimateQty: item.qty,
  }));

  state.selectionProjects.push(project);
  state.activeSelectionProjectId = project.id;
  state.tab = "selected";
  persistState();
  render();
}

function getAvailable(equipId) {
  const item = getEquipment(equipId);
  if (!item) {
    return 0;
  }

  return Math.max(0, item.stock - getCheckedOutQty(equipId) - getReservedSelectionQty(equipId));
}

function getOwnershipAvailability(equipId) {
  const item = getEquipment(equipId);
  if (!item) {
    return [];
  }

  return item.ownerships.map((entry) => {
    const checkedOut = getCheckedOutOwnershipQty(equipId, entry.name);
    return {
      ownerName: entry.name,
      total: entry.qty,
      checkedOut,
      available: Math.max(0, entry.qty - checkedOut),
    };
  });
}

function formatOwnershipSummary(ownerships) {
  return ownerships
    .map((entry) => `${entry.name} ${entry.qty}`)
    .join(" / ");
}

function formatAllocationSummary(allocations) {
  return allocations
    .filter((entry) => entry.qty > 0)
    .map((entry) => `${entry.ownerName} ${entry.qty}`)
    .join(" / ");
}

function formatTypesSummary(types) {
  return (types || []).join(" / ");
}

function formatPrice(amount) {
  if (!amount && amount !== 0) return "-";
  return `¥${Number(amount).toLocaleString("ja-JP")}`;
}

function getPriceAdjustmentBase(scope, items, subtotal) {
  if (scope === "project") {
    return {
      amount: subtotal,
      label: "全体",
    };
  }

  const item = items.find((entry) => entry.scopeKey === String(scope));
  return {
    amount: item?.lineTotal ?? 0,
    label: item?.name || "項目",
  };
}

function getDependencyWarnings(projectId) {
  const project = getSelectionProject(projectId);
  if (!project || state.dependencyRules.length === 0) return [];

  const selectedMap = new Map();
  project.items.forEach((item) => selectedMap.set(item.equipId, item.qty));

  const warnings = [];
  state.dependencyRules.forEach((rule) => {
    const sourceQty = selectedMap.get(rule.sourceEquipId) || 0;
    if (sourceQty <= 0) return;

    const neededTargetQty = Math.ceil(sourceQty / rule.sourcePerTarget);
    const currentTargetQty = selectedMap.get(rule.targetEquipId) || 0;

    if (currentTargetQty < neededTargetQty) {
      const sourceItem = getEquipment(rule.sourceEquipId);
      const targetItem = getEquipment(rule.targetEquipId);
      warnings.push({
        rule,
        sourceItem,
        targetItem,
        sourceQty,
        neededTargetQty,
        currentTargetQty,
        shortfall: neededTargetQty - currentTargetQty,
        required: rule.required,
      });
    }
  });

  return warnings;
}

function calcProjectPrice(projectId, adjustments) {
  const project = getEstimateProject(projectId);
  if (!project) return { items: [], subtotal: 0, adjustments: [], total: 0 };

  const equipmentItems = project.items.map((selection) => {
    const item = getEquipment(selection.equipId);
    const unitPrice = item?.price || 0;
    const lineTotal = unitPrice * selection.qty;
    return {
      scopeKey: `equipment:${selection.equipId}`,
      equipId: selection.equipId,
      name: item ? `${item.manufacturer} ${item.name}` : "(不明)",
      qty: selection.qty,
      unitPrice,
      lineTotal,
    };
  });

  const packItems = (project.packItems || []).map((selection) => {
    const pack = getPack(selection.packId);
    const unitPrice = toPositiveInt(selection.unitPrice, pack?.price || 0);
    const lineTotal = unitPrice * selection.qty;
    return {
      scopeKey: `pack:${selection.packId}`,
      packId: selection.packId,
      name: pack ? `セット: ${pack.name}` : "セット(不明)",
      qty: selection.qty,
      unitPrice,
      lineTotal,
    };
  });

  const extraItems = (project.extraItems || []).map((entry) => ({
    scopeKey: `extra:${entry.id}`,
    extraId: entry.id,
    name: `${entry.category}: ${entry.name}`,
    qty: entry.qty,
    unitPrice: entry.unitPrice,
    lineTotal: entry.unitPrice * entry.qty,
  }));

  const externalItems = (project.externalItems || []).map((entry) => ({
    scopeKey: `external:${entry.id}`,
    externalId: entry.id,
    name: `外部調達: ${entry.name}${entry.supplier ? `（${entry.supplier}）` : ""}`,
    qty: entry.qty,
    unitPrice: entry.unitPrice,
    lineTotal: entry.unitPrice * entry.qty,
  }));

  const items = [...equipmentItems, ...packItems, ...extraItems, ...externalItems];

  const subtotal = items.reduce((sum, entry) => sum + entry.lineTotal, 0);

  const appliedAdjustments = (adjustments || []).map((adj) => {
    const base = getPriceAdjustmentBase(adj.scope, items, subtotal);
    let amount = 0;
    if (adj.type === "discount-pct") {
      amount = -Math.round(base.amount * (toPositiveInt(adj.value, 0) / 100));
    } else if (adj.type === "surcharge-pct") {
      amount = Math.round(base.amount * (toPositiveInt(adj.value, 0) / 100));
    } else if (adj.type === "discount-fixed") {
      amount = -toPositiveInt(adj.value, 0);
    } else if (adj.type === "surcharge-fixed") {
      amount = toPositiveInt(adj.value, 0);
    }
    return {
      ...adj,
      amount,
      scopeLabel: base.label,
    };
  });

  const adjustmentTotal = appliedAdjustments.reduce((sum, adj) => sum + adj.amount, 0);
  const total = Math.max(0, subtotal + adjustmentTotal);

  return { items, subtotal, adjustments: appliedAdjustments, total };
}

function openPriceCalcModal(projectId) {
  const project = getEstimateProject(projectId);
  if (!project) return;
  state.priceCalcProjectId = projectId;
  state.priceCalcAdjustments = [];
  state.showPriceCalcModal = true;
  render();
}

function closePriceCalcModal() {
  state.showPriceCalcModal = false;
  state.priceCalcProjectId = null;
  state.priceCalcAdjustments = [];
  render();
}

function addPriceAdjustment() {
  state.priceCalcAdjustments.push(createPriceAdjustment());
  render();
}

function removePriceAdjustment(adjId) {
  state.priceCalcAdjustments = state.priceCalcAdjustments.filter((a) => a.id !== adjId);
  render();
}

function syncPriceAdjustmentsFromDOM() {
  const root = document.querySelector("[data-price-calc-form]");
  if (!root) return;

  state.priceCalcAdjustments = Array.from(root.querySelectorAll("[data-adj-row]")).map((row) => createPriceAdjustment({
    id: row.dataset.adjId,
    scope: row.querySelector("[data-adj-scope]")?.value || "project",
    type: row.querySelector("[data-adj-type]")?.value || "discount-pct",
    value: toPositiveInt(row.querySelector("[data-adj-value]")?.value, 0),
    label: row.querySelector("[data-adj-label]")?.value.trim() || "",
  }));
}

function addAddFormDependencyRule() {
  syncAddFormFromDOM();
  state.addForm.dependencyRules = [...(state.addForm.dependencyRules || []), createDependencyRuleDraft()];
  render();
}

function removeAddFormDependencyRule(ruleId) {
  syncAddFormFromDOM();
  state.addForm.dependencyRules = (state.addForm.dependencyRules || []).filter((entry) => entry.id !== ruleId);
  render();
}

function getActiveFilters(overrides = {}) {
  return {
    keyword: state.searchText.trim().toLowerCase(),
    manufacturer: state.filterManufacturer,
    genre: state.filterGenre,
    type: state.filterType,
    ownership: state.filterOwnership,
    ...overrides,
  };
}

function matchesEquipmentFilters(item, filters) {
  if (filters.keyword) {
    const ownershipText = item.ownerships.map((entry) => entry.name).join(" ");
    const genreText = (item.genres || []).join(" ");
    const typeText = (item.types || []).join(" ");
    const haystack = `${item.manufacturer} ${item.name} ${item.notes} ${ownershipText} ${genreText} ${typeText}`.toLowerCase();
    if (!haystack.includes(filters.keyword)) {
      return false;
    }
  }

  if (filters.manufacturer && item.manufacturer !== filters.manufacturer) {
    return false;
  }

  if (filters.genre && !(item.genres || []).includes(filters.genre)) {
    return false;
  }

  if (filters.type && !(item.types || []).includes(filters.type)) {
    return false;
  }

  if (filters.ownership && !item.ownerships.some((entry) => entry.name === filters.ownership)) {
    return false;
  }

  return true;
}

function getEquipmentByFilters(overrides = {}) {
  const filters = getActiveFilters(overrides);
  return state.equipment.filter((item) => matchesEquipmentFilters(item, filters));
}

function getLinkedFilterOptions(fieldName) {
  const baseItems = getEquipmentByFilters({
    manufacturer: fieldName === "manufacturer" ? "" : state.filterManufacturer,
    genre: fieldName === "genre" ? "" : state.filterGenre,
    type: fieldName === "type" ? "" : state.filterType,
    ownership: fieldName === "ownership" ? "" : state.filterOwnership,
  });

  if (fieldName === "manufacturer") {
    return [...new Set(baseItems.map((item) => item.manufacturer).filter(Boolean))].sort(compareText);
  }

  if (fieldName === "genre") {
    return [...new Set(baseItems.flatMap((item) => item.genres || []).map((entry) => String(entry || "").trim()).filter(Boolean))].sort(compareGenres);
  }

  if (fieldName === "type") {
    return [...new Set(baseItems.flatMap((item) => item.types || []).map((entry) => String(entry || "").trim()).filter(Boolean))].sort(compareText);
  }

  if (fieldName === "ownership") {
    return [...new Set(baseItems.flatMap((item) => item.ownerships.map((entry) => entry.name)).filter(Boolean))].sort(compareText);
  }

  return [];
}

function getFilteredEquipment(sortMode = "default", direction = "asc") {
  return sortEquipment(getEquipmentByFilters(), sortMode, direction);
}

function getPackFilteredEquipment() {
  const filters = {
    keyword: state.packFilterKeyword.trim().toLowerCase(),
    manufacturer: state.packFilterManufacturer,
    genre: state.packFilterGenre,
    type: state.packFilterType,
    ownership: state.packFilterOwnership,
  };
  return sortEquipment(state.equipment.filter((item) => matchesEquipmentFilters(item, filters)));
}

function clearPackFilters() {
  state.packFilterKeyword = "";
  state.packFilterManufacturer = "";
  state.packFilterGenre = "";
  state.packFilterType = "";
  state.packFilterOwnership = "";
  render();
}

function groupHistory() {
  return groupHistoryEntries(state.history);
}

function getStats() {
  return {
    totalItems: state.equipment.length,
    activeCheckoutCount: state.history.filter((item) => !item.returned).reduce((sum, item) => sum + item.qty, 0),
    availableNow: state.equipment.reduce((sum, item) => sum + getAvailable(item.id), 0),
  };
}

function badge(label, kind) {
  return `<span class="badge ${kind}">${escapeHTML(label)}</span>`;
}

function ownershipBadges(ownerships) {
  return ownerships
    .map((entry) => `<span class="ownership-pill">${escapeHTML(entry.name)} <strong>${entry.qty}</strong></span>`)
    .join("");
}

function equipmentHeading(item, inline = false) {
  if (!item) {
    return `<span class="equipment-name">(不明)</span>`;
  }

  return `
    <span class="equipment-heading${inline ? " inline" : ""}">
      ${item.manufacturer ? `<span class="manufacturer-chip">${escapeHTML(item.manufacturer)}</span>` : ""}
      <span class="equipment-name">${escapeHTML(item.name || "(不明)")}</span>
    </span>
  `;
}

function typeBadges(types) {
  const list = Array.isArray(types) ? types : [];
  if (list.length === 0) {
    return badge("未設定", "badge-amber");
  }
  return list.map((entry) => badge(entry, "badge-amber")).join("");
}

function imageIconSVG() {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2"></rect>
      <circle cx="9" cy="10" r="1.5"></circle>
      <path d="M21 16l-5-5-4 4-2-2-5 5"></path>
    </svg>
  `;
}

function manualIconSVG() {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 4h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"></path>
      <path d="M14 4v5h5"></path>
      <path d="M9 13h6"></path>
      <path d="M9 17h4"></path>
    </svg>
  `;
}

function setTab(tab) {
  state.tab = tab;
  render();
}

function addSelection(equipId) {
  const id = Number(equipId);
  const equipment = getEquipment(id);
  if (!equipment) {
    return;
  }

  const project = ensureActiveSelectionProject();
  const existing = project.items.find((item) => item.equipId === id);
  if ((existing?.qty ?? 0) >= equipment.stock) {
    return;
  }
  if (existing) {
    existing.qty += 1;
  } else {
    project.items.push({ id: `selection-${Date.now()}-${id}`, equipId: id, qty: 1 });
  }

  persistState();
  render();
}

function removeSelectionUnit(equipId) {
  const id = Number(equipId);
  const project = getActiveSelectionProject();
  const item = project?.items.find((selection) => selection.equipId === id);
  if (!item) {
    return;
  }

  if (!confirmEstimateLinkedReduction(project, id, item.qty <= 1)) {
    return;
  }

  if (item.qty <= 1) {
    project.items = project.items.filter((selection) => selection.equipId !== id);
  } else {
    item.qty -= 1;
  }

  persistState();
  render();
}

function removeSelectionAll(equipId) {
  const id = Number(equipId);
  const project = getActiveSelectionProject();
  if (!project) {
    return;
  }
  if (!confirmEstimateLinkedReduction(project, id, true)) {
    return;
  }
  project.items = project.items.filter((selection) => selection.equipId !== id);
  persistState();
  render();
}

function addPackSelection(packId) {
  const pack = getPack(packId);
  if (!pack) {
    return;
  }

  const project = ensureActiveSelectionProject();
  const existing = project.packItems.find((item) => item.packId === pack.id);
  if (existing) {
    existing.qty += 1;
  } else {
    project.packItems.push({
      id: `pack-selection-${Date.now()}-${pack.id}`,
      packId: pack.id,
      qty: 1,
      unitPrice: pack.price,
    });
  }

  persistState();
  render();
}

function addEstimateSelection(equipId) {
  const id = Number(equipId);
  const project = ensureActiveEstimateProject();
  if (!canAddEstimateSelection(project.id, id)) {
    return;
  }
  const existing = project.items.find((item) => item.equipId === id);
  if (existing) {
    existing.qty += 1;
  } else {
    project.items.push({ id: `estimate-selection-${Date.now()}-${id}`, equipId: id, qty: 1 });
  }
  persistState();
  render();
}

function removeEstimateSelectionUnit(equipId) {
  const id = Number(equipId);
  const project = getActiveEstimateProject();
  const item = project?.items.find((selection) => selection.equipId === id);
  if (!item) {
    return;
  }
  if (item.qty <= 1) {
    project.items = project.items.filter((selection) => selection.equipId !== id);
  } else {
    item.qty -= 1;
  }
  persistState();
  render();
}

function removeEstimateSelectionAll(equipId) {
  const id = Number(equipId);
  const project = getActiveEstimateProject();
  if (!project) {
    return;
  }
  project.items = project.items.filter((selection) => selection.equipId !== id);
  persistState();
  render();
}

function addEstimatePackSelection(packId) {
  const pack = getPack(packId);
  if (!pack) {
    return;
  }
  const project = ensureActiveEstimateProject();
  if (!canAddEstimatePackSelection(project.id, pack.id)) {
    return;
  }
  const existing = project.packItems.find((item) => item.packId === pack.id);
  if (existing) {
    existing.qty += 1;
  } else {
    project.packItems.push({ id: `estimate-pack-selection-${Date.now()}-${pack.id}`, packId: pack.id, qty: 1, unitPrice: pack.price });
  }
  persistState();
  render();
}

function removeEstimatePackSelectionUnit(packId) {
  const project = getActiveEstimateProject();
  if (!project) {
    return;
  }
  const item = project.packItems.find((entry) => entry.packId === String(packId));
  if (!item) {
    return;
  }
  if (item.qty <= 1) {
    project.packItems = project.packItems.filter((entry) => entry.packId !== String(packId));
  } else {
    item.qty -= 1;
  }
  persistState();
  render();
}

function removeEstimatePackSelectionAll(packId) {
  const project = getActiveEstimateProject();
  if (!project) {
    return;
  }
  project.packItems = project.packItems.filter((entry) => entry.packId !== String(packId));
  persistState();
  render();
}

function upsertExtraFeeTemplate(templateId = null) {
  openExtraFeeModal(templateId);
}

function deleteExtraFeeTemplate(templateId, options = {}) {
  const current = getExtraFeeTemplate(templateId);
  if (!current) {
    return false;
  }
  if (!window.confirm(`「${current.name}」を削除しますか？`)) {
    return false;
  }
  state.extraFeeTemplates = state.extraFeeTemplates.filter((item) => item.id !== templateId);
  state.estimateProjects = state.estimateProjects.map((project) => ({
    ...project,
    extraItems: project.extraItems.map((item) => (
      item.extraFeeId === String(templateId)
        ? { ...item, extraFeeId: "" }
        : item
    )),
  }));
  if (options.closeModal) {
    state.showExtraFeeModal = false;
    state.editingExtraFeeTemplateId = null;
    state.extraFeeForm = createExtraFeeForm();
  }
  persistState();
  render();
  return true;
}

function addEstimateExtraSelection(templateId) {
  const project = ensureActiveEstimateProject();
  const template = getExtraFeeTemplate(templateId);
  if (!template) {
    return;
  }

  const existing = project.extraItems.find((item) => item.extraFeeId === template.id);
  if (existing) {
    existing.qty += 1;
  } else {
    project.extraItems.push(createEstimateExtraItem({
      extraFeeId: template.id,
      name: template.name,
      category: template.category,
      unitPrice: template.unitPrice,
      notes: template.notes,
      qty: 1,
    }));
  }
  persistState();
  render();
}

function removeEstimateExtraSelectionUnit(templateId) {
  const project = getActiveEstimateProject();
  if (!project) {
    return;
  }
  const current = project.extraItems.find((item) => item.extraFeeId === String(templateId));
  if (!current) {
    return;
  }
  if (current.qty <= 1) {
    project.extraItems = project.extraItems.filter((item) => item.extraFeeId !== String(templateId));
  } else {
    current.qty -= 1;
  }
  persistState();
  render();
}

function removeEstimateExtraSelectionAll(templateId) {
  const project = getActiveEstimateProject();
  if (!project) {
    return;
  }
  project.extraItems = project.extraItems.filter((item) => item.extraFeeId !== String(templateId));
  persistState();
  render();
}

function deleteEstimateExtraItem(extraId) {
  const project = getActiveEstimateProject();
  if (!project) {
    return;
  }
  project.extraItems = project.extraItems.filter((item) => item.id !== extraId);
  persistState();
  render();
}

function addExternalEquipment(context) {
  const project = context === "estimate" ? getActiveEstimateProject() : getActiveSelectionProject();
  const editor = app.querySelector(`[data-external-editor="${context}"]`);
  if (!project || !editor) {
    return;
  }

  const name = String(editor.querySelector("[data-external-new-name]")?.value || "").trim();
  if (!name) {
    window.alert("在庫外機材の名称を入力してください。");
    return;
  }

  project.externalItems = project.externalItems || [];
  project.externalItems.push(createExternalEquipmentItem({
    name,
    supplier: editor.querySelector("[data-external-new-supplier]")?.value,
    qty: editor.querySelector("[data-external-new-qty]")?.value,
    unitPrice: editor.querySelector("[data-external-new-price]")?.value,
    notes: editor.querySelector("[data-external-new-notes]")?.value,
  }));
  persistState();
  render();
}

function updateExternalEquipmentField(context, itemId, field, value) {
  const project = context === "estimate" ? getActiveEstimateProject() : getActiveSelectionProject();
  const item = project?.externalItems?.find((entry) => entry.id === String(itemId));
  if (!item || !["name", "supplier", "qty", "unitPrice", "notes"].includes(field)) {
    return;
  }
  const nextValue = field === "qty"
    ? Math.max(1, toPositiveInt(value, 1))
    : field === "unitPrice"
      ? toPositiveInt(value, 0)
      : String(value || "").trim();
  if (context === "selection" && field === "qty" && item.sourceEstimateQty > 0 && nextValue < item.sourceEstimateQty) {
    if (!window.confirm(`見積もりでは ${item.sourceEstimateQty} 点です。数量を ${nextValue} 点へ減らしますか？`)) {
      render();
      return;
    }
  }
  item[field] = nextValue;
  persistState();
  render();
}

function removeExternalEquipment(context, itemId) {
  const project = context === "estimate" ? getActiveEstimateProject() : getActiveSelectionProject();
  if (!project) {
    return;
  }
  const item = (project.externalItems || []).find((entry) => entry.id === String(itemId));
  if (context === "selection" && item?.sourceEstimateQty > 0 && !window.confirm(`見積もりから引き継いだ「${item.name}」を選定から外しますか？`)) {
    return;
  }
  project.externalItems = (project.externalItems || []).filter((entry) => entry.id !== String(itemId));
  persistState();
  render();
}

function updateEstimateUnitPrice(kind, itemId, value) {
  const project = getActiveEstimateProject();
  if (!project) {
    return;
  }
  const item = kind === "pack"
    ? project.packItems.find((entry) => entry.packId === String(itemId))
    : project.extraItems.find((entry) => entry.id === String(itemId));
  if (!item) {
    return;
  }
  item.unitPrice = toPositiveInt(value, 0);
  persistState();
  render();
}

function resetEstimateUnitPrice(kind, itemId) {
  const project = getActiveEstimateProject();
  if (!project) {
    return;
  }
  if (kind === "pack") {
    const item = project.packItems.find((entry) => entry.packId === String(itemId));
    if (item) item.unitPrice = getPack(item.packId)?.price || 0;
  } else {
    const item = project.extraItems.find((entry) => entry.id === String(itemId));
    const template = item ? getExtraFeeTemplate(item.extraFeeId) : null;
    if (item) item.unitPrice = template?.unitPrice || 0;
  }
  persistState();
  render();
}

function applyEstimateUnitPriceFromDOM(kind, itemId) {
  const input = Array.from(app.querySelectorAll("[data-estimate-price-kind]"))
    .find((entry) => entry.dataset.estimatePriceKind === kind && entry.dataset.estimatePriceId === String(itemId));
  if (input) {
    updateEstimateUnitPrice(kind, itemId, input.value);
  }
}

function removePackSelectionUnit(packId) {
  const project = getActiveSelectionProject();
  if (!project) {
    return;
  }

  const item = project.packItems.find((entry) => entry.packId === String(packId));
  if (!item) {
    return;
  }

  if (item.qty <= 1) {
    project.packItems = project.packItems.filter((entry) => entry.packId !== String(packId));
  } else {
    item.qty -= 1;
  }

  persistState();
  render();
}

function removePackSelectionAll(packId) {
  const project = getActiveSelectionProject();
  if (!project) {
    return;
  }
  project.packItems = project.packItems.filter((entry) => entry.packId !== String(packId));
  persistState();
  render();
}

function deleteEquipment(equipId, options = {}) {
  const item = getEquipment(equipId);
  if (!item) {
    return false;
  }

  if (!window.confirm(`「${item.name}」を削除しますか？`)) {
    return false;
  }

  const targetId = Number(equipId);
  state.equipment = state.equipment.filter((entry) => entry.id !== targetId);
  state.dependencyRules = state.dependencyRules.filter((rule) => rule.sourceEquipId !== targetId && rule.targetEquipId !== targetId);
  state.packs = state.packs.map((pack) => ({
    ...pack,
    items: pack.items.filter((entry) => entry.equipId !== targetId),
  }));
  state.estimateProjects = state.estimateProjects.map((project) => ({
    ...project,
    items: project.items.filter((selection) => selection.equipId !== targetId),
  }));
  state.selectionProjects = state.selectionProjects.map((project) => ({
    ...project,
    items: project.items.filter((selection) => selection.equipId !== targetId),
  }));
  state.history = state.history.filter((entry) => entry.equipId !== targetId);
  if (options.closeModal) {
    state.showAddModal = false;
    state.editingEquipmentId = null;
    state.addForm = createAddForm();
  }
  persistState();
  render();
  return true;
}

function openPackModal(packId = null) {
  state.packFilterKeyword = "";
  state.packFilterManufacturer = "";
  state.packFilterGenre = "";
  state.packFilterType = "";
  state.packFilterOwnership = "";
  if (!packId) {
    state.editingPackId = null;
    state.packForm = createPackForm();
    state.showPackModal = true;
    render();
    return;
  }

  const pack = getPack(packId);
  if (!pack) {
    return;
  }

  state.editingPackId = pack.id;
  state.packForm = createPackForm(pack);
  state.showPackModal = true;
  render();
}

function openExtraFeeModal(templateId = null) {
  if (!templateId) {
    state.editingExtraFeeTemplateId = null;
    state.extraFeeForm = createExtraFeeForm();
    state.showExtraFeeModal = true;
    render();
    return;
  }

  const template = getExtraFeeTemplate(templateId);
  if (!template) {
    return;
  }

  state.editingExtraFeeTemplateId = template.id;
  state.extraFeeForm = createExtraFeeForm(template);
  state.showExtraFeeModal = true;
  render();
}

function syncPackFormFromDOM() {
  const root = document.querySelector("[data-pack-form]");
  if (!root) {
    return;
  }

  state.packForm = {
    name: root.querySelector("#pack-name")?.value.trim() ?? "",
    price: toPositiveInt(root.querySelector("#pack-price")?.value, 0),
    notes: root.querySelector("#pack-notes")?.value.trim() ?? "",
    items: Array.from(root.querySelectorAll("[data-pack-item-row]"))
      .map((row) => createPackItemRow({
        id: row.dataset.rowId,
        equipId: toPositiveInt(row.dataset.equipId || row.querySelector("[data-pack-item-equip]")?.value, 0),
        qty: Math.max(1, toPositiveInt(row.querySelector("[data-pack-item-qty]")?.value, 1)),
      }))
      .filter((entry) => entry.equipId > 0),
  };
}

function syncExtraFeeFormFromDOM() {
  const root = document.querySelector("[data-extra-fee-form]");
  if (!root) {
    return;
  }

  state.extraFeeForm = createExtraFeeForm({
    name: root.querySelector("#extra-fee-name")?.value.trim() ?? "",
    category: root.querySelector("#extra-fee-category")?.value.trim() ?? "その他",
    unitPrice: toPositiveInt(root.querySelector("#extra-fee-unit-price")?.value, 0),
    notes: root.querySelector("#extra-fee-notes")?.value.trim() ?? "",
  });
}

function addPackItemRow() {
  syncPackFormFromDOM();
  state.packForm.items.push(createPackItemRow());
  render();
}

function addPackEquipment(equipId) {
  syncPackFormFromDOM();
  const id = Number(equipId);
  if (!getEquipment(id)) {
    return;
  }
  const existing = state.packForm.items.find((entry) => entry.equipId === id);
  if (existing) {
    existing.qty += 1;
  } else {
    state.packForm.items.push(createPackItemRow({ equipId: id, qty: 1 }));
  }
  state.packForm.items = state.packForm.items.filter((entry) => entry.equipId > 0);
  render();
}

function removePackItemRow(rowId) {
  syncPackFormFromDOM();
  state.packForm.items = state.packForm.items.filter((entry) => entry.id !== rowId);
  if (state.packForm.items.length === 0) {
    state.packForm.items.push(createPackItemRow());
  }
  render();
}

function validatePackForm(form) {
  if (!String(form.name || "").trim()) {
    return "セット名を入力してください。";
  }
  if (!Array.isArray(form.items) || form.items.length === 0) {
    return "セットに含める機材を1件以上入力してください。";
  }
  return null;
}

function validateExtraFeeForm(form) {
  if (!String(form.name || "").trim()) {
    return "項目名を入力してください。";
  }
  return null;
}

function savePackFromForm() {
  syncPackFormFromDOM();
  const errorMessage = validatePackForm(state.packForm);
  if (errorMessage) {
    window.alert(errorMessage);
    return;
  }

  const nextPack = {
    id: state.editingPackId || `pack-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name: state.packForm.name.trim(),
    price: toPositiveInt(state.packForm.price, 0),
    notes: state.packForm.notes.trim(),
    items: state.packForm.items.map((entry) => ({
      id: entry.id,
      equipId: toPositiveInt(entry.equipId, 0),
      qty: Math.max(1, toPositiveInt(entry.qty, 1)),
    })).filter((entry) => entry.equipId > 0),
  };

  if (state.editingPackId) {
    state.packs = state.packs.map((entry) => entry.id === state.editingPackId ? nextPack : entry);
  } else {
    state.packs.push(nextPack);
  }

  state.showPackModal = false;
  state.editingPackId = null;
  state.packForm = createPackForm();
  persistState();
  render();
}

function saveExtraFeeFromForm() {
  syncExtraFeeFormFromDOM();
  const errorMessage = validateExtraFeeForm(state.extraFeeForm);
  if (errorMessage) {
    window.alert(errorMessage);
    return;
  }

  const nextItem = createExtraFeeTemplate({
    id: state.editingExtraFeeTemplateId,
    name: state.extraFeeForm.name,
    category: state.extraFeeForm.category,
    unitPrice: state.extraFeeForm.unitPrice,
    notes: state.extraFeeForm.notes,
  });

  if (state.editingExtraFeeTemplateId) {
    state.extraFeeTemplates = state.extraFeeTemplates.map((item) => item.id === state.editingExtraFeeTemplateId ? nextItem : item);
  } else {
    state.extraFeeTemplates.push(nextItem);
  }

  state.extraFeeTemplates.sort((a, b) => compareText(a.category, b.category) || compareText(a.name, b.name));
  state.showExtraFeeModal = false;
  state.editingExtraFeeTemplateId = null;
  state.extraFeeForm = createExtraFeeForm();
  persistState();
  render();
}

function deletePack(packId, options = {}) {
  const pack = getPack(packId);
  if (!pack) {
    return false;
  }
  if (!window.confirm(`「${pack.name}」を削除しますか？`)) {
    return false;
  }

  state.packs = state.packs.filter((entry) => entry.id !== String(packId));
  state.estimateProjects = state.estimateProjects.map((project) => ({
    ...project,
    packItems: project.packItems.filter((entry) => entry.packId !== String(packId)),
  }));
  state.selectionProjects = state.selectionProjects.map((project) => ({
    ...project,
    packItems: project.packItems.filter((entry) => entry.packId !== String(packId)),
  }));
  if (options.closeModal) {
    state.showPackModal = false;
    state.editingPackId = null;
    state.packForm = createPackForm();
  }
  persistState();
  render();
  return true;
}

function openEditModal(equipId) {
  const item = getEquipment(equipId);
  if (!item) {
    return;
  }

  state.editingEquipmentId = item.id;
  state.addForm = createAddForm({
    manufacturer: item.manufacturer,
    name: item.name,
    genres: item.genres,
    types: item.types,
    stock: item.stock,
    price: item.price,
    isNetPrice: item.isNetPrice,
    priceLower: item.priceLower,
    notes: item.notes,
    imageUrl: item.imageUrl,
    imageFileData: item.imageFileData,
    imageFileName: item.imageFileName,
    manualUrl: item.manualUrl,
    manualFileData: item.manualFileData,
    manualFileName: item.manualFileName,
    ownerships: item.ownerships,
    dependencyRules: getEquipmentDependencyRules(item.id),
  });
  state.showAddModal = true;
  render();
}

function openMediaViewer(kind, equipId) {
  const item = getEquipment(equipId);
  if (!item) {
    return;
  }

  if (kind === "image" && !hasImageAsset(item)) {
    return;
  }

  if (kind === "manual" && !hasManualAsset(item)) {
    return;
  }

  state.mediaViewer = { kind, equipId: item.id };
  render();
}

function closeMediaViewer() {
  state.mediaViewer = null;
  render();
}

function openReturnModal(historyIds) {
  const ids = Array.isArray(historyIds)
    ? historyIds
    : String(historyIds || "")
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean);
  const activeIds = ids.filter((id) => state.history.some((entry) => entry.id === id && !entry.returned));

  if (activeIds.length === 0) {
    return;
  }

  state.returnModal = { historyIds: activeIds };
  render();
}

function closeReturnModal() {
  if (!state.returnModal) {
    return;
  }

  state.returnModal = null;
  render();
}

function clearAttachment(kind) {
  syncAddFormFromDOM();
  if (kind === "image") {
    state.addForm.imageUrl = "";
    state.addForm.imageFileData = "";
    state.addForm.imageFileName = "";
  }
  if (kind === "manual") {
    state.addForm.manualUrl = "";
    state.addForm.manualFileData = "";
    state.addForm.manualFileName = "";
  }
  render();
}

function returnEquipment(historyId) {
  const item = state.history.find((entry) => entry.id === historyId);
  if (!item) {
    return;
  }

  item.returned = true;
  item.returnDate = today();
  persistState();
  render();
}

function returnHistoryGroup(historyIds) {
  const ids = String(historyIds || "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (ids.length === 0) {
    return;
  }

  const idSet = new Set(ids);
  let changed = false;
  state.history.forEach((entry) => {
    if (idSet.has(entry.id) && !entry.returned) {
      entry.returned = true;
      entry.returnDate = today();
      changed = true;
    }
  });

  if (!changed) {
    return;
  }

  persistState();
  render();
}

function confirmReturnModal() {
  const ids = state.returnModal?.historyIds ?? [];
  if (ids.length === 0) {
    closeReturnModal();
    return;
  }

  if (ids.length === 1) {
    returnEquipment(ids[0]);
    return;
  }

  returnHistoryGroup(ids.join(","));
}

function deleteHistoryGroup(historyIds) {
  const ids = String(historyIds || "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (ids.length === 0) {
    return;
  }

  if (!window.confirm("このまとまりの履歴をまとめて削除しますか？")) {
    return;
  }

  const idSet = new Set(ids);
  state.history = state.history.filter((entry) => !idSet.has(entry.id));
  persistState();
  render();
}

function clearFilters() {
  state.filterManufacturer = "";
  state.filterGenre = "";
  state.filterType = "";
  state.filterOwnership = "";
  render();
}

function syncAddFormFromDOM() {
  const root = document.querySelector("[data-add-form]");
  if (!root) {
    return;
  }

  const isNetPrice = root.querySelector("#add-net-price")?.checked ?? false;
  const ownerships = Array.from(root.querySelectorAll("[data-add-ownership-row]"))
    .map((row) => ({
      id: row.dataset.rowId,
      name: row.querySelector("[data-add-owner-name]")?.value ?? "",
      qty: row.querySelector("[data-add-owner-qty]")?.value ?? 0,
    }));

  state.addForm = {
    manufacturer: root.querySelector("#add-manufacturer")?.value ?? "",
    name: root.querySelector("#add-name")?.value ?? "",
    genres: Array.from(root.querySelectorAll("[data-genre-chip]")).map((chip) => chip.dataset.value).filter(Boolean),
    genreDraft: root.querySelector("#add-genre")?.value.trim() ?? "",
    types: Array.from(root.querySelectorAll("[data-type-chip]")).map((chip) => chip.dataset.value).filter(Boolean),
    typeDraft: root.querySelector("#add-type")?.value.trim() ?? "",
    stock: root.querySelector("#add-stock")?.value ?? 0,
    price: toPositiveInt(root.querySelector("#add-price")?.value, 0),
    isNetPrice,
    priceLower: toPositiveInt(root.querySelector("#add-price-lower")?.value, state.addForm.priceLower ?? 0),
    notes: root.querySelector("#add-notes")?.value ?? "",
    imageUrl: root.querySelector("#add-image-url")?.value.trim() ?? state.addForm.imageUrl ?? "",
    imageFileData: state.addForm.imageFileData ?? "",
    imageFileName: state.addForm.imageFileName ?? "",
    manualUrl: root.querySelector("#add-manual-url")?.value.trim() ?? state.addForm.manualUrl ?? "",
    manualFileData: state.addForm.manualFileData ?? "",
    manualFileName: state.addForm.manualFileName ?? "",
    ownerships,
    dependencyRules: Array.from(root.querySelectorAll("[data-add-dependency-row]"))
      .map((row) => createDependencyRuleDraft({
        id: row.dataset.ruleId,
        targetEquipId: toPositiveInt(row.querySelector("[data-add-dependency-target]")?.value, 0),
        sourcePerTarget: Math.max(1, toPositiveInt(row.querySelector("[data-add-dependency-ratio]")?.value, 1)),
        description: row.querySelector("[data-add-dependency-desc]")?.value ?? "",
        required: row.querySelector("[data-add-dependency-required]")?.checked,
      }))
      .filter((rule) => rule.targetEquipId > 0),
  };
}

function updateAddFormStatus(root) {
  const status = root.querySelector("[data-add-form-status]");
  if (!status) {
    return;
  }

  const stock = toPositiveInt(root.querySelector("#add-stock")?.value, 0);
  const total = Array.from(root.querySelectorAll("[data-add-owner-qty]"))
    .reduce((sum, input) => sum + toPositiveInt(input.value, 0), 0);

  status.textContent = `総数 ${stock} / 所有数合計 ${total}`;
  status.classList.toggle("form-status-ok", total === stock);
  status.classList.toggle("form-status-warn", total !== stock);
}

function clampAddOwnershipInputs(changedRowId) {
  const root = document.querySelector("[data-add-form]");
  if (!root) {
    return;
  }

  const stock = toPositiveInt(root.querySelector("#add-stock")?.value, 0);
  const rows = Array.from(root.querySelectorAll("[data-add-ownership-row]"));

  rows.forEach((row) => {
    const qtyInput = row.querySelector("[data-add-owner-qty]");
    if (qtyInput) {
      qtyInput.max = String(stock);
      qtyInput.value = String(Math.max(0, toPositiveInt(qtyInput.value, 0)));
    }
  });

  if (changedRowId) {
    const currentRow = rows.find((row) => row.dataset.rowId === changedRowId);
    const currentInput = currentRow?.querySelector("[data-add-owner-qty]");
    if (currentInput) {
      const othersTotal = rows
        .filter((row) => row.dataset.rowId !== changedRowId)
        .reduce((sum, row) => sum + toPositiveInt(row.querySelector("[data-add-owner-qty]")?.value, 0), 0);
      const maxForCurrent = Math.max(stock - othersTotal, 0);
      currentInput.value = String(Math.min(toPositiveInt(currentInput.value, 0), maxForCurrent));
    }
  }

  let total = rows.reduce((sum, row) => sum + toPositiveInt(row.querySelector("[data-add-owner-qty]")?.value, 0), 0);
  if (total > stock) {
    let overflow = total - stock;
    for (let index = rows.length - 1; index >= 0 && overflow > 0; index -= 1) {
      const qtyInput = rows[index].querySelector("[data-add-owner-qty]");
      const current = toPositiveInt(qtyInput?.value, 0);
      const reduced = Math.min(current, overflow);
      qtyInput.value = String(current - reduced);
      overflow -= reduced;
    }
  }

  updateAddFormStatus(root);
}

function clampCheckoutAllocationInputs(changedEquipId, changedOwnerName) {
  const root = document.querySelector("[data-checkout-form]");
  if (!root) {
    return;
  }

  const project = getSelectionProject(state.checkoutProjectId) ?? getActiveSelectionProject();
  const equipId = Number(changedEquipId);
  const selection = project?.items.find((item) => item.equipId === equipId);
  if (!selection) {
    return;
  }

  const rows = Array.from(root.querySelectorAll(`[data-checkout-row][data-equip-id="${equipId}"]`));
  const currentRow = rows.find((row) => row.dataset.ownerName === changedOwnerName);
  const currentInput = currentRow?.querySelector("[data-checkout-qty]");
  if (!currentInput) {
    return;
  }

  rows.forEach((row) => {
    const input = row.querySelector("[data-checkout-qty]");
    const max = toPositiveInt(input?.dataset.maxAvailable ?? input?.max, 0);
    input.value = String(Math.min(toPositiveInt(input.value, 0), max));
  });

  const othersTotal = rows
    .filter((row) => row.dataset.ownerName !== changedOwnerName)
    .reduce((sum, row) => sum + toPositiveInt(row.querySelector("[data-checkout-qty]")?.value, 0), 0);
  const availableForCurrent = toPositiveInt(currentInput.dataset.maxAvailable ?? currentInput.max, 0);
  const maxForCurrent = Math.max(Math.min(availableForCurrent, selection.qty - othersTotal), 0);
  currentInput.value = String(Math.min(toPositiveInt(currentInput.value, 0), maxForCurrent));

  let total = rows.reduce((sum, row) => sum + toPositiveInt(row.querySelector("[data-checkout-qty]")?.value, 0), 0);
  if (total > selection.qty) {
    let overflow = total - selection.qty;
    for (let index = rows.length - 1; index >= 0 && overflow > 0; index -= 1) {
      const input = rows[index].querySelector("[data-checkout-qty]");
      const current = toPositiveInt(input?.value, 0);
      const reduced = Math.min(current, overflow);
      input.value = String(current - reduced);
      overflow -= reduced;
    }
  }
}

function validateAddForm(form) {
  const stock = toPositiveInt(form.stock, -1);
  const ownerships = mergeOwnerships(form.ownerships);
  const ownershipTotal = ownerships.reduce((sum, entry) => sum + entry.qty, 0);

  if (stock < 0) {
    return "総数は 0 以上で入力してください。";
  }

  if (stock === 0 && ownerships.length === 0) {
    return null;
  }

  if (ownerships.length === 0) {
    return "所有を1件以上入力してください。";
  }

  if (ownerships.some((entry) => !String(entry.name).trim())) {
    return "所有名を空欄にできません。";
  }

  if (ownershipTotal !== stock) {
    return `総数 ${stock} と所有数合計 ${ownershipTotal} を一致させてください。`;
  }

  return null;
}

function addOwnershipRow() {
  syncAddFormFromDOM();
  state.addForm.ownerships.push(createOwnershipRow("", 0));
  render();
}

function addAddFormDependencyRule() {
  syncAddFormFromDOM();
  state.addForm.dependencyRules = [...(state.addForm.dependencyRules || []), createDependencyRuleDraft()];
  render();
}

function removeOwnershipRow(rowId) {
  syncAddFormFromDOM();
  state.addForm.ownerships = state.addForm.ownerships.filter((entry) => entry.id !== rowId);
  if (state.addForm.ownerships.length === 0 && toPositiveInt(state.addForm.stock, 0) > 0) {
    state.addForm.ownerships.push(createOwnershipRow("", 0));
  }
  render();
}

function removeAddFormDependencyRule(ruleId) {
  syncAddFormFromDOM();
  state.addForm.dependencyRules = (state.addForm.dependencyRules || []).filter((entry) => entry.id !== ruleId);
  render();
}

function addTypeChip() {
  syncAddFormFromDOM();
  const value = String(state.addForm.typeDraft || "").trim();
  if (!value) {
    return;
  }
  if (!(state.addForm.types || []).includes(value)) {
    state.addForm.types = [...(state.addForm.types || []), value];
  }
  state.addForm.typeDraft = "";
  render();
}

function removeTypeChip(value) {
  syncAddFormFromDOM();
  state.addForm.types = (state.addForm.types || []).filter((entry) => entry !== value);
  render();
}

function addGenreChip() {
  syncAddFormFromDOM();
  const value = String(state.addForm.genreDraft || "").trim();
  if (!value) {
    return;
  }
  if (!(state.addForm.genres || []).includes(value)) {
    state.addForm.genres = [...(state.addForm.genres || []), value];
  }
  state.addForm.genreDraft = "";
  render();
}

function removeGenreChip(value) {
  syncAddFormFromDOM();
  state.addForm.genres = (state.addForm.genres || []).filter((entry) => entry !== value);
  render();
}

function saveEquipmentFromForm() {
  syncAddFormFromDOM();
  const errorMessage = validateAddForm(state.addForm);

  if (errorMessage) {
    window.alert(errorMessage);
    return;
  }

  const ownerships = mergeOwnerships(state.addForm.ownerships);
  const stock = ownerships.reduce((sum, entry) => sum + entry.qty, 0);

  const nextItem = {
    id: state.editingEquipmentId ?? state.nextId,
    createdAt: state.editingEquipmentId
      ? getEquipment(state.editingEquipmentId)?.createdAt || ""
      : new Date().toISOString(),
    manufacturer: state.addForm.manufacturer.trim(),
    name: state.addForm.name.trim(),
    genres: [...new Set((state.addForm.genres || []).map((entry) => String(entry).trim()).filter(Boolean))],
    genre: [...new Set((state.addForm.genres || []).map((entry) => String(entry).trim()).filter(Boolean))][0] || "",
    types: [...new Set((state.addForm.types || []).map((entry) => String(entry).trim()).filter(Boolean))],
    stock,
    price: toPositiveInt(state.addForm.price, 0),
    isNetPrice: Boolean(state.addForm.isNetPrice),
    priceLower: Boolean(state.addForm.isNetPrice) ? toPositiveInt(state.addForm.priceLower, 0) : 0,
    notes: state.addForm.notes.trim(),
    imageUrl: state.addForm.imageUrl.trim(),
    imageFileData: state.addForm.imageFileData,
    imageFileName: state.addForm.imageFileName,
    manualUrl: state.addForm.manualUrl.trim(),
    manualFileData: state.addForm.manualFileData,
    manualFileName: state.addForm.manualFileName,
    ownerships,
  };

  const dependencyRules = (state.addForm.dependencyRules || [])
    .map((rule) => ({
      id: rule.id,
      sourceEquipId: nextItem.id,
      targetEquipId: toPositiveInt(rule.targetEquipId, 0),
      sourcePerTarget: Math.max(1, toPositiveInt(rule.sourcePerTarget, 1)),
      description: String(rule.description || "").trim(),
      required: Boolean(rule.required),
    }))
    .filter((rule) => rule.targetEquipId > 0 && rule.targetEquipId !== nextItem.id);

  if (state.editingEquipmentId) {
    state.equipment = state.equipment.map((item) => item.id === state.editingEquipmentId ? nextItem : item);
  } else {
    state.equipment.push(nextItem);
    state.nextId += 1;
  }

  state.dependencyRules = [
    ...state.dependencyRules.filter((rule) => rule.sourceEquipId !== nextItem.id),
    ...dependencyRules,
  ];

  state.addForm = createAddForm();
  state.editingEquipmentId = null;
  state.showAddModal = false;
  persistState();
  render();
}

function buildDefaultCheckoutForm(project) {
  const allocations = {};

  (project?.items ?? []).forEach((selection) => {
    let remaining = selection.qty;
    allocations[selection.equipId] = {};
    getOwnershipAvailability(selection.equipId).forEach((entry) => {
      const reserved = Math.min(entry.available, remaining);
      allocations[selection.equipId][entry.ownerName] = reserved;
      remaining -= reserved;
    });
  });

  return {
    person: "",
    destination: project?.name ?? "",
    startDate: today(),
    endDate: today(),
    allocations,
  };
}

function readCheckoutFormFromDOM() {
  const root = document.querySelector("[data-checkout-form]");
  const form = {
    person: root?.querySelector("#checkout-person")?.value.trim() ?? "",
    destination: root?.querySelector("#checkout-destination")?.value.trim() ?? "",
    startDate: root?.querySelector("#checkout-start-date")?.value || today(),
    endDate: root?.querySelector("#checkout-end-date")?.value || today(),
    allocations: {},
  };

  Array.from(root?.querySelectorAll("[data-checkout-row]") ?? []).forEach((row) => {
    const equipId = Number(row.dataset.equipId);
    const ownerName = row.dataset.ownerName;
    const qty = toPositiveInt(row.querySelector("[data-checkout-qty]")?.value, 0);
    if (!form.allocations[equipId]) {
      form.allocations[equipId] = {};
    }
    form.allocations[equipId][ownerName] = qty;
  });

  return form;
}

function validateCheckoutForm(form, project) {
  if (form.startDate && form.endDate && form.startDate > form.endDate) {
    return "終了日は開始日以降にしてください。";
  }

  for (const selection of project?.items ?? []) {
    const ownerAvailability = getOwnershipAvailability(selection.equipId);
    const allocationMap = form.allocations[selection.equipId] ?? {};
    const allocatedQty = ownerAvailability.reduce((sum, entry) => sum + toPositiveInt(allocationMap[entry.ownerName], 0), 0);

    if (allocatedQty !== selection.qty) {
      return `${getEquipment(selection.equipId)?.name || "機材"} の所有振り分け合計を ${selection.qty} にしてください。`;
    }

    for (const entry of ownerAvailability) {
      const qty = toPositiveInt(allocationMap[entry.ownerName], 0);
      if (qty > entry.available) {
        return `${getEquipment(selection.equipId)?.name || "機材"} の「${entry.ownerName}」は最大 ${entry.available} までです。`;
      }
    }
  }

  return null;
}

function checkoutFromForm() {
  const project = getSelectionProject(state.checkoutProjectId);
  if (!project) {
    window.alert("対象の現場が見つかりません。");
    return;
  }

  const form = readCheckoutFormFromDOM();
  const errorMessage = validateCheckoutForm(form, project);

  if (errorMessage) {
    window.alert(errorMessage);
    return;
  }

  const stamp = Date.now();
  const entries = project.items.flatMap((selection, index) => {
    const allocationMap = form.allocations[selection.equipId] ?? {};
    const allocations = Object.entries(allocationMap)
      .map(([ownerName, qty]) => ({ ownerName, qty: toPositiveInt(qty, 0) }))
      .filter((entry) => entry.qty > 0);

    return allocations.map((allocation, allocationIndex) => ({
      id: `history-${stamp}-${index}-${selection.equipId}-${allocationIndex}`,
      equipId: selection.equipId,
      qty: allocation.qty,
      projectName: project.name,
      person: form.person,
      destination: form.destination,
      startDate: form.startDate,
      endDate: form.endDate,
      date: form.startDate,
      returned: false,
      returnDate: null,
      allocations: [allocation],
    }));
  });

  state.history = [...entries, ...state.history];
  if ((project.externalItems || []).length > 0) {
    project.items = [];
    project.packItems = [];
    project.sourceEstimateQuantities = {};
  } else {
    state.selectionProjects = state.selectionProjects.filter((entry) => entry.id !== project.id);
    if (state.activeSelectionProjectId === project.id) {
      state.activeSelectionProjectId = state.selectionProjects[0]?.id ?? null;
    }
  }
  state.showCheckoutModal = false;
  state.checkoutForm = null;
  state.checkoutProjectId = null;
  state.tab = "history";
  persistState();
  render();
}

function renderEquipmentFilterPanel(manufacturerOptions, genreOptions, typeOptions, ownershipNames) {
  return `
    <div class="filter-panel">
      <select id="filter-genre" class="select">
        <option value="">全ジャンル</option>
        ${genreOptions.map((option) => `<option value="${escapeHTML(option)}"${state.filterGenre === option ? " selected" : ""}>${escapeHTML(option)}</option>`).join("")}
      </select>
      <select id="filter-type" class="select">
        <option value="">全種類</option>
        ${typeOptions.map((option) => `<option value="${escapeHTML(option)}"${state.filterType === option ? " selected" : ""}>${escapeHTML(option)}</option>`).join("")}
      </select>
      <select id="filter-manufacturer" class="select">
        <option value="">全メーカー</option>
        ${manufacturerOptions.map((option) => `<option value="${escapeHTML(option)}"${state.filterManufacturer === option ? " selected" : ""}>${escapeHTML(option)}</option>`).join("")}
      </select>
      <select id="filter-ownership" class="select">
        <option value="">全所有</option>
        ${ownershipNames.map((option) => `<option value="${escapeHTML(option)}"${state.filterOwnership === option ? " selected" : ""}>${escapeHTML(option)}</option>`).join("")}
      </select>
      <button class="danger-button" data-action="clear-filters">条件をクリア</button>
    </div>
  `;
}

function renderList() {
  const filtered = getFilteredEquipment(state.equipmentSort, state.equipmentSortDirection);
  const manufacturerOptions = getLinkedFilterOptions("manufacturer");
  const ownershipNames = getLinkedFilterOptions("ownership");
  const genreOptions = getLinkedFilterOptions("genre");
  const typeOptions = getLinkedFilterOptions("type");
  const stats = getStats();
  const activeStockIssues = getSelectionStockIssues(getActiveSelectionProject());

  return `
    <section class="panel inventory-page">
      <div class="section-head page-section-head">
        <div>
          <h2>機材一覧</h2>
        </div>
        <div class="section-head-actions">
          <button class="ghost-button" data-action="export-equipment-list-pdf" ${state.equipment.length === 0 ? "disabled" : ""}>機材一覧PDF</button>
          <button class="primary-button" data-action="open-add-modal">機材を追加</button>
        </div>
      </div>
      <div class="stats-grid">
        <article class="stat-card stat-card-registered">
          <span class="stat-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 7.5h16v12H4zM7 4.5h10v3H7zM8 12h8M8 16h5"/></svg></span>
          <div><p class="stat-label">登録機材</p><p class="stat-value">${stats.totalItems}</p></div>
        </article>
        <article class="stat-card stat-card-available">
          <span class="stat-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4 4 10-10"/></svg></span>
          <div><p class="stat-label">今すぐ使える在庫</p><p class="stat-value">${stats.availableNow}</p></div>
        </article>
        <article class="stat-card stat-card-checkedout">
          <span class="stat-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14M14 7l5 5-5 5"/></svg></span>
          <div><p class="stat-label">持ち出し中</p><p class="stat-value">${stats.activeCheckoutCount}</p></div>
        </article>
      </div>

      <div class="toolbar">
        <div class="search-wrap">
          <label class="sr-only" for="search-text">検索</label>
          <input id="search-text" class="text-input" type="text" value="${escapeHTML(state.searchText)}" placeholder="メーカー・機材名・メモ・所有で検索" />
        </div>
      </div>

      <input id="import-data-file" type="file" accept="application/json,.json" hidden />

      ${renderEquipmentFilterPanel(manufacturerOptions, genreOptions, typeOptions, ownershipNames)}

      <div class="muted-row">
        <span>${filtered.length} 件の機材</span>
        <label class="equipment-sort-control" for="equipment-sort">
          <span>並べ替え</span>
          <select id="equipment-sort" class="select select-compact">
            <option value="default"${state.equipmentSort === "default" ? " selected" : ""}>標準</option>
            <option value="name"${state.equipmentSort === "name" ? " selected" : ""}>名前</option>
            <option value="registered"${state.equipmentSort === "registered" ? " selected" : ""}>登録日</option>
            <option value="stock"${state.equipmentSort === "stock" ? " selected" : ""}>在庫状況</option>
          </select>
          <select id="equipment-sort-direction" class="select select-compact sort-direction-select" aria-label="並び順">
            <option value="asc"${state.equipmentSortDirection === "asc" ? " selected" : ""}>昇順</option>
            <option value="desc"${state.equipmentSortDirection === "desc" ? " selected" : ""}>降順</option>
          </select>
        </label>
      </div>

      ${filtered.length > 0 ? `
        <div class="inventory-grid">
          <div class="inventory-list-head" aria-hidden="true">
            <span>機材</span>
            <span>分類</span>
            <span>所有</span>
            <span>在庫</span>
            <span>価格</span>
            <span>メモ</span>
            <span>選定・操作</span>
          </div>
          ${filtered.map((item) => {
            const available = getAvailable(item.id);
            const selectedQty = getSelectedQty(item.id);
            const hasStockIssue = activeStockIssues.some((issue) => issue.item.id === item.id);
            const stockClass = available <= 0 ? "stock-empty" : available <= 2 ? "stock-low" : "stock-ok";
            return `
              <article class="inventory-card inventory-list-row">
                <div class="equipment-cell inventory-col-equipment">
                      <button
                        class="asset-icon-button ${hasImageAsset(item) ? "active" : "disabled"}"
                        data-action="open-image-viewer"
                        data-equip-id="${item.id}"
                        ${hasImageAsset(item) ? "" : "disabled"}
                        aria-label="機材写真を表示"
                      >
                        ${imageIconSVG()}
                      </button>
                      ${equipmentHeading(item)}
                </div>
                <div class="inventory-inline-groups inventory-col-category">
                      <div class="inline-info">
                        <span class="info-label">ジャンル</span>
                        <div class="type-badge-list">${(item.genres || []).length > 0 ? item.genres.map((entry) => badge(entry, "badge-blue")).join("") : badge("未設定", "badge-blue")}</div>
                      </div>
                      <div class="inline-info">
                        <span class="info-label">種類</span>
                        <div class="type-badge-list">${typeBadges(item.types)}</div>
                      </div>
                </div>
                <div class="info-group inventory-ownership inventory-col-owner">
                  <div class="ownership-list">${ownershipBadges(item.ownerships)}</div>
                </div>
                <div class="inventory-stock inventory-col-stock">
                    <span class="stock ${stockClass}">${available}</span>
                    <span class="inventory-stock-total">/ ${item.stock}</span>
                </div>
                <div class="info-group inventory-price inventory-col-price">
                  ${(item.price > 0 || (item.isNetPrice && item.priceLower > 0)) ? `
                    <p class="note-text">${escapeHTML(formatPrice(item.price))}${item.isNetPrice ? ` / ${escapeHTML(formatPrice(item.priceLower))}` : ""}</p>
                  ` : `<p class="note-text">-</p>`}
                </div>
                <div class="info-group inventory-note inventory-col-note">
                    <p class="note-text line-clamp-2">${escapeHTML(item.notes || "-")}</p>
                </div>
                <div class="card-actions inventory-col-actions">
                  <div class="action-cluster action-cluster-main">
                    <button class="pill-action" data-action="remove-selection-unit" data-equip-id="${item.id}" ${selectedQty <= 0 ? "disabled" : ""}>-</button>
                    <span class="selected-qty ${selectedQty <= 0 ? "is-zero" : ""} ${hasStockIssue ? "stock-shortage-count" : ""}">${selectedQty}</span>
                    <button class="pill-action" data-action="add-selection" data-equip-id="${item.id}" ${selectedQty >= item.stock ? "disabled" : ""}>+</button>
                  </div>
                  <div class="action-cluster">
                    <button class="pill-action pill-action-edit" data-action="open-edit-modal" data-equip-id="${item.id}">編集</button>
                    <button
                      class="asset-icon-button inline ${hasManualAsset(item) ? "active" : "disabled"}"
                      data-action="open-manual-viewer"
                      data-equip-id="${item.id}"
                      ${hasManualAsset(item) ? "" : "disabled"}
                      aria-label="説明書を表示"
                    >
                      ${manualIconSVG()}
                    </button>
                  </div>
                </div>
              </article>
            `;
          }).join("")}
        </div>
      ` : `
        <div class="empty-state">
          <div class="empty-state-mark">?</div>
          <h2>該当する機材がありません</h2>
          <p>検索条件やフィルターを変えてみてください。</p>
        </div>
      `}
    </section>
  `;
}

function renderExternalEquipmentEditor(project, context, { showHeader = true } = {}) {
  const items = getProjectExternalItems(project);
  const isEstimate = context === "estimate";
  return `
    <section class="external-equipment-editor ${showHeader ? "" : "external-equipment-editor-embedded"}" data-external-editor="${context}">
      ${showHeader ? `<div class="external-equipment-head">
        <div>
          <h3>在庫外・レンタル機材</h3>
          <p>自社在庫には含めず、外部から調達する機材として登録します。</p>
        </div>
        <span class="external-count">${items.length} 件</span>
      </div>` : ""}
      <div class="external-equipment-new">
        <label><span>機材名</span><input class="text-input" data-external-new-name type="text" placeholder="例: 追加プロジェクター" /></label>
        <label><span>調達先</span><input class="text-input" data-external-new-supplier type="text" placeholder="例: ○○レンタル" /></label>
        <label><span>数量</span><input class="number-input" data-external-new-qty type="number" min="1" value="1" /></label>
        <label><span>${isEstimate ? "見積単価" : "参考単価"}</span><input class="number-input" data-external-new-price type="number" min="0" value="0" /></label>
        <label><span>メモ</span><input class="text-input" data-external-new-notes type="text" placeholder="型番・受取条件など" /></label>
        <button class="secondary-button" data-action="add-external-equipment" data-context="${context}">追加</button>
      </div>
      ${items.length > 0 ? `
        <div class="external-equipment-list">
          ${items.map((item) => `
            <article class="external-equipment-row ${item.sourceEstimateQty > 0 ? "estimate-linked-external" : ""}">
              <span class="external-equipment-badge">${item.sourceEstimateQty > 0 ? "見積連携・外部調達" : "外部調達"}</span>
              <label><span>機材名</span><input class="text-input" data-external-field="name" data-context="${context}" data-external-id="${escapeHTML(item.id)}" value="${escapeHTML(item.name)}" /></label>
              <label><span>調達先</span><input class="text-input" data-external-field="supplier" data-context="${context}" data-external-id="${escapeHTML(item.id)}" value="${escapeHTML(item.supplier)}" placeholder="未定" /></label>
              <label><span>数量</span><input class="number-input" data-external-field="qty" data-context="${context}" data-external-id="${escapeHTML(item.id)}" type="number" min="1" value="${item.qty}" /></label>
              <label><span>単価</span><input class="number-input" data-external-field="unitPrice" data-context="${context}" data-external-id="${escapeHTML(item.id)}" type="number" min="0" value="${item.unitPrice}" /></label>
              <label><span>メモ</span><input class="text-input" data-external-field="notes" data-context="${context}" data-external-id="${escapeHTML(item.id)}" value="${escapeHTML(item.notes)}" placeholder="-" /></label>
              <button class="pill-action pill-action-danger" data-action="remove-external-equipment" data-context="${context}" data-external-id="${escapeHTML(item.id)}">削除</button>
            </article>
          `).join("")}
        </div>
      ` : ""}
    </section>
  `;
}

function renderSelected() {
  const project = getActiveSelectionProject();
  const filtered = getFilteredEquipment();
  const manufacturerOptions = getLinkedFilterOptions("manufacturer");
  const ownershipNames = getLinkedFilterOptions("ownership");
  const genreOptions = getLinkedFilterOptions("genre");
  const typeOptions = getLinkedFilterOptions("type");
  const projectTotals = getSelectionProjectTotals(project);
  const stockIssues = getSelectionStockIssues(project);

  return `
      <section class="panel selection-projects-panel">
        <div class="section-head">
          <div>
            <h2>選定</h2>
          </div>
          <div class="section-head-actions">
            <button class="mini-button" data-action="export-overall-result-pdf" ${(state.selectionProjects.length === 0 && state.history.length === 0) ? "disabled" : ""}>全体リスト</button>
            <button class="primary-button" data-action="create-selection-project">現場を追加</button>
          </div>
      </div>

      ${state.selectionProjects.length > 0 ? `
        <div class="project-grid">
          ${state.selectionProjects.map((entry) => {
            const totals = getSelectionProjectTotals(entry);
            const entryStockIssues = getSelectionStockIssues(entry);
            return `
              <article class="project-card ${state.activeSelectionProjectId === entry.id ? "active" : ""} ${entry.sourceEstimateId ? "estimate-linked-project" : ""} ${entryStockIssues.length > 0 ? "stock-issue-project" : ""}">
                <button class="project-card-main" data-action="set-active-selection-project" data-project-id="${escapeHTML(entry.id)}">
                  <strong>${escapeHTML(entry.name)}</strong>
                  <span>${totals.itemCount} 種類 / ${totals.qty} 点${totals.externalCount ? ` ・ 外部調達 ${totals.externalQty}点` : ""}${entry.sourceEstimateId ? " ・ 見積連携" : ""}${entryStockIssues.length > 0 ? ` ・ 在庫不足 ${entryStockIssues.length}件` : ""}</span>
                </button>
                <button class="asset-icon-button inline" data-action="delete-selection-project" data-project-id="${escapeHTML(entry.id)}" aria-label="現場を削除">×</button>
              </article>
            `;
          }).join("")}
        </div>
      ` : `
        <div class="empty-state selection-empty-state">
          <div class="empty-state-mark">+</div>
          <h2>現場がまだありません</h2>
          <p>まず現場を作ると、その中に機材を選定できます。</p>
          <button class="primary-button" data-action="create-selection-project">現場を作成</button>
        </div>
      `}
    </section>

    ${project ? `
      <section class="panel selection-picker-panel">
        <div class="section-head">
          <div>
            <h2>${escapeHTML(project.name)}</h2>
            ${project.sourceEstimateId ? `<p class="estimate-linked-label">見積もり「${escapeHTML(project.sourceEstimateName || project.name)}」から作成</p>` : ""}
          </div>
          <div class="selection-workspace-actions">
            <span class="selection-project-summary">自社 ${projectTotals.qty} 点 / 外部 ${projectTotals.externalQty} 点</span>
            <button class="ghost-button external-toggle-button ${state.selectionExternalOpen ? "active" : ""}" data-action="toggle-selection-external">${state.selectionExternalOpen ? "外部機材を閉じる" : `外部機材（${projectTotals.externalCount}）`}</button>
            <button class="ghost-button" data-action="export-selection-pdf" data-project-id="${escapeHTML(project.id)}" ${(project.items.length === 0 && project.externalItems.length === 0) ? "disabled" : ""}>選定表PDF</button>
            <button class="secondary-button" data-action="open-checkout-modal" ${(project.items.length === 0 || stockIssues.length > 0) ? "disabled" : ""}>${stockIssues.length > 0 ? "在庫不足のため確定不可" : project.items.length === 0 ? "自社在庫機材なし" : "持ち出しを確定"}</button>
          </div>
        </div>

        <div class="toolbar">
          <div class="search-wrap">
            <label class="sr-only" for="search-text">検索</label>
            <input id="search-text" class="text-input" type="text" value="${escapeHTML(state.searchText)}" placeholder="メーカー・機材名・メモ・所有で検索" />
          </div>
        </div>

        ${renderEquipmentFilterPanel(manufacturerOptions, genreOptions, typeOptions, ownershipNames)}

        <div class="muted-row">
          <span>${filtered.length} 件を空き在庫に関わらず、登録総数まで追加できます</span>
          <span>現在の現場: ${escapeHTML(project.name)}</span>
        </div>

        ${stockIssues.length > 0 ? `
          <div class="stock-issue-banner" role="alert">
            <strong>在庫不足の機材があるため、持ち出しを確定できません。</strong>
            <span>${stockIssues.map((issue) => `${escapeHTML(issue.item.name)}：必要 ${issue.requestedQty} / 利用可能 ${issue.availableQty}`).join(" ・ ")}</span>
            <small>すでに持ち出し確定された機材を差し引いて判定しています。</small>
          </div>
        ` : ""}

        ${filtered.length > 0 ? `
          <div class="selection-picker-grid">
            ${filtered.map((item) => {
              const available = getAvailable(item.id);
              const selectedQty = getSelectedQty(item.id);
              const hasStockIssue = stockIssues.some((issue) => issue.item.id === item.id);
              const stockClass = available <= 0 ? "stock-empty" : available <= 2 ? "stock-low" : "stock-ok";
              return `
                <article class="inventory-card selection-picker-card">
                  <div class="inventory-card-top">
                    <div class="inventory-card-main">
                      <div class="equipment-cell">
                        ${equipmentHeading(item)}
                      </div>
                      <div class="inventory-inline-groups">
                        <div class="inline-info">
                          <span class="info-label">ジャンル</span>
                          <div class="type-badge-list">${(item.genres || []).length > 0 ? item.genres.map((entry) => badge(entry, "badge-blue")).join("") : badge("未設定", "badge-blue")}</div>
                        </div>
                        <div class="inline-info">
                          <span class="info-label">種類</span>
                          <div class="type-badge-list">${typeBadges(item.types)}</div>
                        </div>
                      </div>
                    </div>
                    <div class="inventory-stock">
                      <span class="stock ${stockClass}">${available}</span>
                      <span class="inventory-stock-total">/ ${item.stock}</span>
                    </div>
                  </div>
                  <div class="card-actions">
                    <div class="action-cluster action-cluster-main">
                      <button class="pill-action" data-action="remove-selection-unit" data-equip-id="${item.id}" ${selectedQty <= 0 ? "disabled" : ""}>-</button>
                      <span class="selected-qty ${selectedQty <= 0 ? "is-zero" : ""} ${hasStockIssue ? "stock-shortage-count" : ""}">${selectedQty}</span>
                      <button class="pill-action" data-action="add-selection" data-equip-id="${item.id}" ${selectedQty >= item.stock ? "disabled" : ""}>+</button>
                    </div>
                  </div>
                </article>
              `;
            }).join("")}
          </div>
        ` : `
          <div class="empty-state selection-empty-state compact">
            <div class="empty-state-mark">?</div>
            <h2>追加できる機材がありません</h2>
            <p>検索条件やフィルターを変えてみてください。</p>
          </div>
        `}
      </section>

      <section class="panel selection-result-panel">
        <div class="section-head">
          <div>
            <h2>選定済み機材</h2>
            <p class="${project.sourceEstimateId ? "estimate-linked-copy" : ""}">${escapeHTML(project.name)} に入っている機材です。${project.sourceEstimateId ? " 見積もり由来の内容は青字で表示しています。" : ""}</p>
          </div>
        </div>

        ${state.selectionExternalOpen ? renderExternalEquipmentEditor(project, "selection") : ""}

        ${(() => {
          const warnings = getDependencyWarnings(project.id);
          if (warnings.length === 0) return "";
          return `
            <div class="dependency-warnings">
              <div class="dependency-warnings-head">
                <span class="dependency-warnings-icon">⚠</span>
                <strong>機材の追加条件に関する提案</strong>
              </div>
              ${warnings.map((w) => `
                <div class="dependency-warning-item ${w.required ? "dependency-warning-required" : ""}">
                  <span>${escapeHTML(w.sourceItem?.name || "?")} ×${w.sourceQty} に対して ${escapeHTML(w.targetItem?.name || "?")} が ${w.neededTargetQty}台 必要です（現在 ${w.currentTargetQty}台、あと ${w.shortfall}台 不足）</span>
                  ${w.rule.description ? `<span class="dependency-warning-desc">${escapeHTML(w.rule.description)}</span>` : ""}
                  ${w.required ? badge("必須", "badge-red") : badge("推奨", "badge-amber")}
                </div>
              `).join("")}
            </div>
          `;
        })()}

        ${project.items.length > 0 ? `
          <div class="selection-grid">
            ${project.items.map((selection) => {
              const item = getEquipment(selection.equipId);
              const ownershipAvailability = getOwnershipAvailability(selection.equipId);
              const hasStockIssue = stockIssues.some((issue) => issue.item.id === selection.equipId);
              return `
                <article class="selection-card selection-summary-row ${project.sourceEstimateId ? "estimate-linked-selection" : ""} ${hasStockIssue ? "stock-issue-selection" : ""}">
                  <div class="selection-summary-main">
                    ${project.sourceEstimateId ? `<span class="estimate-summary-type">見積連携</span>` : ""}
                    ${equipmentHeading(item)}
                    <div class="ownership-list">${ownershipAvailability.map((entry) => `<span class="ownership-pill">${escapeHTML(entry.ownerName)} <strong>${entry.available}</strong></span>`).join("")}</div>
                    ${hasStockIssue ? `<span class="stock-issue-text">在庫不足</span>` : ""}
                  </div>
                  <div class="selection-summary-actions">
                    <strong class="${hasStockIssue ? "stock-shortage-count" : ""}">×${selection.qty}</strong>
                    <div class="action-cluster action-cluster-main">
                      <button class="pill-action" data-action="remove-selection-unit" data-equip-id="${selection.equipId}">-</button>
                      <span class="selected-qty ${hasStockIssue ? "stock-shortage-count" : ""}">${selection.qty}</span>
                      <button class="pill-action" data-action="add-selection" data-equip-id="${selection.equipId}" ${selection.qty >= item.stock ? "disabled" : ""}>+</button>
                    </div>
                    <div class="action-cluster action-cluster-danger">
                      <button class="pill-action pill-action-danger" data-action="remove-selection-all" data-equip-id="${selection.equipId}">外す</button>
                    </div>
                  </div>
                </article>
              `;
            }).join("")}
          </div>
        ` : `
          <div class="empty-state selection-empty-state compact">
            <div class="empty-state-mark">+</div>
            <h2>${project.externalItems.length > 0 ? "自社在庫の選定はまだありません" : "この現場の選定はまだ空です"}</h2>
            <p>${project.externalItems.length > 0 ? "在庫外機材は上の外部調達欄に登録されています。" : "上の機材一覧から追加できます。"}</p>
          </div>
        `}
      </section>
    ` : ""}
  `;
}

function renderHistory() {
  const groups = groupHistory();

  if (groups.length === 0) {
    return `
      <section class="panel">
        <div class="empty-state">
          <div class="empty-state-mark">=</div>
          <h2>履歴がありません</h2>
          <p>持ち出しを確定すると、ここに履歴が表示されます。</p>
        </div>
      </section>
    `;
  }

  return `
    <section class="panel">
      <div class="section-head">
        <div>
          <h2>履歴</h2>
          <p>持ち出し表PDFは各履歴カードから出力できます。</p>
        </div>
      </div>
      <div class="history-list">
        ${groups.map(([key, items]) => {
          const [projectName, person, destination, startDate, endDate] = key.split("|");
          const allReturned = items.every((item) => item.returned);
          const groupHistoryIds = items.map((item) => item.id).join(",");
          return `
            <div class="history-card-wrap">
              <button class="history-delete-outside" data-action="delete-history-group" data-history-ids="${escapeHTML(groupHistoryIds)}" aria-label="この現場の履歴を削除">×</button>
              <article class="history-card ${allReturned ? "done" : "active"}">
                <header class="history-header">
                  <div class="history-title">
                    <span class="history-dot" style="background:${allReturned ? "#16a34a" : "#f59e0b"};"></span>
                    ${projectName ? badge(projectName, "badge-gray") : ""}
                    <strong>${escapeHTML(person)}</strong>
                    <span>${escapeHTML(destination)}</span>
                    ${badge(allReturned ? "返却済み" : "持ち出し中", allReturned ? "badge-green" : "badge-amber")}
                  </div>
                  <div class="history-header-actions">
                    <span>${escapeHTML(formatDateRange(startDate, endDate))}</span>
                    <button class="mini-button" data-action="export-history-group-pdf" data-history-ids="${escapeHTML(groupHistoryIds)}">持ち出し表PDF</button>
                    ${allReturned ? "" : `<button class="mini-button" data-action="return-history-group" data-history-ids="${escapeHTML(groupHistoryIds)}">まとめて返却</button>`}
                  </div>
                </header>
                <div class="history-body">
                  ${items.map((item) => `
                    <div class="history-item">
                      <div class="history-meta">
                        ${equipmentHeading(getEquipment(item.equipId), true)}
                        ${badge(`×${item.qty}`, "badge-gray")}
                        <span class="allocation-line">所有: ${escapeHTML(formatAllocationSummary(item.allocations))}</span>
                      </div>
                      <div class="history-item-actions">
                        ${item.returned
                          ? `<span class="returned-tag">返却 ${escapeHTML(item.returnDate || "-")}</span>`
                          : `<button class="mini-button" data-action="return-equipment" data-history-id="${escapeHTML(item.id)}">返却する</button>`}
                      </div>
                    </div>
                  `).join("")}
                </div>
              </article>
            </div>
          `;
        }).join("")}
      </div>
    </section>
  `;
}

function renderAddModal() {
  const manufacturerOptions = getManufacturerOptions();
  const genreOptions = getFieldOptions("genres");
  const typeOptions = getFieldOptions("types");
  const ownershipNames = getOwnershipNames();
  const dependencyTargetOptions = state.equipment.filter((item) => item.id !== state.editingEquipmentId);
  const ownershipTotal = state.addForm.ownerships.reduce((sum, entry) => sum + toPositiveInt(entry.qty, 0), 0);
  const stock = toPositiveInt(state.addForm.stock, 0);
  const statusClass = ownershipTotal === stock ? "form-status-ok" : "form-status-warn";
  const isEditing = state.editingEquipmentId !== null;

  return `
    <div class="modal ${state.showAddModal ? "open" : ""}">
      <div class="modal-backdrop" data-action="close-add-modal"></div>
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="add-modal-title">
        <div class="modal-head">
          <div>
            <h2 id="add-modal-title">${isEditing ? "機材を編集" : "機材を追加"}</h2>
            <p>${isEditing ? "メモ更新、買い増し、所有主追加もここで編集できます。" : "総数と所有数を一致させて登録します。"}</p>
          </div>
          <button class="modal-close" data-action="close-add-modal" aria-label="閉じる">×</button>
        </div>

        <div data-add-form>
          <div class="form-grid">
            <div class="field">
              <label for="add-manufacturer">メーカー名</label>
              <input id="add-manufacturer" class="text-input" type="text" list="manufacturer-options" placeholder="既存から選択、または新規入力" value="${escapeHTML(state.addForm.manufacturer)}" />
              <datalist id="manufacturer-options">
                ${manufacturerOptions.map((option) => `<option value="${escapeHTML(option)}"></option>`).join("")}
              </datalist>
            </div>
            <div class="field">
              <label for="add-name">機材名</label>
              <input id="add-name" class="text-input" type="text" placeholder="例: SM58" value="${escapeHTML(state.addForm.name)}" />
            </div>
            <div class="field">
              <label for="add-stock">総数</label>
              <input id="add-stock" class="number-input" type="number" min="0" value="${stock}" />
            </div>
            <div class="field">
              <label class="checkbox-label" for="add-net-price">
                <input id="add-net-price" type="checkbox" ${state.addForm.isNetPrice ? "checked" : ""} />
                <span>NET</span>
              </label>
            </div>
          </div>

          <div class="form-grid">
            <div class="field">
              <label for="add-price">${state.addForm.isNetPrice ? "上代" : "価格"}</label>
              <input id="add-price" class="number-input" type="number" min="0" value="${toPositiveInt(state.addForm.price, 0)}" placeholder="0" />
            </div>
            ${state.addForm.isNetPrice ? `
              <div class="field">
                <label for="add-price-lower">下代</label>
                <input id="add-price-lower" class="number-input" type="number" min="0" value="${toPositiveInt(state.addForm.priceLower, 0)}" placeholder="0" />
              </div>
            ` : ""}
          </div>

          <div class="ownership-editor">
            <div class="ownership-editor-head">
              <div>
                <h3>所有内訳</h3>
                <p>所有名ごとの数を入力してください。</p>
              </div>
              <button class="ghost-button" data-action="add-ownership-row">所有を追加</button>
            </div>

            ${state.addForm.ownerships.map((entry) => `
              <div class="ownership-edit-row" data-add-ownership-row data-row-id="${escapeHTML(entry.id)}">
                <input class="text-input" data-add-owner-name type="text" list="ownership-options" placeholder="既存から選択、または新規入力" value="${escapeHTML(entry.name)}" />
                <input class="number-input" data-add-owner-qty type="number" min="0" max="${stock}" value="${toPositiveInt(entry.qty, 0)}" />
                <button class="pill-action pill-action-danger" data-action="remove-ownership-row" data-row-id="${escapeHTML(entry.id)}">削除</button>
              </div>
            `).join("")}

            <datalist id="ownership-options">
              ${ownershipNames.map((option) => `<option value="${escapeHTML(option)}"></option>`).join("")}
            </datalist>

            <div class="form-status ${statusClass}" data-add-form-status>
              総数 ${stock} / 所有数合計 ${ownershipTotal}
            </div>
          </div>

          <div class="form-grid">
            <div class="field">
              <label for="add-genre">ジャンル</label>
              <div class="type-editor">
                <div class="type-editor-input-row">
                  <input id="add-genre" class="text-input" type="text" list="genre-options" placeholder="既存から選択、または新規入力" value="${escapeHTML(state.addForm.genreDraft)}" />
                  <button class="ghost-button" data-action="add-genre-chip">ジャンルを追加</button>
                </div>
                <datalist id="genre-options">
                  ${genreOptions.map((option) => `<option value="${escapeHTML(option)}"></option>`).join("")}
                </datalist>
                <div class="type-chip-list">
                  ${(state.addForm.genres || []).length > 0
                    ? state.addForm.genres.map((entry) => `
                      <span class="type-chip" data-genre-chip data-value="${escapeHTML(entry)}">
                        <span>${escapeHTML(entry)}</span>
                        <button class="type-chip-remove" data-action="remove-genre-chip" data-value="${escapeHTML(entry)}" aria-label="${escapeHTML(entry)} を削除">×</button>
                      </span>
                    `).join("")
                    : `<span class="sub-note">ジャンルは必要に応じて複数追加できます</span>`}
                </div>
              </div>
            </div>
            <div class="field">
              <label for="add-type">種類</label>
              <div class="type-editor">
                <div class="type-editor-input-row">
                  <input id="add-type" class="text-input" type="text" list="type-options" placeholder="既存から選択、または新規入力" value="${escapeHTML(state.addForm.typeDraft)}" />
                  <button class="ghost-button" data-action="add-type-chip">種類を追加</button>
                </div>
                <datalist id="type-options">
                  ${typeOptions.map((option) => `<option value="${escapeHTML(option)}"></option>`).join("")}
                </datalist>
                <div class="type-chip-list">
                  ${(state.addForm.types || []).length > 0
                    ? state.addForm.types.map((entry) => `
                      <span class="type-chip" data-type-chip data-value="${escapeHTML(entry)}">
                        <span>${escapeHTML(entry)}</span>
                        <button class="type-chip-remove" data-action="remove-type-chip" data-value="${escapeHTML(entry)}" aria-label="${escapeHTML(entry)} を削除">×</button>
                      </span>
                    `).join("")
                    : `<span class="sub-note">必要に応じて種類を追加できます</span>`}
                </div>
              </div>
            </div>
            <div class="field field-wide">
              <label for="add-notes">メモ</label>
              <input id="add-notes" class="text-input" type="text" placeholder="任意のメモ" value="${escapeHTML(state.addForm.notes)}" />
            </div>
            <div class="field field-wide">
              <div class="ownership-editor dependency-editor-inline">
                <div class="ownership-editor-head">
                  <div>
                    <h3>追加条件</h3>
                    <p>この機材を追加したときに関係する機材条件を設定します。</p>
                  </div>
                  <button class="ghost-button" data-action="add-add-form-dependency-rule">条件を追加</button>
                </div>

                ${(state.addForm.dependencyRules || []).length > 0
                  ? state.addForm.dependencyRules.map((rule) => `
                    <div class="dependency-rule-row add-form-dependency-row" data-add-dependency-row data-rule-id="${escapeHTML(rule.id)}">
                      <div class="dep-rule-fields dep-rule-fields-add-form">
                        <div class="field">
                          <label>必要機材</label>
                          <select class="select" data-add-dependency-target>
                            <option value="">選択してください</option>
                            ${dependencyTargetOptions.map((item) => `<option value="${item.id}"${rule.targetEquipId === item.id ? " selected" : ""}>${escapeHTML(item.manufacturer)} ${escapeHTML(item.name)}</option>`).join("")}
                          </select>
                        </div>
                        <div class="field">
                          <label>この機材何台ごとに1台必要</label>
                          <input class="number-input" data-add-dependency-ratio type="number" min="1" value="${rule.sourcePerTarget}" />
                        </div>
                        <div class="field">
                          <label>説明</label>
                          <input class="text-input" data-add-dependency-desc type="text" placeholder="例: 2chレシーバー" value="${escapeHTML(rule.description)}" />
                        </div>
                        <div class="field field-checkbox field-checkbox-stack">
                          <label><input type="checkbox" data-add-dependency-required ${rule.required ? "checked" : ""} /> 必須</label>
                        </div>
                      </div>
                      <button class="pill-action pill-action-danger" data-action="remove-add-form-dependency-rule" data-rule-id="${escapeHTML(rule.id)}">削除</button>
                    </div>
                  `).join("")
                  : `<div class="sub-note">追加条件は未設定です。必要な場合だけ追加してください。</div>`}
              </div>
            </div>
            <div class="field field-wide">
              <label for="add-image-url">画像</label>
              <div class="attachment-editor">
                <input id="add-image-url" class="text-input" type="text" placeholder="画像URLを入力" value="${escapeHTML(state.addForm.imageUrl)}" />
                <input id="add-image-file" class="text-input" type="file" accept="image/*" />
                <div class="attachment-status">
                  <span>${state.addForm.imageFileName ? `画像ファイル: ${escapeHTML(state.addForm.imageFileName)}` : state.addForm.imageUrl ? "画像URLが設定されています" : "画像は未設定です"}</span>
                  ${(state.addForm.imageFileName || state.addForm.imageUrl || state.addForm.imageFileData)
                    ? `<button class="mini-button" data-action="clear-image-attachment">画像を消す</button>`
                    : ""}
                </div>
              </div>
            </div>
            <div class="field field-wide">
              <label for="add-manual-url">説明書</label>
              <div class="attachment-editor">
                <input id="add-manual-url" class="text-input" type="text" placeholder="説明書URLを入力" value="${escapeHTML(state.addForm.manualUrl)}" />
                <input id="add-manual-file" class="text-input" type="file" accept=".pdf,.txt,.doc,.docx,.xls,.xlsx,.ppt,.pptx,image/*" />
                <div class="attachment-status">
                  <span>${state.addForm.manualFileName ? `説明書ファイル: ${escapeHTML(state.addForm.manualFileName)}` : state.addForm.manualUrl ? "説明書URLが設定されています" : "説明書は未設定です"}</span>
                  ${(state.addForm.manualFileName || state.addForm.manualUrl || state.addForm.manualFileData)
                    ? `<button class="mini-button" data-action="clear-manual-attachment">説明書を消す</button>`
                    : ""}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="modal-actions">
          ${isEditing ? `<button class="danger-button" data-action="delete-equipment-in-modal">削除する</button>` : ""}
          <button class="ghost-button" data-action="close-add-modal">キャンセル</button>
          <button class="primary-button" data-action="confirm-add-equipment">${isEditing ? "更新する" : "追加する"}</button>
        </div>
      </div>
    </div>
  `;
}

function renderMediaViewer() {
  if (!state.mediaViewer) {
    return "";
  }

  const item = getEquipment(state.mediaViewer.equipId);
  if (!item) {
    return "";
  }

  if (state.mediaViewer.kind === "image") {
    const source = getImageSource(item);
    return `
      <div class="modal open">
        <div class="modal-backdrop" data-action="close-media-viewer"></div>
        <div class="modal-card media-modal-card" role="dialog" aria-modal="true" aria-labelledby="media-viewer-title">
          <div class="modal-head">
            <div>
              <h2 id="media-viewer-title">機材写真</h2>
              <p>${escapeHTML(item.manufacturer)} ${escapeHTML(item.name)}</p>
            </div>
            <button class="modal-close" data-action="close-media-viewer" aria-label="閉じる">×</button>
          </div>
          <div class="media-preview-wrap">
            ${source ? `<img class="media-preview-image" src="${escapeHTML(source)}" alt="${escapeHTML(item.name)}" />` : `<p>画像がありません</p>`}
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="modal open">
      <div class="modal-backdrop" data-action="close-media-viewer"></div>
      <div class="modal-card media-modal-card" role="dialog" aria-modal="true" aria-labelledby="manual-viewer-title">
        <div class="modal-head">
          <div>
            <h2 id="manual-viewer-title">説明書</h2>
            <p>${escapeHTML(item.manufacturer)} ${escapeHTML(item.name)}</p>
          </div>
          <button class="modal-close" data-action="close-media-viewer" aria-label="閉じる">×</button>
        </div>
        <div class="manual-list">
          ${item.manualUrl ? `<a class="manual-link" href="${escapeHTML(item.manualUrl)}" target="_blank" rel="noreferrer">URLを開く</a>` : ""}
          ${item.manualFileData ? `<a class="manual-link" href="${escapeHTML(item.manualFileData)}" target="_blank" download="${escapeHTML(item.manualFileName || `${item.name}-manual`)}">ファイルを開く${item.manualFileName ? ` (${escapeHTML(item.manualFileName)})` : ""}</a>` : ""}
          ${!item.manualUrl && !item.manualFileData ? `<p>説明書は登録されていません。</p>` : ""}
        </div>
      </div>
    </div>
  `;
}

function renderCheckoutModal() {
  if (!state.checkoutForm) {
    return "";
  }

  const project = getSelectionProject(state.checkoutProjectId);
  if (!project) {
    return "";
  }

  const totalQty = project.items.reduce((sum, item) => sum + item.qty, 0);

  return `
    <div class="modal ${state.showCheckoutModal ? "open" : ""}">
      <div class="modal-backdrop" data-action="close-checkout-modal"></div>
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="checkout-modal-title">
        <div class="modal-head">
          <div>
            <h2 id="checkout-modal-title">持ち出し情報</h2>
            <p>${escapeHTML(project.name)} の所有ごとの振り分けを確認して確定します。</p>
          </div>
          <button class="modal-close" data-action="close-checkout-modal" aria-label="閉じる">×</button>
        </div>

        <div data-checkout-form>
          <div class="checkout-summary">
            <strong>持ち出し機材</strong>
            ${project.items.map((selection) => `
              <div class="checkout-item">
                ${equipmentHeading(getEquipment(selection.equipId), true)}
                <span>×${selection.qty}</span>
              </div>
            `).join("")}
            <div class="checkout-item">
              <strong>合計</strong>
              <strong>${totalQty} 点</strong>
            </div>
          </div>

          <div class="form-grid" style="margin-top: 16px;">
            <div class="field">
              <label for="checkout-person">担当者名</label>
              <input id="checkout-person" class="text-input" type="text" placeholder="例: 山田太郎" value="${escapeHTML(state.checkoutForm.person)}" />
            </div>
            <div class="field">
              <label for="checkout-destination">持ち出し先</label>
              <input id="checkout-destination" class="text-input" type="text" placeholder="例: ○○ホール" value="${escapeHTML(state.checkoutForm.destination)}" />
            </div>
            <div class="field">
              <label for="checkout-start-date">開始日</label>
              <input id="checkout-start-date" class="text-input" type="date" value="${escapeHTML(state.checkoutForm.startDate)}" />
            </div>
            <div class="field">
              <label for="checkout-end-date">終了日</label>
              <input id="checkout-end-date" class="text-input" type="date" value="${escapeHTML(state.checkoutForm.endDate)}" />
            </div>
          </div>

          <div class="allocation-section">
            ${project.items.map((selection) => {
              const item = getEquipment(selection.equipId);
              const ownershipAvailability = getOwnershipAvailability(selection.equipId);
              const allocationMap = state.checkoutForm.allocations[selection.equipId] ?? {};

              return `
                <section class="allocation-card">
                  <div class="allocation-card-head">
                    <div>
                      <h3 class="equipment-heading-title">${equipmentHeading(item, true)}</h3>
                      <p>必要数 ${selection.qty} 点</p>
                    </div>
                    <div class="allocation-total">選定数 ${selection.qty}</div>
                  </div>
                  <div class="allocation-grid">
                    ${ownershipAvailability.map((entry) => `
                      <div class="allocation-row" data-checkout-row data-equip-id="${selection.equipId}" data-owner-name="${escapeHTML(entry.ownerName)}">
                        <div>
                          <div class="allocation-owner">${escapeHTML(entry.ownerName)}</div>
                          <div class="sub-note">残数 ${entry.available} / 総数 ${entry.total}</div>
                        </div>
                        <input
                          class="number-input allocation-input"
                          data-checkout-qty
                          data-max-available="${entry.available}"
                          type="number"
                          min="0"
                          max="${entry.available}"
                          value="${toPositiveInt(allocationMap[entry.ownerName], 0)}"
                        />
                      </div>
                    `).join("")}
                  </div>
                </section>
              `;
            }).join("")}
          </div>
        </div>

        <div class="modal-actions">
          <button class="ghost-button" data-action="close-checkout-modal">キャンセル</button>
          <button class="secondary-button" data-action="confirm-checkout">確定する</button>
        </div>
      </div>
    </div>
  `;
}

function renderProjectModal() {
  if (!state.showProjectModal) {
    return "";
  }

  const isEstimate = state.projectModalType === "estimate";
  const projectLabel = isEstimate ? "見積もり" : "現場";
  const title = isEstimate ? "見積もりを作成" : "現場を作成";
  const description = `モバイル画面でも入力しやすいフォームで${projectLabel}名を登録できます。`;
  const label = `${projectLabel}名`;
  const placeholder = isEstimate ? "例: 学園祭PA見積もり" : "例: 学園祭メインステージ";
  const confirmLabel = isEstimate ? "見積もりを作成" : "現場を作成";

  return `
    <div class="modal open">
      <div class="modal-backdrop" data-action="close-project-modal"></div>
      <div class="modal-card modal-card-compact" role="dialog" aria-modal="true" aria-labelledby="project-modal-title">
        <div class="modal-head">
          <div>
            <h2 id="project-modal-title">${title}</h2>
            <p>${description}</p>
          </div>
          <button class="modal-close" data-action="close-project-modal" aria-label="閉じる">×</button>
        </div>

        <div class="field">
          <label for="project-modal-name">${label}</label>
          <input id="project-modal-name" class="text-input" type="text" value="${escapeHTML(state.projectModalName)}" placeholder="${placeholder}" />
        </div>

        <div class="modal-actions">
          <button class="ghost-button" data-action="close-project-modal">キャンセル</button>
          <button class="primary-button" data-action="confirm-project-modal">${confirmLabel}</button>
        </div>
      </div>
    </div>
  `;
}

function renderReturnModal() {
  if (!state.returnModal) {
    return "";
  }

  const items = state.returnModal.historyIds
    .map((historyId) => state.history.find((entry) => entry.id === historyId && !entry.returned))
    .filter(Boolean);

  if (items.length === 0) {
    state.returnModal = null;
    return "";
  }

  const totalQty = items.reduce((sum, item) => sum + item.qty, 0);

  return `
    <div class="modal open">
      <div class="modal-backdrop" data-action="close-return-modal"></div>
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="return-modal-title">
        <div class="modal-head">
          <div>
            <h2 id="return-modal-title">返却確認</h2>
            <p>${items.length} 件 / 合計 ${totalQty} 点を返却済みにします。</p>
          </div>
          <button class="modal-close" data-action="close-return-modal" aria-label="閉じる">×</button>
        </div>

        <div class="checkout-summary">
          <strong>返却対象</strong>
          ${items.map((item) => `
            <div class="checkout-item">
              <div>
                ${equipmentHeading(getEquipment(item.equipId), true)}
                <div class="sub-note">所有: ${escapeHTML(formatAllocationSummary(item.allocations))}</div>
              </div>
              <span>×${item.qty}</span>
            </div>
          `).join("")}
        </div>

        <div class="modal-actions">
          <button class="ghost-button" data-action="close-return-modal">キャンセル</button>
          <button class="secondary-button" data-action="confirm-return-modal">返却を確定</button>
        </div>
      </div>
    </div>
  `;
}

function renderEstimateCurrentSummary(project) {
  const calculation = calcProjectPrice(project.id, []);
  const canConvert = (project.items || []).length > 0 || (project.packItems || []).length > 0 || (project.externalItems || []).length > 0;
  const stockIssues = getEstimateStockIssues(project);

  return `
    <aside class="estimate-current-summary" aria-label="見積もりに選んだ内容">
      <div class="estimate-summary-head">
        <div>
          <h3>見積もり内容</h3>
          <p>選んだ内容はここにすぐ反映されます。</p>
        </div>
        <strong>${calculation.items.length} 項目</strong>
      </div>

      ${calculation.items.length > 0 ? `
        <div class="estimate-summary-list">
          ${(project.items || []).map((selection) => {
            const item = getEquipment(selection.equipId);
            const unitPrice = item?.price || 0;
            return `
              <article class="estimate-summary-row">
                <div class="estimate-summary-item-main">
                  <span class="estimate-summary-type">機材</span>
                  <strong>${escapeHTML(item ? `${item.manufacturer} ${item.name}` : "(不明)")}</strong>
                  <span>${escapeHTML(formatPrice(unitPrice))} × ${selection.qty}</span>
                </div>
                <div class="estimate-summary-row-actions">
                  <strong>${escapeHTML(formatPrice(unitPrice * selection.qty))}</strong>
                  <div class="action-cluster">
                    <button class="pill-action" data-action="remove-estimate-selection-unit" data-equip-id="${selection.equipId}">-</button>
                    <span class="selected-qty">${selection.qty}</span>
                    <button class="pill-action" data-action="add-estimate-selection" data-equip-id="${selection.equipId}">+</button>
                    <button class="pill-action pill-action-danger" data-action="remove-estimate-selection-all" data-equip-id="${selection.equipId}">外す</button>
                  </div>
                </div>
              </article>
            `;
          }).join("")}
          ${(project.packItems || []).map((selection) => {
            const pack = getPack(selection.packId);
            const basePrice = pack?.price || 0;
            const unitPrice = toPositiveInt(selection.unitPrice, basePrice);
            return `
              <article class="estimate-summary-row">
                <div class="estimate-summary-item-main">
                  <span class="estimate-summary-type">セット</span>
                  <strong>${escapeHTML(pack?.name || "(不明)")}</strong>
                  <span class="estimate-line-price"><span>単価</span><input class="number-input estimate-unit-price" data-estimate-price-kind="pack" data-estimate-price-id="${escapeHTML(selection.packId)}" type="number" min="0" value="${unitPrice}" /><small>基本 ${escapeHTML(formatPrice(basePrice))}</small></span>
                </div>
                <div class="estimate-summary-row-actions">
                  <strong>${escapeHTML(formatPrice(unitPrice * selection.qty))}</strong>
                  <div class="action-cluster">
                    <button class="pill-action" data-action="remove-estimate-pack-selection-unit" data-pack-id="${escapeHTML(selection.packId)}">-</button>
                    <span class="selected-qty">${selection.qty}</span>
                    <button class="pill-action" data-action="add-estimate-pack-selection" data-pack-id="${escapeHTML(selection.packId)}" ${canAddEstimatePackSelection(project.id, selection.packId) ? "" : "disabled"}>+</button>
                    <button class="pill-action pill-action-edit" data-action="apply-estimate-unit-price" data-price-kind="pack" data-price-id="${escapeHTML(selection.packId)}">価格反映</button>
                    <button class="pill-action" data-action="reset-estimate-unit-price" data-price-kind="pack" data-price-id="${escapeHTML(selection.packId)}">基本価格</button>
                    <button class="pill-action pill-action-danger" data-action="remove-estimate-pack-selection-all" data-pack-id="${escapeHTML(selection.packId)}">外す</button>
                  </div>
                </div>
              </article>
            `;
          }).join("")}
          ${(project.extraItems || []).map((item) => {
            const basePrice = getExtraFeeTemplate(item.extraFeeId)?.unitPrice ?? item.unitPrice;
            return `
            <article class="estimate-summary-row">
              <div class="estimate-summary-item-main">
                <span class="estimate-summary-type">${escapeHTML(item.category || "追加費用")}</span>
                <strong>${escapeHTML(item.name)}</strong>
                <span class="estimate-line-price"><span>単価</span><input class="number-input estimate-unit-price" data-estimate-price-kind="extra" data-estimate-price-id="${escapeHTML(item.id)}" type="number" min="0" value="${item.unitPrice}" /><small>基本 ${escapeHTML(formatPrice(basePrice))} × ${item.qty}</small></span>
              </div>
              <div class="estimate-summary-row-actions">
                <strong>${escapeHTML(formatPrice(item.unitPrice * item.qty))}</strong>
                ${item.extraFeeId ? `
                  <div class="action-cluster"><button class="pill-action pill-action-edit" data-action="apply-estimate-unit-price" data-price-kind="extra" data-price-id="${escapeHTML(item.id)}">価格反映</button><button class="pill-action" data-action="reset-estimate-unit-price" data-price-kind="extra" data-price-id="${escapeHTML(item.id)}">基本価格</button><button class="pill-action pill-action-danger" data-action="remove-estimate-extra-selection-all" data-template-id="${escapeHTML(item.extraFeeId)}">外す</button></div>
                ` : `
                  <button class="pill-action pill-action-danger" data-action="delete-estimate-extra-item" data-extra-id="${escapeHTML(item.id)}">削除</button>
                `}
              </div>
            </article>
          `}).join("")}
          ${(project.externalItems || []).map((item) => `
            <article class="estimate-summary-row estimate-summary-row-external">
              <div class="estimate-summary-item-main">
                <span class="estimate-summary-type external-summary-type">外部調達</span>
                <strong>${escapeHTML(item.name)}</strong>
                <span>${escapeHTML(item.supplier || "調達先未定")} ・ ${escapeHTML(formatPrice(item.unitPrice))} × ${item.qty}</span>
              </div>
              <div class="estimate-summary-row-actions">
                <strong>${escapeHTML(formatPrice(item.unitPrice * item.qty))}</strong>
                <button class="pill-action pill-action-danger" data-action="remove-external-equipment" data-context="estimate" data-external-id="${escapeHTML(item.id)}">外す</button>
              </div>
            </article>
          `).join("")}
        </div>
      ` : `
        <div class="estimate-summary-empty">
          <strong>まだ何も選ばれていません</strong>
          <span>左の候補から機材やセットを追加してください。</span>
        </div>
      `}

      ${stockIssues.length > 0 ? `
        <div class="estimate-stock-notice">
          <strong>在庫を超える見積もりです</strong>
          <span>${stockIssues.map((issue) => `${escapeHTML(issue.item.name)} ${issue.shortfall}点不足`).join(" ・ ")}</span>
          <small>選定への転用はできますが、在庫を調整するまで持ち出し確定はできません。</small>
        </div>
      ` : ""}

      <div class="estimate-summary-total">
        <span>現在の小計</span>
        <strong>${escapeHTML(formatPrice(calculation.subtotal))}</strong>
      </div>
      <button class="ghost-button estimate-summary-price-button" data-action="open-price-calc-modal" data-project-id="${escapeHTML(project.id)}" ${calculation.items.length > 0 ? "" : "disabled"}>料金の詳細を確認</button>
      <button class="primary-button estimate-summary-convert-button" data-action="convert-estimate-to-selection" data-project-id="${escapeHTML(project.id)}" ${canConvert ? "" : "disabled"}>この内容で選定へ進む</button>
      <p class="estimate-summary-footnote">自社機材と在庫外・レンタル機材を引き継いだ選定案件を作成します。</p>
    </aside>
  `;
}

function renderEstimates() {
  const project = getActiveEstimateProject();
  const filtered = getFilteredEquipment();
  const manufacturerOptions = getLinkedFilterOptions("manufacturer");
  const ownershipNames = getLinkedFilterOptions("ownership");
  const genreOptions = getLinkedFilterOptions("genre");
  const typeOptions = getLinkedFilterOptions("type");
  const projectTotals = getEstimateProjectTotals(project);
  const packagesOpen = state.estimateSectionOpen.packages;
  const extrasOpen = state.estimateSectionOpen.extras;
  const externalOpen = state.estimateSectionOpen.external;

  return `
    <section class="panel">
      <div class="section-head">
        <div>
          <h2>見積もり</h2>
        </div>
        <div class="section-head-actions">
          <button class="primary-button" data-action="create-estimate-project">見積もりを追加</button>
        </div>
      </div>

      ${state.estimateProjects.length > 0 ? `
        <div class="project-grid">
          ${state.estimateProjects.map((entry) => {
            const totals = getEstimateProjectTotals(entry);
            return `
              <article class="project-card ${state.activeEstimateProjectId === entry.id ? "active" : ""}">
                <button class="project-card-main" data-action="set-active-estimate-project" data-project-id="${escapeHTML(entry.id)}">
                  <strong>${escapeHTML(entry.name)}</strong>
                  <span>自社機材 ${totals.qty} 点 / 外部調達 ${totals.externalQty} 点 / セット ${totals.packQty} 件 / 追加費用 ${totals.extraCount} 件</span>
                </button>
                <button class="asset-icon-button inline" data-action="delete-estimate-project" data-project-id="${escapeHTML(entry.id)}" aria-label="見積もりを削除">×</button>
              </article>
            `;
          }).join("")}
        </div>
      ` : `
        <div class="empty-state selection-empty-state">
          <div class="empty-state-mark">+</div>
          <h2>見積もりがまだありません</h2>
          <p>まず見積もりを作成すると、この中へ機材や費用を追加できます。</p>
          <button class="primary-button" data-action="create-estimate-project">見積もりを作成</button>
        </div>
      `}

      ${project ? `
        <section class="panel section-panel-inner estimate-active-project">
          <div class="section-head">
            <div>
              <h2>${escapeHTML(project.name)}</h2>
            </div>
            <div class="selection-workspace-actions">
              <span class="selection-project-summary">自社 ${projectTotals.qty} 点 / 外部 ${projectTotals.externalQty} 点 / セット ${projectTotals.packQty} 件 / 追加費用 ${projectTotals.extraCount} 件</span>
            </div>
          </div>

          <div class="estimate-flow-guide" aria-label="見積もりから選定までの流れ">
            <div class="estimate-flow-step active"><span>1</span><strong>見積もる機材を選ぶ</strong></div>
            <div class="estimate-flow-arrow">→</div>
            <div class="estimate-flow-step"><span>2</span><strong>内容と料金を確認</strong></div>
            <div class="estimate-flow-arrow">→</div>
            <div class="estimate-flow-step"><span>3</span><strong>選定へ引き継ぐ</strong></div>
          </div>

          ${renderEstimateCurrentSummary(project)}

          <section class="panel section-panel-inner estimate-subsection estimate-panel-packages">
            <div class="section-head">
              <div>
                <h2>セット</h2>
              </div>
              <div class="section-head-actions">
                <button class="mini-button" data-action="toggle-estimate-section" data-section="packages">${packagesOpen ? "畳む" : "開く"}</button>
                <button class="primary-button" data-action="open-pack-modal">セットを追加</button>
              </div>
            </div>

            ${packagesOpen ? `
              ${state.packs.length > 0 ? `
                <div class="inventory-grid pack-grid">
                  ${state.packs.map((pack) => {
                    const selectedQty = getEstimateSelectedPackQty(project.id, pack.id);
                    const canAdd = canAddEstimatePackSelection(project.id, pack.id);
                    return `
                      <article class="inventory-card pack-card">
                        <div class="inventory-card-top">
                          <div class="inventory-card-main">
                            <div class="equipment-cell">
                              <span class="manufacturer-chip">SET</span>
                              <span class="equipment-name">${escapeHTML(pack.name)}</span>
                            </div>
                            <div class="inventory-inline-groups">
                              <div class="inline-info">
                                <span class="info-label">料金</span>
                                <span class="price-value">${escapeHTML(formatPrice(pack.price))}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                        <div class="inventory-card-bottom">
                          <div class="info-group info-group-wide">
                            <span class="info-label">内容</span>
                            <p class="note-text">${escapeHTML(getPackItemSummary(pack) || "機材未設定")}</p>
                          </div>
                        </div>
                        <div class="card-actions">
                          <div class="action-cluster action-cluster-main">
                            <button class="pill-action" data-action="remove-estimate-pack-selection-unit" data-pack-id="${escapeHTML(pack.id)}" ${selectedQty <= 0 ? "disabled" : ""}>-</button>
                            <span class="selected-qty ${selectedQty <= 0 ? "is-zero" : ""}">${selectedQty}</span>
                            <button class="pill-action" data-action="add-estimate-pack-selection" data-pack-id="${escapeHTML(pack.id)}" ${!canAdd ? "disabled" : ""}>+</button>
                          </div>
                          <div class="action-cluster">
                            <button class="pill-action pill-action-edit" data-action="open-edit-pack-modal" data-pack-id="${escapeHTML(pack.id)}">編集</button>
                          </div>
                        </div>
                      </article>
                    `;
                  }).join("")}
                </div>
              ` : `<div class="empty-state compact"><p>セットはまだありません。</p></div>`}
            ` : `
              <div class="estimate-collapsed-note">${projectTotals.packQty} 件を選択中</div>
            `}
          </section>

          <section class="panel section-panel-inner estimate-subsection estimate-panel-extras">
            <div class="section-head">
              <div>
                <h2>追加費用</h2>
              </div>
              <div class="section-head-actions">
                <button class="mini-button" data-action="toggle-estimate-section" data-section="extras">${extrasOpen ? "畳む" : "開く"}</button>
                <button class="primary-button" data-action="create-extra-fee-template">項目を登録</button>
              </div>
            </div>

            ${extrasOpen ? `
              ${state.extraFeeTemplates.length > 0 ? `
                <div class="inventory-grid pack-grid extra-fee-grid">
                  ${state.extraFeeTemplates.map((item) => {
                    const selectedQty = getEstimateSelectedExtraQty(project.id, item.id);
                    return `
                      <article class="inventory-card extra-template-card">
                        <div class="inventory-card-top">
                          <div class="inventory-card-main">
                            <div class="equipment-cell">
                              <span class="manufacturer-chip">FEE</span>
                              <span class="equipment-name">${escapeHTML(item.name)}</span>
                            </div>
                            <div class="inventory-inline-groups">
                              <div class="inline-info">
                                <span class="info-label">区分</span>
                                <span>${escapeHTML(item.category)}</span>
                              </div>
                              <div class="inline-info">
                                <span class="info-label">単価</span>
                                <span class="price-value">${escapeHTML(formatPrice(item.unitPrice))}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                        <div class="inventory-card-bottom">
                          <div class="info-group info-group-wide">
                            <span class="info-label">メモ</span>
                            <p class="note-text">${escapeHTML(item.notes || "-")}</p>
                          </div>
                        </div>
                        <div class="card-actions">
                          <div class="action-cluster action-cluster-main">
                            <button class="pill-action" data-action="remove-estimate-extra-selection-unit" data-template-id="${escapeHTML(item.id)}" ${selectedQty <= 0 ? "disabled" : ""}>-</button>
                            <span class="selected-qty ${selectedQty <= 0 ? "is-zero" : ""}">${selectedQty}</span>
                            <button class="pill-action" data-action="add-estimate-extra-selection" data-template-id="${escapeHTML(item.id)}">+</button>
                          </div>
                          <div class="action-cluster">
                            <button class="pill-action pill-action-edit" data-action="edit-extra-fee-template" data-template-id="${escapeHTML(item.id)}">編集</button>
                          </div>
                        </div>
                      </article>
                    `;
                  }).join("")}
                </div>
              ` : `<div class="empty-state compact"><p>追加費用テンプレートはまだありません。</p></div>`}

            ` : `
              <div class="estimate-collapsed-note">${projectTotals.extraCount} 件を登録中</div>
            `}
          </section>

          <section class="panel section-panel-inner estimate-subsection estimate-panel-external">
            <div class="section-head">
              <div>
                <h2>在庫外・レンタル機材</h2>
              </div>
              <div class="section-head-actions">
                <button class="mini-button" data-action="toggle-estimate-section" data-section="external">${externalOpen ? "畳む" : "開く"}</button>
              </div>
            </div>
            ${externalOpen
              ? renderExternalEquipmentEditor(project, "estimate", { showHeader: false })
              : `<div class="estimate-collapsed-note">${projectTotals.externalCount} 件 / ${projectTotals.externalQty} 点を登録中</div>`}
          </section>

          <div class="toolbar">
            <div class="search-wrap">
              <label class="sr-only" for="search-text">検索</label>
              <input id="search-text" class="text-input" type="text" value="${escapeHTML(state.searchText)}" placeholder="メーカー・機材名・メモ・所有で検索" />
            </div>
          </div>

          ${renderEquipmentFilterPanel(manufacturerOptions, genreOptions, typeOptions, ownershipNames)}

          <div class="muted-row">
            <span>${filtered.length} 件から見積もりへ追加できます</span>
            <span>現在の見積もり: ${escapeHTML(project.name)}</span>
          </div>

          <div class="selection-picker-grid">
            ${filtered.map((item) => {
              const selectedQty = getEstimateSelectedQty(project.id, item.id);
              const requiredQty = getEstimateRequiredQty(project.id, item.id);
              const remainingStock = getEstimateRemainingStock(project.id, item.id);
              const stockClass = remainingStock <= 0 ? "stock-empty" : remainingStock <= 2 ? "stock-low" : "stock-ok";
              return `
                <article class="inventory-card selection-picker-card">
                  <div class="inventory-card-top">
                    <div class="inventory-card-main">
                      <div class="equipment-cell">
                        ${equipmentHeading(item)}
                      </div>
                      <div class="inventory-inline-groups">
                        <div class="inline-info">
                          <span class="info-label">${remainingStock < 0 ? "在庫超過" : "在庫残"}</span>
                          <span class="stock ${stockClass}">${remainingStock < 0 ? `${Math.abs(remainingStock)} 点` : remainingStock}</span>
                          ${remainingStock < 0 ? "" : `<span class="inventory-stock-total">/ ${item.stock}</span>`}
                        </div>
                        <div class="inline-info">
                          <span class="info-label">${item.isNetPrice ? "上代" : "価格"}</span>
                          <span class="price-value">${escapeHTML(formatPrice(item.price))}</span>
                          ${item.isNetPrice ? `<span class="sub-note">下代 ${escapeHTML(formatPrice(item.priceLower))}</span>` : ""}
                        </div>
                        <div class="inline-info">
                          <span class="info-label">見積数</span>
                          <span>${requiredQty}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div class="card-actions">
                    <div class="action-cluster action-cluster-main">
                      <button class="pill-action" data-action="remove-estimate-selection-unit" data-equip-id="${item.id}" ${selectedQty <= 0 ? "disabled" : ""}>-</button>
                      <span class="selected-qty ${selectedQty <= 0 ? "is-zero" : ""}">${selectedQty}</span>
                      <button class="pill-action" data-action="add-estimate-selection" data-equip-id="${item.id}">+</button>
                    </div>
                  </div>
                </article>
              `;
            }).join("")}
          </div>
        </section>
      ` : ""}

    </section>
  `;
}

function renderPackModal() {
  if (!state.showPackModal) {
    return "";
  }

  const isEditing = state.editingPackId !== null;
  const filteredEquipment = getPackFilteredEquipment();
  const manufacturerOptions = [...new Set(state.equipment.map((item) => item.manufacturer).filter(Boolean))].sort(compareText);
  const genreOptions = [...new Set(state.equipment.flatMap((item) => item.genres || []).filter(Boolean))].sort(compareGenres);
  const typeOptions = [...new Set(state.equipment.flatMap((item) => item.types || []).filter(Boolean))].sort(compareText);
  const ownershipOptions = [...new Set(state.equipment.flatMap((item) => item.ownerships.map((entry) => entry.name)).filter(Boolean))].sort(compareText);

  return `
    <div class="modal open">
      <div class="modal-backdrop" data-action="close-pack-modal"></div>
      <div class="modal-card modal-card-wide pack-modal-card" role="dialog" aria-modal="true" aria-labelledby="pack-modal-title">
        <div class="modal-head">
          <div>
            <h2 id="pack-modal-title">${isEditing ? "セットを編集" : "セットを追加"}</h2>
            <p>見積もり内で使うセット商品として、複数の機材を1つにまとめます。</p>
          </div>
          <button class="modal-close" data-action="close-pack-modal" aria-label="閉じる">×</button>
        </div>

        <div data-pack-form>
          <div class="form-grid">
            <div class="field">
              <label for="pack-name">セット名</label>
              <input id="pack-name" class="text-input" type="text" placeholder="例: 無線マイク3本セット" value="${escapeHTML(state.packForm.name)}" />
            </div>
            <div class="field">
              <label for="pack-price">料金（税込）</label>
              <input id="pack-price" class="number-input" type="number" min="0" value="${toPositiveInt(state.packForm.price, 0)}" />
            </div>
            <div class="field field-wide">
              <label for="pack-notes">メモ</label>
              <input id="pack-notes" class="text-input" type="text" placeholder="任意の説明" value="${escapeHTML(state.packForm.notes)}" />
            </div>
          </div>

          <div class="ownership-editor dependency-editor-inline">
            <div class="ownership-editor-head">
              <div>
                <h3>セット内容</h3>
                <p>検索と絞り込みから、セットに含める機材を追加します。</p>
              </div>
            </div>

            <div class="pack-filter-toolbar">
              <div class="search-wrap">
                <label class="sr-only" for="pack-filter-keyword">機材を検索</label>
                <input id="pack-filter-keyword" class="text-input" type="text" value="${escapeHTML(state.packFilterKeyword)}" placeholder="メーカー・機材名・メモ・所有で検索" />
              </div>
              <div class="pack-filter-grid">
                <select id="pack-filter-genre" class="select"><option value="">全ジャンル</option>${genreOptions.map((entry) => `<option value="${escapeHTML(entry)}"${state.packFilterGenre === entry ? " selected" : ""}>${escapeHTML(entry)}</option>`).join("")}</select>
                <select id="pack-filter-type" class="select"><option value="">全種類</option>${typeOptions.map((entry) => `<option value="${escapeHTML(entry)}"${state.packFilterType === entry ? " selected" : ""}>${escapeHTML(entry)}</option>`).join("")}</select>
                <select id="pack-filter-manufacturer" class="select"><option value="">全メーカー</option>${manufacturerOptions.map((entry) => `<option value="${escapeHTML(entry)}"${state.packFilterManufacturer === entry ? " selected" : ""}>${escapeHTML(entry)}</option>`).join("")}</select>
                <select id="pack-filter-ownership" class="select"><option value="">全所有</option>${ownershipOptions.map((entry) => `<option value="${escapeHTML(entry)}"${state.packFilterOwnership === entry ? " selected" : ""}>${escapeHTML(entry)}</option>`).join("")}</select>
                <button class="danger-button" data-action="clear-pack-filters">条件をクリア</button>
              </div>
            </div>

            <div class="pack-equipment-picker">
              ${filteredEquipment.length > 0 ? filteredEquipment.map((item) => {
                const selected = state.packForm.items.find((entry) => entry.equipId === item.id);
                return `
                  <article class="pack-equipment-option ${selected ? "selected" : ""}">
                    <div>${equipmentHeading(item)}<span>${escapeHTML((item.types || []).join(" / ") || "未設定")}</span></div>
                    <button class="${selected ? "ghost-button" : "primary-button"}" data-action="add-pack-equipment" data-equip-id="${item.id}">${selected ? `追加済み ×${selected.qty}` : "追加"}</button>
                  </article>
                `;
              }).join("") : `<p class="sub-note">条件に一致する機材がありません。</p>`}
            </div>

            <div class="pack-selected-items">
              <h4>選択中の機材</h4>
              ${state.packForm.items.filter((entry) => entry.equipId > 0).map((entry) => {
                const item = getEquipment(entry.equipId);
                return `
                  <div class="pack-selected-row" data-pack-item-row data-row-id="${escapeHTML(entry.id)}" data-equip-id="${entry.equipId}">
                    <strong>${escapeHTML(item ? `${item.manufacturer} ${item.name}` : "(不明)")}</strong>
                    <label>数量 <input class="number-input" data-pack-item-qty type="number" min="1" value="${Math.max(1, toPositiveInt(entry.qty, 1))}" /></label>
                    <button class="pill-action pill-action-danger" data-action="remove-pack-item-row" data-row-id="${escapeHTML(entry.id)}">外す</button>
                  </div>
                `;
              }).join("") || `<p class="sub-note">機材はまだ選ばれていません。</p>`}
            </div>
          </div>
        </div>

        <div class="modal-actions">
          ${isEditing ? `<button class="danger-button" data-action="delete-pack-in-modal">削除する</button>` : ""}
          <button class="ghost-button" data-action="close-pack-modal">キャンセル</button>
          <button class="primary-button" data-action="confirm-pack">${isEditing ? "更新する" : "追加する"}</button>
        </div>
      </div>
    </div>
  `;
}

function renderExtraFeeModal() {
  if (!state.showExtraFeeModal) {
    return "";
  }

  const isEditing = state.editingExtraFeeTemplateId !== null;

  return `
    <div class="modal open">
      <div class="modal-backdrop" data-action="close-extra-fee-modal"></div>
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="extra-fee-modal-title">
        <div class="modal-head">
          <div>
            <h2 id="extra-fee-modal-title">${isEditing ? "追加費用項目を編集" : "追加費用項目を登録"}</h2>
            <p>見積もりで繰り返し使う費用項目を登録します。</p>
          </div>
          <button class="modal-close" data-action="close-extra-fee-modal" aria-label="閉じる">×</button>
        </div>

        <div data-extra-fee-form>
          <div class="form-grid">
            <div class="field">
              <label for="extra-fee-name">項目名</label>
              <input id="extra-fee-name" class="text-input" type="text" placeholder="例: 音響オペレーター" value="${escapeHTML(state.extraFeeForm.name)}" />
            </div>
            <div class="field">
              <label for="extra-fee-category">費用区分</label>
              <input id="extra-fee-category" class="text-input" type="text" placeholder="例: 人件費" value="${escapeHTML(state.extraFeeForm.category)}" />
            </div>
            <div class="field">
              <label for="extra-fee-unit-price">単価（税込）</label>
              <input id="extra-fee-unit-price" class="number-input" type="number" min="0" value="${toPositiveInt(state.extraFeeForm.unitPrice, 0)}" />
            </div>
            <div class="field field-wide">
              <label for="extra-fee-notes">メモ</label>
              <input id="extra-fee-notes" class="text-input" type="text" placeholder="任意の説明" value="${escapeHTML(state.extraFeeForm.notes)}" />
            </div>
          </div>
        </div>

        <div class="modal-actions">
          ${isEditing ? `<button class="danger-button" data-action="delete-extra-fee-template-in-modal">削除する</button>` : ""}
          <button class="ghost-button" data-action="close-extra-fee-modal">キャンセル</button>
          <button class="primary-button" data-action="confirm-extra-fee">${isEditing ? "更新する" : "登録する"}</button>
        </div>
      </div>
    </div>
  `;
}

function renderPriceCalcModal() {
  if (!state.showPriceCalcModal || !state.priceCalcProjectId) return "";

  const project = getEstimateProject(state.priceCalcProjectId);
  if (!project) return "";

  const calc = calcProjectPrice(state.priceCalcProjectId, state.priceCalcAdjustments);

  return `
    <div class="modal open">
      <div class="modal-backdrop" data-action="close-price-calc-modal"></div>
      <div class="modal-card modal-card-wide" role="dialog" aria-modal="true" aria-labelledby="price-calc-modal-title">
        <div class="modal-head">
          <div>
            <h2 id="price-calc-modal-title">見積もり計算 - ${escapeHTML(project.name)}</h2>
            <p>機材、セット、追加費用を含めた見積もり金額を確認できます。</p>
          </div>
          <button class="modal-close" data-action="close-price-calc-modal" aria-label="閉じる">×</button>
        </div>

        <div data-price-calc-form>
          <table class="price-table">
            <thead>
              <tr>
                <th>機材</th>
                <th class="price-col">単価</th>
                <th class="price-col">数量</th>
                <th class="price-col">小計</th>
              </tr>
            </thead>
            <tbody>
              ${calc.items.map((entry) => `
                <tr>
                  <td>${escapeHTML(entry.name)}</td>
                  <td class="price-col">${escapeHTML(formatPrice(entry.unitPrice))}</td>
                  <td class="price-col">${entry.qty}</td>
                  <td class="price-col">${escapeHTML(formatPrice(entry.lineTotal))}</td>
                </tr>
              `).join("")}
            </tbody>
            <tfoot>
              <tr class="price-subtotal-row">
                <td colspan="3"><strong>小計</strong></td>
                <td class="price-col"><strong>${escapeHTML(formatPrice(calc.subtotal))}</strong></td>
              </tr>
              ${calc.adjustments.map((adj) => `
                <tr class="price-adjustment-row ${adj.amount < 0 ? "discount" : "surcharge"}">
                  <td colspan="3">${escapeHTML(adj.scopeLabel)} / ${escapeHTML(adj.label || (adj.amount < 0 ? "割引" : "割増"))} (${escapeHTML(adj.type.includes("pct") ? adj.value + "%" : formatPrice(adj.value))})</td>
                  <td class="price-col">${adj.amount < 0 ? "" : "+"}${escapeHTML(formatPrice(Math.abs(adj.amount)))}${adj.amount < 0 ? " 引き" : ""}</td>
                </tr>
              `).join("")}
              <tr class="price-total-row">
                <td colspan="3"><strong>合計</strong></td>
                <td class="price-col"><strong class="price-total-value">${escapeHTML(formatPrice(calc.total))}</strong></td>
              </tr>
            </tfoot>
          </table>

          <div class="price-adjustments-section">
            <h3>割引・割増設定</h3>
            ${state.priceCalcAdjustments.map((adj) => `
              <div class="price-adj-row" data-adj-row data-adj-id="${escapeHTML(adj.id)}">
                <select class="select" data-adj-scope>
                  <option value="project" ${adj.scope === "project" ? "selected" : ""}>全体</option>
                  ${calc.items.map((entry) => `<option value="${escapeHTML(entry.scopeKey)}"${String(adj.scope) === String(entry.scopeKey) ? " selected" : ""}>${escapeHTML(entry.name)}</option>`).join("")}
                </select>
                <select class="select" data-adj-type>
                  <option value="discount-pct" ${adj.type === "discount-pct" ? "selected" : ""}>割引（%）</option>
                  <option value="surcharge-pct" ${adj.type === "surcharge-pct" ? "selected" : ""}>割増（%）</option>
                  <option value="discount-fixed" ${adj.type === "discount-fixed" ? "selected" : ""}>割引（固定額）</option>
                  <option value="surcharge-fixed" ${adj.type === "surcharge-fixed" ? "selected" : ""}>割増（固定額）</option>
                </select>
                <input class="number-input" data-adj-value type="number" min="0" value="${toPositiveInt(adj.value, 0)}" placeholder="値" />
                <input class="text-input" data-adj-label type="text" value="${escapeHTML(adj.label)}" placeholder="ラベル（任意）" />
                <button class="pill-action pill-action-danger" data-action="remove-price-adjustment" data-adj-id="${escapeHTML(adj.id)}">削除</button>
              </div>
            `).join("")}
            <button class="ghost-button" data-action="add-price-adjustment">割引・割増を追加</button>
          </div>
        </div>

        <div class="modal-actions">
          <button class="ghost-button" data-action="export-estimate-pdf" data-project-id="${escapeHTML(project.id)}">見積PDF</button>
          <button class="ghost-button" data-action="close-price-calc-modal">閉じる</button>
        </div>
      </div>
    </div>
  `;
}

function renderEstimateExportModal() {
  if (!state.estimateExportModal) {
    return "";
  }

  const settings = state.estimateExportModal.settings;
  return `
    <div class="modal open">
      <div class="modal-backdrop" data-action="close-estimate-export-modal"></div>
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="estimate-export-modal-title">
        <div class="modal-head">
          <div>
            <h2 id="estimate-export-modal-title">書き出し設定</h2>
          </div>
          <button class="modal-close" data-action="close-estimate-export-modal" aria-label="閉じる">×</button>
        </div>

        <div data-estimate-export-form>
          <div class="ownership-editor">
            <div class="form-grid">
              <label class="field field-checkbox"><input id="estimate-export-show-cost-price" type="checkbox" ${settings.showCostPrice ? "checked" : ""} /> 仕入れ値（下代）も表示する</label>
              <label class="field field-checkbox"><input id="estimate-export-show-stock" type="checkbox" ${settings.showStock ? "checked" : ""} /> 在庫数を表示する</label>
              <label class="field field-checkbox"><input id="estimate-export-ignore-stock-limit" type="checkbox" ${settings.ignoreStockLimit ? "checked" : ""} ${settings.showStock ? "disabled" : ""} /> 数量追加で在庫上限を無視する</label>
              <label class="field field-checkbox"><input id="estimate-export-show-adjustments" type="checkbox" ${settings.showAdjustments ? "checked" : ""} /> 割引・割増設定を表示する</label>
            </div>
          </div>
        </div>

        <div class="modal-actions">
          <button class="ghost-button" data-action="close-estimate-export-modal">キャンセル</button>
          <button class="primary-button" data-action="confirm-estimate-export">JSONを書き出す</button>
        </div>
      </div>
    </div>
  `;
}

function applyPageTitle() {
  const title = state.appSettings?.pageTitle || "機材管理ボード";
  document.title = title;
  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) {
    ogTitle.setAttribute("content", title);
  }
}

function editPageTitle() {
  const currentTitle = state.appSettings?.pageTitle || "機材管理ボード";
  const nextTitle = window.prompt("ページタイトルを入力してください。", currentTitle);
  if (nextTitle === null) {
    return;
  }

  const trimmedTitle = String(nextTitle).trim();
  if (!trimmedTitle) {
    window.alert("ページタイトルを空欄にはできません。");
    return;
  }

  state.appSettings = createAppSettings({
    ...state.appSettings,
    pageTitle: trimmedTitle,
  });
  persistState();
  render();
}

function render() {
  const activeCheckoutCount = state.history
    .filter((item) => !item.returned)
    .reduce((sum, item) => sum + item.qty, 0);
  const selectedCount = getTotalSelectionQty();

  app.innerHTML = `
    <aside class="app-sidebar">
      <div class="sidebar-brand">
        <span class="sidebar-brand-mark">機</span>
        <strong>${escapeHTML(state.appSettings.pageTitle)}</strong>
      </div>
      <nav class="tabs" aria-label="メインナビゲーション">
      <button class="tab-button ${state.tab === "list" ? "active" : ""}" data-action="set-tab" data-tab="list">
        <span class="tab-icon">▤</span><span class="tab-title">機材一覧</span>
      </button>
      <button class="tab-button ${state.tab === "estimate" ? "active" : ""}" data-action="set-tab" data-tab="estimate">
        <span class="tab-icon">□</span><span class="tab-title">見積もり</span>
      </button>
      <button class="tab-button ${state.tab === "selected" ? "active" : ""}" data-action="set-tab" data-tab="selected">
        <span class="tab-icon">✓</span><span class="tab-title">選定</span>
        ${selectedCount > 0 ? `<span class="badge-counter">${selectedCount}</span>` : ""}
      </button>
      <button class="tab-button ${state.tab === "history" ? "active" : ""}" data-action="set-tab" data-tab="history">
        <span class="tab-icon">↔</span><span class="tab-title">持出・返却</span>
        ${activeCheckoutCount > 0 ? `<span class="badge-counter">${activeCheckoutCount}</span>` : ""}
      </button>
      </nav>
      <div class="sidebar-selection-summary">
        <span>現在の選定</span>
        <strong>${selectedCount} 点</strong>
        <button class="ghost-button" data-action="set-tab" data-tab="selected" ${selectedCount > 0 ? "" : "disabled"}>選定を確認</button>
      </div>
    </aside>
    <div class="app-workspace">
      <header class="hero">
        <div class="hero-title-wrap">
          <h1>${escapeHTML(state.appSettings.pageTitle)}</h1>
        </div>
        <div class="hero-actions">
          <p class="sync-status ${getSyncStatusClass()}"><span class="sync-dot"></span>${escapeHTML(getSyncStatusLabel())}</p>
          <div class="hero-corner-actions">
            <button class="mini-button" data-action="export-data">書き出し</button>
            <button class="mini-button" data-action="import-data">読み込み</button>
            <button class="mini-button title-edit-button" data-action="edit-page-title" aria-label="ページタイトルを変更" title="ページタイトルを変更">✏️</button>
          </div>
        </div>
      </header>
      <main class="workspace-content">
        ${state.tab === "list" ? renderList() : ""}
        ${state.tab === "estimate" ? renderEstimates() : ""}
        ${state.tab === "selected" ? renderSelected() : ""}
        ${state.tab === "history" ? renderHistory() : ""}
      </main>
    </div>
    ${renderAddModal()}
    ${renderPackModal()}
    ${renderExtraFeeModal()}
    ${renderCheckoutModal()}
    ${renderProjectModal()}
    ${renderReturnModal()}
    ${renderMediaViewer()}
    ${renderPriceCalcModal()}
    ${renderEstimateExportModal()}
  `;

  applyPageTitle();

  const hasOpenModal = state.showAddModal || state.showPackModal || state.showExtraFeeModal || state.showCheckoutModal || state.showProjectModal || Boolean(state.returnModal) || Boolean(state.mediaViewer) || state.showPriceCalcModal || Boolean(state.estimateExportModal);
  document.documentElement.classList.toggle("modal-open", hasOpenModal);
  document.body.classList.toggle("modal-open", hasOpenModal);

  if (state.showProjectModal) {
    const input = document.getElementById("project-modal-name");
    if (input && document.activeElement !== input) {
      input.focus();
      input.select();
    }
  }
}

app.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");
  if (!target) {
    return;
  }

  switch (target.dataset.action) {
    case "set-tab":
      setTab(target.dataset.tab);
      return;
    case "create-estimate-project":
      createEstimateProjectFromPrompt();
      return;
    case "create-selection-project":
      createSelectionProjectFromPrompt();
      return;
    case "set-active-estimate-project":
      setActiveEstimateProject(target.dataset.projectId);
      return;
    case "set-active-selection-project":
      setActiveSelectionProject(target.dataset.projectId);
      return;
    case "delete-estimate-project":
      deleteEstimateProject(target.dataset.projectId);
      return;
    case "delete-selection-project":
      deleteSelectionProject(target.dataset.projectId);
      return;
    case "clear-filters":
      clearFilters();
      return;
    case "open-add-modal":
      state.editingEquipmentId = null;
      state.addForm = createAddForm();
      state.showAddModal = true;
      render();
      return;
    case "open-pack-modal":
      openPackModal();
      return;
    case "add-pack-equipment":
      addPackEquipment(target.dataset.equipId);
      return;
    case "clear-pack-filters":
      clearPackFilters();
      return;
    case "delete-pack-in-modal":
      if (state.editingPackId) {
        deletePack(state.editingPackId, { closeModal: true });
      }
      return;
    case "close-extra-fee-modal":
      state.showExtraFeeModal = false;
      state.editingExtraFeeTemplateId = null;
      state.extraFeeForm = createExtraFeeForm();
      render();
      refreshRemoteStateIfPending();
      return;
    case "close-project-modal":
      closeProjectModal();
      refreshRemoteStateIfPending();
      return;
    case "close-estimate-export-modal":
      closeEstimateExportModal();
      return;
    case "toggle-estimate-section":
      if (target.dataset.section && Object.prototype.hasOwnProperty.call(state.estimateSectionOpen, target.dataset.section)) {
        state.estimateSectionOpen[target.dataset.section] = !state.estimateSectionOpen[target.dataset.section];
        render();
      }
      return;
    case "toggle-selection-external":
      state.selectionExternalOpen = !state.selectionExternalOpen;
      render();
      return;
    case "edit-page-title":
      editPageTitle();
      return;
    case "export-data":
      exportAppData();
      return;
    case "export-equipment-list-pdf":
      exportEquipmentListPdf();
      return;
    case "export-estimate-pdf":
      exportEstimatePdf(target.dataset.projectId);
      return;
    case "confirm-estimate-export":
      syncEstimateExportSettingsFromDOM();
      state.appSettings = createAppSettings({
        ...state.appSettings,
        estimatePageSettings: state.estimateExportModal?.settings,
      });
      persistState();
      downloadExportDataJson(state.estimateExportModal?.settings);
      closeEstimateExportModal();
      return;
    case "export-selection-pdf":
      exportSelectionPdf(target.dataset.projectId);
      return;
    case "export-checkout-pdf":
      exportCheckoutPdf(target.dataset.projectId);
      return;
    case "export-history-group-pdf":
      exportHistoryGroupPdf(target.dataset.historyIds);
      return;
    case "export-overall-result-pdf":
      exportOverallResultPdf();
      return;
    case "import-data":
      openImportPicker();
      return;
    case "open-edit-modal":
      openEditModal(target.dataset.equipId);
      return;
    case "delete-equipment-in-modal":
      if (state.editingEquipmentId !== null) {
        deleteEquipment(state.editingEquipmentId, { closeModal: true });
      }
      return;
    case "open-edit-pack-modal":
      openPackModal(target.dataset.packId);
      return;
    case "create-extra-fee-template":
      openExtraFeeModal();
      return;
    case "edit-extra-fee-template":
      openExtraFeeModal(target.dataset.templateId);
      return;
    case "delete-extra-fee-template-in-modal":
      if (state.editingExtraFeeTemplateId) {
        deleteExtraFeeTemplate(state.editingExtraFeeTemplateId, { closeModal: true });
      }
      return;
    case "open-image-viewer":
      openMediaViewer("image", target.dataset.equipId);
      return;
    case "open-manual-viewer":
      openMediaViewer("manual", target.dataset.equipId);
      return;
    case "close-media-viewer":
      closeMediaViewer();
      return;
    case "close-return-modal":
      closeReturnModal();
      return;
    case "close-add-modal":
      state.showAddModal = false;
      state.editingEquipmentId = null;
      state.addForm = createAddForm();
      render();
      refreshRemoteStateIfPending();
      return;
    case "close-pack-modal":
      state.showPackModal = false;
      state.editingPackId = null;
      state.packForm = createPackForm();
      render();
      refreshRemoteStateIfPending();
      return;
    case "add-ownership-row":
      addOwnershipRow();
      return;
    case "add-pack-item-row":
      addPackItemRow();
      return;
    case "add-add-form-dependency-rule":
      addAddFormDependencyRule();
      return;
    case "remove-ownership-row":
      removeOwnershipRow(target.dataset.rowId);
      return;
    case "remove-pack-item-row":
      removePackItemRow(target.dataset.rowId);
      return;
    case "remove-add-form-dependency-rule":
      removeAddFormDependencyRule(target.dataset.ruleId);
      return;
    case "add-type-chip":
      addTypeChip();
      return;
    case "add-genre-chip":
      addGenreChip();
      return;
    case "remove-type-chip":
      removeTypeChip(target.dataset.value);
      return;
    case "remove-genre-chip":
      removeGenreChip(target.dataset.value);
      return;
    case "clear-image-attachment":
      clearAttachment("image");
      return;
    case "clear-manual-attachment":
      clearAttachment("manual");
      return;
    case "confirm-add-equipment":
      saveEquipmentFromForm();
      return;
    case "confirm-pack":
      savePackFromForm();
      return;
    case "confirm-extra-fee":
      saveExtraFeeFromForm();
      return;
    case "open-checkout-modal":
      if (!getActiveSelectionProject()) {
        window.alert("先に現場を作成してください。");
        return;
      }
      if (getProjectSelections().length === 0) {
        window.alert("この現場にはまだ機材がありません。");
        return;
      }
      if (getSelectionStockIssues(getActiveSelectionProject()).length > 0) {
        window.alert("在庫不足の機材があるため、持ち出しを確定できません。数量または在庫状況を調整してください。");
        return;
      }
      state.checkoutProjectId = state.activeSelectionProjectId;
      state.checkoutForm = buildDefaultCheckoutForm(getActiveSelectionProject());
      state.showCheckoutModal = true;
      render();
      return;
    case "close-checkout-modal":
      state.showCheckoutModal = false;
      state.checkoutForm = null;
      state.checkoutProjectId = null;
      render();
      refreshRemoteStateIfPending();
      return;
    case "confirm-checkout":
      checkoutFromForm();
      return;
    case "confirm-project-modal":
      confirmProjectModal();
      return;
    case "confirm-return-modal":
      confirmReturnModal();
      return;
    case "convert-estimate-to-selection":
      convertEstimateToSelection(target.dataset.projectId);
      return;
    case "add-estimate-selection":
      addEstimateSelection(target.dataset.equipId);
      return;
    case "remove-estimate-selection-unit":
      removeEstimateSelectionUnit(target.dataset.equipId);
      return;
    case "remove-estimate-selection-all":
      removeEstimateSelectionAll(target.dataset.equipId);
      return;
    case "add-selection":
      addSelection(target.dataset.equipId);
      return;
    case "remove-selection-unit":
      removeSelectionUnit(target.dataset.equipId);
      return;
    case "remove-selection-all":
      removeSelectionAll(target.dataset.equipId);
      return;
    case "add-estimate-pack-selection":
      addEstimatePackSelection(target.dataset.packId);
      return;
    case "remove-estimate-pack-selection-unit":
      removeEstimatePackSelectionUnit(target.dataset.packId);
      return;
    case "remove-estimate-pack-selection-all":
      removeEstimatePackSelectionAll(target.dataset.packId);
      return;
    case "delete-pack":
      deletePack(target.dataset.packId);
      return;
    case "delete-extra-fee-template":
      deleteExtraFeeTemplate(target.dataset.templateId);
      return;
    case "add-estimate-extra-selection":
      addEstimateExtraSelection(target.dataset.templateId);
      return;
    case "remove-estimate-extra-selection-unit":
      removeEstimateExtraSelectionUnit(target.dataset.templateId);
      return;
    case "remove-estimate-extra-selection-all":
      removeEstimateExtraSelectionAll(target.dataset.templateId);
      return;
    case "delete-estimate-extra-item":
      deleteEstimateExtraItem(target.dataset.extraId);
      return;
    case "add-external-equipment":
      addExternalEquipment(target.dataset.context);
      return;
    case "remove-external-equipment":
      removeExternalEquipment(target.dataset.context, target.dataset.externalId);
      return;
    case "reset-estimate-unit-price":
      resetEstimateUnitPrice(target.dataset.priceKind, target.dataset.priceId);
      return;
    case "apply-estimate-unit-price":
      applyEstimateUnitPriceFromDOM(target.dataset.priceKind, target.dataset.priceId);
      return;
    case "return-equipment":
      openReturnModal(target.dataset.historyId);
      return;
    case "return-history-group":
      openReturnModal(target.dataset.historyIds);
      return;
    case "delete-history-group":
      deleteHistoryGroup(target.dataset.historyIds);
      return;
    case "open-price-calc-modal":
      openPriceCalcModal(target.dataset.projectId);
      return;
    case "close-price-calc-modal":
      closePriceCalcModal();
      return;
    case "add-price-adjustment":
      syncPriceAdjustmentsFromDOM();
      addPriceAdjustment();
      return;
    case "remove-price-adjustment":
      syncPriceAdjustmentsFromDOM();
      removePriceAdjustment(target.dataset.adjId);
      return;
    default:
      return;
  }
});

app.addEventListener("input", (event) => {
  if (event.target.id === "pack-filter-keyword") {
    state.packFilterKeyword = event.target.value;
    return;
  }

  if (event.target.id === "search-text") {
    state.searchText = event.target.value;
    render();
    return;
  }

  if (event.target.id === "add-stock") {
    clampAddOwnershipInputs();
    return;
  }

  if (event.target.id === "project-modal-name") {
    state.projectModalName = event.target.value;
    return;
  }

  if (event.target.matches("[data-add-owner-qty]")) {
    const row = event.target.closest("[data-add-ownership-row]");
    clampAddOwnershipInputs(row?.dataset.rowId);
    return;
  }

  if (event.target.matches("[data-checkout-qty]")) {
    const row = event.target.closest("[data-checkout-row]");
    clampCheckoutAllocationInputs(row?.dataset.equipId, row?.dataset.ownerName);
  }

  if (event.target.matches("[data-adj-value]") || event.target.matches("[data-adj-label]")) {
    syncPriceAdjustmentsFromDOM();
    return;
  }

});

app.addEventListener("keydown", (event) => {
  if (event.target.id === "pack-filter-keyword" && event.key === "Enter") {
    event.preventDefault();
    state.packFilterKeyword = event.target.value;
    render();
  }

  if (event.target.id === "add-genre" && event.key === "Enter") {
    event.preventDefault();
    addGenreChip();
  }

  if (event.target.id === "add-type" && event.key === "Enter") {
    event.preventDefault();
    addTypeChip();
  }

  if (event.target.id === "project-modal-name" && event.key === "Enter") {
    event.preventDefault();
    confirmProjectModal();
  }
});

app.addEventListener("change", (event) => {
  if (event.target.matches("[data-estimate-price-kind]")) {
    updateEstimateUnitPrice(event.target.dataset.estimatePriceKind, event.target.dataset.estimatePriceId, event.target.value);
    return;
  }

  if (event.target.matches("[data-external-field]")) {
    updateExternalEquipmentField(
      event.target.dataset.context,
      event.target.dataset.externalId,
      event.target.dataset.externalField,
      event.target.value
    );
    return;
  }

  if (event.target.id === "add-net-price") {
    syncAddFormFromDOM();
    render();
    return;
  }

  if (event.target.id === "estimate-export-show-cost-price" || event.target.id === "estimate-export-show-stock" || event.target.id === "estimate-export-ignore-stock-limit" || event.target.id === "estimate-export-show-adjustments") {
    syncEstimateExportSettingsFromDOM();
    render();
    return;
  }

  if (event.target.id === "add-image-file" && event.target.files?.[0]) {
    syncAddFormFromDOM();
    const file = event.target.files[0];
    readFileAsDataURL(file).then((dataUrl) => {
      state.addForm.imageFileData = dataUrl;
      state.addForm.imageFileName = file.name;
      render();
    }).catch(() => {
      window.alert("画像ファイルの読み込みに失敗しました。");
    });
    return;
  }

  if (event.target.id === "add-manual-file" && event.target.files?.[0]) {
    syncAddFormFromDOM();
    const file = event.target.files[0];
    readFileAsDataURL(file).then((dataUrl) => {
      state.addForm.manualFileData = dataUrl;
      state.addForm.manualFileName = file.name;
      render();
    }).catch(() => {
      window.alert("説明書ファイルの読み込みに失敗しました。");
    });
    return;
  }

  if (event.target.id === "import-data-file" && event.target.files?.[0]) {
    importAppData(event.target.files[0]).finally(() => {
      event.target.value = "";
    });
    return;
  }

  switch (event.target.id) {
    case "pack-filter-keyword":
      state.packFilterKeyword = event.target.value;
      render();
      return;
    case "pack-filter-manufacturer":
      state.packFilterManufacturer = event.target.value;
      render();
      return;
    case "pack-filter-genre":
      state.packFilterGenre = event.target.value;
      render();
      return;
    case "pack-filter-type":
      state.packFilterType = event.target.value;
      render();
      return;
    case "pack-filter-ownership":
      state.packFilterOwnership = event.target.value;
      render();
      return;
    case "filter-manufacturer":
      state.filterManufacturer = event.target.value;
      render();
      return;
    case "filter-genre":
      state.filterGenre = event.target.value;
      render();
      return;
    case "filter-type":
      state.filterType = event.target.value;
      render();
      return;
    case "filter-ownership":
      state.filterOwnership = event.target.value;
      render();
      return;
    case "equipment-sort":
      state.equipmentSort = event.target.value;
      render();
      return;
    case "equipment-sort-direction":
      state.equipmentSortDirection = event.target.value === "desc" ? "desc" : "asc";
      render();
      return;
    default:
      break;
  }

  if (event.target.matches("[data-adj-type]") || event.target.matches("[data-adj-scope]") || event.target.matches("[data-adj-value]") || event.target.matches("[data-adj-label]")) {
    syncPriceAdjustmentsFromDOM();
    render();
  }
});

window.addEventListener("focus", () => {
  if (isRemoteStoreEnabled()) {
    refreshRemoteState({ silent: true });
  }
});

writeLocalCache();
render();

if (isRemoteStoreEnabled()) {
  refreshRemoteState({ force: true }).finally(() => {
    startRemotePolling();
  });
}
