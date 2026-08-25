"use strict";

const $ = (s, root = document) => root.querySelector(s);
const dropzone = $("#dropzone");
const fileInput = $("#fileInput");
const chooseBtn = $("#chooseBtn");
const queueEl = $("#queue");
const queueMeta = $("#queueMeta");
const clearBtn = $("#clearBtn");
const convertAllBtn = $("#convertAllBtn");
const engineBadge = $("#engineBadge");
const langToggle = $("#langToggle");
const template = $("#itemTemplate");
const items = [];

const I18N = {
  zh: {
    pageTitle: "FmtHive · 格式蜂巢",
    metaDescription: "FmtHive（格式蜂巢）— 基于 FlyingMouse Format 引擎的网页文件格式转换工具",
    brandSubtitle: "格式蜂巢 · 在线格式转换",
    engineChecking: "正在检测转换引擎…",
    engineReady: "引擎就绪 · {port}",
    engineUnavailable: "转换引擎不可用",
    eyebrow: "FILE CONVERSION, SIMPLIFIED",
    heroLine1: "上传文件，选择格式，",
    heroLine2: "转换完成即可下载。",
    heroSub: "文件在你的服务器上完成处理。可转换目标由 FlyingMouse Format 引擎动态判断，FmtHive 负责提供简洁的 Web 使用体验。",
    chooseFileAria: "选择文件",
    dropTitle: "拖文件到这里",
    dropSub: "或点击选择文件 · 支持批量加入队列",
    chooseFile: "选择文件",
    queueTitle: "转换队列",
    queueEmptyMeta: "尚未添加文件",
    queueMeta: "{count} 个文件 · {size}",
    clearQueue: "清空队列",
    convertAll: "开始全部转换",
    queueEmpty: "把文件拖进上方区域开始。",
    featureEngineTitle: "原生转换能力",
    featureEngineText: "图片、文档、表格、演示文稿、PDF、普通音视频和 OCR 等均由 FlyingMouse Format 引擎处理。",
    featureStorageTitle: "统一存储",
    featureStorageText: "上传、结果、缓存、临时文件和日志全部位于站点 <code>storage/</code>。",
    featurePrivacyTitle: "部署在你的服务器",
    featurePrivacyText: "FmtHive 仅提供网页访问层，文件转换在你部署的服务器上执行。",
    poweredBy: "转换引擎鸣谢：",
    originalAuthor: "原作者：牢蜂（LaoFeng）",
    licenseNotice: "FmtHive 保留并遵循 FlyingMouse Format 的原作者署名与许可要求。仅供个人免费、非商业使用，禁止商业售卖、转卖、收费服务或套壳换皮。",
    remove: "移除",
    convertTo: "转换为",
    loading: "读取中…",
    noTargets: "无可用格式",
    targetsUnavailable: "未识别到可转换目标",
    targetsLoaded: "{ext} · 引擎返回 {count} 个目标",
    loadFailed: "读取失败",
    videoCodec: "视频编码",
    pdfAction: "PDF 操作",
    pdfSplit: "拆分",
    pdfEncrypt: "加密",
    pdfDecrypt: "解密",
    convert: "转换",
    waiting: "等待转换",
    uploading: "正在上传…",
    converting: "服务器正在转换…",
    completed: "转换完成",
    download: "下载 {name}",
    resultFallback: "转换结果",
    failedHttp: "转换失败（HTTP {status}）",
    networkError: "网络或服务器连接失败",
    genericFile: "文件"
  },
  en: {
    pageTitle: "FmtHive · File Format Converter",
    metaDescription: "FmtHive — a web-based file format converter powered by the FlyingMouse Format engine",
    brandSubtitle: "File Format Converter",
    engineChecking: "Checking conversion engine…",
    engineReady: "Engine ready · {port}",
    engineUnavailable: "Conversion engine unavailable",
    eyebrow: "FILE CONVERSION, SIMPLIFIED",
    heroLine1: "Upload a file, choose a format,",
    heroLine2: "then download the result.",
    heroSub: "Files are processed on your own server. Available target formats are determined dynamically by the FlyingMouse Format engine, while FmtHive provides the web experience.",
    chooseFileAria: "Choose files",
    dropTitle: "Drop files here",
    dropSub: "or click to choose files · batch queue supported",
    chooseFile: "Choose files",
    queueTitle: "Conversion queue",
    queueEmptyMeta: "No files added yet",
    queueMeta: "{count} file(s) · {size}",
    clearQueue: "Clear queue",
    convertAll: "Convert all",
    queueEmpty: "Drop files above to get started.",
    featureEngineTitle: "Native conversion engine",
    featureEngineText: "Images, documents, spreadsheets, presentations, PDFs, standard audio/video formats and OCR are handled by the FlyingMouse Format engine.",
    featureStorageTitle: "Unified storage",
    featureStorageText: "Uploads, results, cache, temporary files and application logs are stored under <code>storage/</code>.",
    featurePrivacyTitle: "Runs on your server",
    featurePrivacyText: "FmtHive provides the web layer while file conversion runs on the server you deploy.",
    poweredBy: "Conversion engine credits: ",
    originalAuthor: "Original author: LaoFeng",
    licenseNotice: "FmtHive preserves and follows the attribution and license requirements of FlyingMouse Format. Personal, free and non-commercial use only; commercial resale, paid services and rebranding for resale are prohibited.",
    remove: "Remove",
    convertTo: "Convert to",
    loading: "Loading…",
    noTargets: "No formats available",
    targetsUnavailable: "No supported conversion target detected",
    targetsLoaded: "{ext} · {count} target(s) from engine",
    loadFailed: "Failed to load",
    videoCodec: "Video codec",
    pdfAction: "PDF action",
    pdfSplit: "Split",
    pdfEncrypt: "Encrypt",
    pdfDecrypt: "Decrypt",
    convert: "Convert",
    waiting: "Waiting",
    uploading: "Uploading…",
    converting: "Converting on server…",
    completed: "Conversion complete",
    download: "Download {name}",
    resultFallback: "converted file",
    failedHttp: "Conversion failed (HTTP {status})",
    networkError: "Network or server connection failed",
    genericFile: "File"
  }
};

let language = (() => {
  try {
    const saved = localStorage.getItem("fmthive-language");
    if (saved === "zh" || saved === "en") return saved;
  } catch { /* storage may be unavailable */ }
  return /^zh\b/i.test(navigator.language || "") ? "zh" : "en";
})();
let engineState = { ok: null, port: null, error: "" };

function t(key, vars = {}) {
  let text = I18N[language][key] ?? I18N.zh[key] ?? key;
  for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value));
  return text;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function applyLanguage() {
  document.documentElement.lang = language === "zh" ? "zh-CN" : "en";
  document.title = t("pageTitle");
  const description = document.querySelector('meta[name="description"]');
  if (description) description.content = t("metaDescription");

  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  document.querySelectorAll("[data-i18n-title]").forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });

  langToggle.textContent = language === "zh" ? "EN" : "中文";
  langToggle.title = language === "zh" ? "Switch to English" : "切换到中文";
  updateEngineBadge();
  updateMeta();
  refreshDynamicItemText();
}

function formatBytes(n) {
  if (!Number.isFinite(n)) return "";
  const units = ["B", "KB", "MB", "GB"];
  let v = n, i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(i ? 1 : 0)} ${units[i]}`;
}

function ext(name) {
  const m = String(name || "").toLowerCase().match(/\.([^.]+)$/);
  return m ? m[1] : "";
}

function updateMeta() {
  queueMeta.textContent = items.length
    ? t("queueMeta", { count: items.length, size: formatBytes(items.reduce((a, x) => a + x.file.size, 0)) })
    : t("queueEmptyMeta");
  convertAllBtn.disabled = !items.length;
  clearBtn.disabled = !items.length;
}

function updateEngineBadge() {
  if (engineState.ok === true) {
    engineBadge.textContent = t("engineReady", { port: engineState.port });
    engineBadge.className = "badge good";
    engineBadge.title = "FlyingMouse Format";
  } else if (engineState.ok === false) {
    engineBadge.textContent = t("engineUnavailable");
    engineBadge.className = "badge bad";
    engineBadge.title = engineState.error || "";
  } else {
    engineBadge.textContent = t("engineChecking");
    engineBadge.className = "badge pending";
  }
}

async function apiJson(url, options) {
  const r = await fetch(url, options);
  let data = {};
  try { data = await r.json(); } catch { data = {}; }
  if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
  return data;
}

async function detectEngine() {
  try {
    const health = await apiJson("/healthz");
    engineState = { ok: true, port: health.enginePort, error: "" };
  } catch (e) {
    engineState = { ok: false, port: null, error: e.message };
  }
  updateEngineBadge();
}

function advancedVisibility(item) {
  const source = ext(item.file.name);
  const target = item.target.value;
  item.codecWrap.classList.toggle("hidden", !["mp4", "mov", "mkv"].includes(target));
  item.pdfWrap.classList.toggle("hidden", !(source === "pdf" && target === "pdf"));
}

function setStatus(item, keyOrText, pct, error = false, vars = {}, translate = true) {
  item.statusKey = translate ? keyOrText : null;
  item.statusVars = vars;
  item.statusRaw = translate ? "" : keyOrText;
  item.status.textContent = translate ? t(keyOrText, vars) : keyOrText;
  item.pct.textContent = pct ? `${Math.round(pct)}%` : "";
  item.bar.style.width = `${Math.max(0, Math.min(100, pct || 0))}%`;
  item.status.style.color = error ? "var(--bad)" : "";
}

function refreshDynamicItemText() {
  for (const item of items) {
    if (item.statusKey) item.status.textContent = t(item.statusKey, item.statusVars || {});
    if (item.resultState?.type === "download") {
      const name = item.resultState.name;
      item.result.innerHTML = `<a href="${encodeURI(item.resultState.url)}">${escapeHtml(t("download", { name }))}</a>`;
    } else if (item.resultState?.type === "error" && item.resultState.key) {
      item.result.textContent = t(item.resultState.key, item.resultState.vars || {});
    }
  }
  if (!items.length) queueEl.innerHTML = `<div class="empty">${escapeHtml(t("queueEmpty"))}</div>`;
}

async function loadTargets(item) {
  const extension = ext(item.file.name);
  try {
    const data = await apiJson("/api/targets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ extension })
    });
    item.target.replaceChildren();
    const targets = Array.isArray(data.targets) ? data.targets : [];
    if (!targets.length) {
      item.target.append(new Option(t("noTargets"), ""));
      item.convertBtn.disabled = true;
      setStatus(item, "targetsUnavailable", 0);
      return;
    }
    for (const target of targets) item.target.append(new Option(target.toUpperCase(), target));
    item.category = data.category || "";
    item.convertBtn.disabled = false;
    setStatus(item, "targetsLoaded", 0, false, { ext: extension ? extension.toUpperCase() : t("genericFile"), count: targets.length });
    advancedVisibility(item);
  } catch (e) {
    item.target.replaceChildren(new Option(t("loadFailed"), ""));
    item.convertBtn.disabled = true;
    setStatus(item, e.message, 0, true, {}, false);
  }
}

function addFiles(fileList) {
  const files = [...fileList];
  if (!files.length) return;
  if (!items.length) queueEl.replaceChildren();
  for (const file of files) {
    const node = template.content.firstElementChild.cloneNode(true);
    const item = {
      file, node,
      target: $(".target", node), codec: $(".codec", node), codecWrap: $(".codecWrap", node),
      pdfAction: $(".pdfAction", node), pdfWrap: $(".pdfWrap", node),
      convertBtn: $(".convertOne", node), status: $(".status", node), pct: $(".pct", node),
      bar: $(".progress i", node), result: $(".result", node), busy: false,
      statusKey: "waiting", statusVars: {}, statusRaw: "", resultState: null
    };
    $(".fileName", node).textContent = file.name;
    $(".fileSize", node).textContent = formatBytes(file.size);
    $(".fileIcon", node).textContent = (ext(file.name) || "FILE").slice(0, 5).toUpperCase();
    $(".removeBtn", node).addEventListener("click", () => {
      if (item.busy) return;
      const index = items.indexOf(item);
      if (index >= 0) items.splice(index, 1);
      node.remove();
      if (!items.length) queueEl.innerHTML = `<div class="empty">${escapeHtml(t("queueEmpty"))}</div>`;
      updateMeta();
    });
    item.target.addEventListener("change", () => advancedVisibility(item));
    item.convertBtn.addEventListener("click", () => convertItem(item));
    items.push(item);
    queueEl.append(node);
    applyLanguage();
    loadTargets(item);
  }
  updateMeta();
}

function convertItem(item) {
  if (item.busy || !item.target.value) return Promise.resolve();
  item.busy = true;
  item.convertBtn.disabled = true;
  item.result.classList.add("hidden");
  item.resultState = null;
  setStatus(item, "uploading", 1);

  const form = new FormData();
  form.append("file", item.file, item.file.name);
  form.append("targetFormat", item.target.value);
  if (["mp4", "mov", "mkv"].includes(item.target.value)) form.append("videoCodec", item.codec.value);
  if (ext(item.file.name) === "pdf" && item.target.value === "pdf") form.append("pdfAction", item.pdfAction.value);

  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/convert");
    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable) return;
      const p = Math.max(2, Math.min(70, (e.loaded / e.total) * 70));
      setStatus(item, "uploading", p);
    };
    xhr.upload.onload = () => setStatus(item, "converting", 75);
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText || "{}"); } catch { data = {}; }
      if (xhr.status >= 200 && xhr.status < 300 && data.ok !== false && data.downloadUrl) {
        const name = String(data.fileName || t("resultFallback")).replace(/[<>]/g, "");
        setStatus(item, "completed", 100);
        item.result.className = "result";
        item.resultState = { type: "download", url: data.downloadUrl, name };
        item.result.innerHTML = `<a href="${encodeURI(data.downloadUrl)}">${escapeHtml(t("download", { name }))}</a>`;
      } else {
        const backendMessage = data.error ? String(data.error) : "";
        item.result.className = "result error";
        if (backendMessage) {
          setStatus(item, backendMessage, 0, true, {}, false);
          item.result.textContent = backendMessage;
          item.resultState = { type: "error", raw: backendMessage };
        } else {
          const vars = { status: xhr.status };
          setStatus(item, "failedHttp", 0, true, vars);
          item.result.textContent = t("failedHttp", vars);
          item.resultState = { type: "error", key: "failedHttp", vars };
        }
      }
      item.result.classList.remove("hidden");
      item.busy = false;
      item.convertBtn.disabled = false;
      resolve();
    };
    xhr.onerror = () => {
      setStatus(item, "networkError", 0, true);
      item.result.className = "result error";
      item.result.textContent = t("networkError");
      item.resultState = { type: "error", key: "networkError", vars: {} };
      item.result.classList.remove("hidden");
      item.busy = false;
      item.convertBtn.disabled = false;
      resolve();
    };
    xhr.send(form);
  });
}

langToggle.addEventListener("click", () => {
  language = language === "zh" ? "en" : "zh";
  try { localStorage.setItem("fmthive-language", language); } catch { /* ignore */ }
  applyLanguage();
});
chooseBtn.addEventListener("click", (e) => { e.stopPropagation(); fileInput.click(); });
dropzone.addEventListener("click", () => fileInput.click());
dropzone.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") fileInput.click(); });
fileInput.addEventListener("change", () => { addFiles(fileInput.files); fileInput.value = ""; });
for (const type of ["dragenter", "dragover"]) dropzone.addEventListener(type, (e) => { e.preventDefault(); dropzone.classList.add("drag"); });
for (const type of ["dragleave", "drop"]) dropzone.addEventListener(type, (e) => { e.preventDefault(); dropzone.classList.remove("drag"); });
dropzone.addEventListener("drop", (e) => addFiles(e.dataTransfer.files));
clearBtn.addEventListener("click", () => {
  if (items.some((x) => x.busy)) return;
  items.length = 0;
  queueEl.innerHTML = `<div class="empty">${escapeHtml(t("queueEmpty"))}</div>`;
  updateMeta();
});
convertAllBtn.addEventListener("click", async () => {
  convertAllBtn.disabled = true;
  for (const item of items) await convertItem(item);
  convertAllBtn.disabled = false;
});

applyLanguage();
updateMeta();
detectEngine();
