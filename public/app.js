import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  doc,
  updateDoc,
  increment,
  onSnapshot,
  Timestamp,
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const CATEGORIES = [
  "전체",
  "종합 플랫폼",
  "매칭/알고리즘",
  "현장 운영/타이머",
  "참가자 신청/프로필",
  "피드백/결과 리포트",
  "기타",
];

const LIKED_STORAGE_KEY = "pnu_rotation_archive_liked_ids";

const galleryGrid = document.getElementById("galleryGrid");
const categoryBar = document.getElementById("categoryBar");
const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const projectCount = document.getElementById("projectCount");
const loadingState = document.getElementById("loadingState");
const emptyState = document.getElementById("emptyState");
const emptyTitle = document.getElementById("emptyTitle");
const emptyDesc = document.getElementById("emptyDesc");
const errorState = document.getElementById("errorState");
const errorDesc = document.getElementById("errorDesc");

const uploadModal = document.getElementById("uploadModal");
const uploadForm = document.getElementById("uploadForm");
const formError = document.getElementById("formError");
const submitUploadBtn = document.getElementById("submitUploadBtn");
const descCount = document.getElementById("descCount");
const fieldDescription = document.getElementById("fieldDescription");

const agentHelpModal = document.getElementById("agentHelpModal");
const agentPromptText = document.getElementById("agentPromptText");
const llmsUrlLink = document.getElementById("llmsUrlLink");

const previewModal = document.getElementById("previewModal");
const previewTitle = document.getElementById("previewTitle");
const previewSubtitle = document.getElementById("previewSubtitle");
const previewOpenLink = document.getElementById("previewOpenLink");
const previewIframe = document.getElementById("previewIframe");
const previewVideoContainer = document.getElementById("previewVideoContainer");
const previewStage = document.getElementById("previewStage");
const modeSiteBtn = document.getElementById("modeSiteBtn");
const modeVideoBtn = document.getElementById("modeVideoBtn");
const viewportToggleGroup = document.getElementById("viewportToggleGroup");

const toastEl = document.getElementById("toast");

let allItems = [];
let selectedCategory = "전체";
let searchQuery = "";
let sortBy = "newest";
let toastTimer = null;
let currentPreviewItem = null;

function getLikedSet() {
  try {
    const raw = localStorage.getItem(LIKED_STORAGE_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function markLiked(id) {
  const liked = getLikedSet();
  liked.add(id);
  try {
    localStorage.setItem(LIKED_STORAGE_KEY, JSON.stringify([...liked]));
  } catch {
    // ignore storage errors
  }
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove("hidden");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.add("hidden");
  }, 2400);
}

function getLlmsUrl() {
  return new URL("./llms.txt", window.location.href).href;
}

function getAgentPrompt() {
  return `${getLlmsUrl()} 문서를 읽고, 부산대 인공지능 창업 수업에서 만든 내 로테이션 소개팅 웹 서비스를 아카이브에 등록해줘.\n\n1. 바로 올리지 말고 먼저 그릴미(인터뷰) 방식으로 배포된 페이지 주소(url), GitHub 저장소 주소(githubUrl), 팀명/이름(author), 서비스명(title), 핵심 차별점 설명, 중점 분야(category)를 나한테 질문해서 확정해줘.\n2. 확정되면 로테이션 소개팅 핵심 사용 흐름(신청/프로필, 라운드 매칭·타이머, 호감도 선택 등)을 10~20초 데모 영상으로 직접 녹화해서 GitHub 저장소 demo/ 폴더에 올리고 demoVideoUrl로 연결해줘.\n3. 최종 제출 내용을 한 번 요약해서 확인받은 뒤 등록해줘.`;
}

function openModal(modal) {
  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closeModal(modal) {
  modal.classList.add("hidden");
  if (modal === previewModal) {
    previewIframe.src = "about:blank";
    previewVideoContainer.innerHTML = "";
    currentPreviewItem = null;
  }
  const anyOpen = [uploadModal, agentHelpModal, previewModal].some(
    (m) => !m.classList.contains("hidden")
  );
  if (!anyOpen) document.body.style.overflow = "";
}

function getHostname(urlStr) {
  try {
    const u = new URL(urlStr);
    const path = u.pathname && u.pathname !== "/" ? u.pathname.replace(/\/$/, "") : "";
    return u.hostname.replace(/^www\./, "") + path;
  } catch {
    return urlStr;
  }
}

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function toMillis(createdAt) {
  if (!createdAt) return 0;
  if (typeof createdAt.toMillis === "function") return createdAt.toMillis();
  if (typeof createdAt.seconds === "number") return createdAt.seconds * 1000;
  const parsed = Date.parse(createdAt);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function formatDate(createdAt) {
  const ms = toMillis(createdAt);
  if (!ms) return "";
  const d = new Date(ms);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}.${mm}.${dd}`;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderCategories() {
  categoryBar.innerHTML = "";
  for (const cat of CATEGORIES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cat-chip" + (cat === selectedCategory ? " active" : "");
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(cat === selectedCategory));
    const count =
      cat === "전체"
        ? allItems.length
        : allItems.filter((item) => item.category === cat).length;
    btn.textContent = count > 0 ? `${cat} (${count})` : cat;
    btn.addEventListener("click", () => {
      selectedCategory = cat;
      renderCategories();
      renderGallery();
    });
    categoryBar.appendChild(btn);
  }
}

function getFilteredItems() {
  const q = searchQuery.trim().toLowerCase();
  const filtered = allItems.filter((item) => {
    if (selectedCategory !== "전체" && item.category !== selectedCategory) {
      return false;
    }
    if (!q) return true;
    const tagsStr = Array.isArray(item.tags) ? item.tags.join(" ") : "";
    const haystack = [item.title, item.author, item.description, item.category, tagsStr]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  return filtered.sort((a, b) => {
    if (sortBy === "likes") {
      return (b.likes || 0) - (a.likes || 0) || toMillis(b.createdAt) - toMillis(a.createdAt);
    }
    if (sortBy === "title") {
      return String(a.title || "").localeCompare(String(b.title || ""), "ko");
    }
    return toMillis(b.createdAt) - toMillis(a.createdAt);
  });
}

function createEditorialPlaceholder(item) {
  const wrap = document.createElement("div");
  wrap.className = "thumb-editorial";
  wrap.innerHTML = `
    <div class="thumb-url-bar">${escapeHtml(getHostname(item.url))}</div>
    <div class="thumb-editorial-title">${escapeHtml(item.title)}</div>
    <div class="thumb-editorial-foot">
      <span>${escapeHtml(item.author)}</span>
      <span>${escapeHtml(formatDate(item.createdAt))}</span>
    </div>
  `;
  return wrap;
}

function buildCard(item, index, likedSet) {
  const card = document.createElement("article");
  card.className = "card";

  const hasVideo = Boolean(item.demoVideoUrl && isValidHttpUrl(item.demoVideoUrl));
  const numLabel = String(index + 1).padStart(2, "0");

  // Top metadata strip
  const metaTop = document.createElement("div");
  metaTop.className = "card-meta-top";
  const flags = [
    hasVideo ? '<span class="flag flag-video">DEMO VIDEO</span>' : "",
    item.submittedByAgent ? '<span class="flag">AGENT</span>' : "",
  ]
    .filter(Boolean)
    .join("");
  metaTop.innerHTML = `
    <div class="card-index-cat">
      <span class="card-num">NO.${numLabel}</span>
      <span class="card-cat">${escapeHtml(item.category || "기타")}</span>
    </div>
    <div class="card-flags">${flags}</div>
  `;
  card.appendChild(metaTop);

  // Thumbnail / editorial index cover
  const thumb = document.createElement("div");
  thumb.className = "card-thumb";
  thumb.title = "미리보기 열기";
  thumb.addEventListener("click", () => openPreview(item, hasVideo ? "video" : "site"));

  if (item.thumbnailUrl && isValidHttpUrl(item.thumbnailUrl)) {
    const img = document.createElement("img");
    img.src = item.thumbnailUrl;
    img.alt = `${item.title} 대표 화면`;
    img.loading = "lazy";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => {
      img.replaceWith(createEditorialPlaceholder(item));
    });
    thumb.appendChild(img);
  } else {
    thumb.appendChild(createEditorialPlaceholder(item));
  }
  card.appendChild(thumb);

  // Body
  const body = document.createElement("div");
  body.className = "card-body";
  body.innerHTML = `
    <h3 class="card-title">${escapeHtml(item.title)}</h3>
    <div class="card-author">${escapeHtml(item.author)}</div>
    <p class="card-desc">${escapeHtml(item.description)}</p>
  `;

  if (Array.isArray(item.tags) && item.tags.length > 0) {
    const tagList = document.createElement("div");
    tagList.className = "tag-list";
    for (const tag of item.tags.slice(0, 8)) {
      const span = document.createElement("span");
      span.className = "tag-pill";
      span.textContent = tag;
      tagList.appendChild(span);
    }
    body.appendChild(tagList);
  }
  card.appendChild(body);

  // Footer
  const footer = document.createElement("div");
  footer.className = "card-footer";

  const isLiked = likedSet.has(item.id);
  const likeBtn = document.createElement("button");
  likeBtn.type = "button";
  likeBtn.className = "like-btn" + (isLiked ? " liked" : "");
  likeBtn.disabled = isLiked;
  likeBtn.setAttribute("aria-label", `${item.title} 추천`);
  likeBtn.innerHTML = `<span>추천</span><span>${item.likes || 0}</span>`;
  likeBtn.addEventListener("click", () => handleLike(item, likeBtn));

  const links = document.createElement("div");
  links.className = "card-links";

  if (item.githubUrl && isValidHttpUrl(item.githubUrl)) {
    const ghLink = document.createElement("a");
    ghLink.className = "card-action-btn";
    ghLink.href = item.githubUrl;
    ghLink.target = "_blank";
    ghLink.rel = "noopener noreferrer";
    ghLink.textContent = "GitHub";
    links.appendChild(ghLink);
  }

  if (hasVideo) {
    const videoBtn = document.createElement("button");
    videoBtn.type = "button";
    videoBtn.className = "card-action-btn";
    videoBtn.textContent = "영상";
    videoBtn.addEventListener("click", () => openPreview(item, "video"));
    links.appendChild(videoBtn);
  }

  const previewBtn = document.createElement("button");
  previewBtn.type = "button";
  previewBtn.className = "card-action-btn";
  previewBtn.textContent = "미리보기";
  previewBtn.addEventListener("click", () => openPreview(item, "site"));
  links.appendChild(previewBtn);

  const openLink = document.createElement("a");
  openLink.className = "card-action-btn card-action-primary";
  openLink.href = isValidHttpUrl(item.url) ? item.url : "#";
  openLink.target = "_blank";
  openLink.rel = "noopener noreferrer";
  openLink.textContent = "열기 ↗";
  links.appendChild(openLink);

  footer.appendChild(likeBtn);
  footer.appendChild(links);
  card.appendChild(footer);

  return card;
}

function renderGallery() {
  const items = getFilteredItems();
  projectCount.textContent = String(allItems.length);
  galleryGrid.innerHTML = "";

  if (items.length === 0) {
    emptyState.classList.remove("hidden");
    if (allItems.length === 0) {
      emptyTitle.textContent = "등록된 프로젝트가 없습니다";
      emptyDesc.textContent =
        "웹에서 직접 등록하거나 코딩 에이전트에 llms.txt 프롬프트를 전달해 첫 프로젝트를 제출해 주세요.";
    } else {
      emptyTitle.textContent = "조건에 일치하는 프로젝트가 없습니다";
      emptyDesc.textContent = "검색어나 중점 분야 필터를 변경해 보세요.";
    }
    return;
  }

  emptyState.classList.add("hidden");
  const likedSet = getLikedSet();
  const frag = document.createDocumentFragment();
  items.forEach((item, idx) => {
    frag.appendChild(buildCard(item, idx, likedSet));
  });
  galleryGrid.appendChild(frag);
}

function getYouTubeEmbedUrl(urlStr) {
  try {
    const u = new URL(urlStr);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace("/", "");
      return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}` : null;
    }
    if (u.hostname.includes("youtube.com")) {
      const id = u.searchParams.get("v");
      if (id) return `https://www.youtube.com/embed/${encodeURIComponent(id)}`;
      const parts = u.pathname.split("/").filter(Boolean);
      const embedIdx = parts.indexOf("embed");
      if (embedIdx !== -1 && parts[embedIdx + 1]) {
        return `https://www.youtube.com/embed/${encodeURIComponent(parts[embedIdx + 1])}`;
      }
      const shortsIdx = parts.indexOf("shorts");
      if (shortsIdx !== -1 && parts[shortsIdx + 1]) {
        return `https://www.youtube.com/embed/${encodeURIComponent(parts[shortsIdx + 1])}`;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function renderDemoVideo(videoUrl) {
  previewVideoContainer.innerHTML = "";
  if (!isValidHttpUrl(videoUrl)) return;

  const cleanPath = videoUrl.split("?")[0].split("#")[0].toLowerCase();
  const ytEmbed = getYouTubeEmbedUrl(videoUrl);

  if (ytEmbed) {
    const iframe = document.createElement("iframe");
    iframe.src = ytEmbed;
    iframe.title = "데모 영상";
    iframe.allow =
      "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
    iframe.allowFullscreen = true;
    previewVideoContainer.appendChild(iframe);
  } else if (/\.(mp4|webm|mov|ogg)$/.test(cleanPath)) {
    const video = document.createElement("video");
    video.src = videoUrl;
    video.controls = true;
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";
    previewVideoContainer.appendChild(video);
  } else if (/\.(gif|webp)$/.test(cleanPath)) {
    const img = document.createElement("img");
    img.src = videoUrl;
    img.alt = "데모 화면";
    previewVideoContainer.appendChild(img);
  } else {
    const wrap = document.createElement("div");
    wrap.className = "video-fallback";
    wrap.innerHTML = `
      <p>외부 플레이어 링크입니다. 새 탭에서 확인해 주세요.</p>
      <a class="btn btn-solid" href="${escapeHtml(videoUrl)}" target="_blank" rel="noopener noreferrer">데모 영상 열기 ↗</a>
    `;
    previewVideoContainer.appendChild(wrap);
  }
}

function setPreviewMode(mode) {
  if (!currentPreviewItem) return;
  const isVideo = mode === "video" && isValidHttpUrl(currentPreviewItem.demoVideoUrl || "");
  modeSiteBtn.classList.toggle("active", !isVideo);
  modeVideoBtn.classList.toggle("active", isVideo);
  viewportToggleGroup.classList.toggle("hidden", isVideo);
  previewStage.classList.toggle(
    "mobile",
    !isVideo && document.querySelector("[data-viewport='mobile']")?.classList.contains("active")
  );

  if (isVideo) {
    previewIframe.classList.add("hidden");
    previewIframe.src = "about:blank";
    previewVideoContainer.classList.remove("hidden");
    previewOpenLink.href = currentPreviewItem.demoVideoUrl;
    renderDemoVideo(currentPreviewItem.demoVideoUrl);
  } else {
    previewVideoContainer.classList.add("hidden");
    previewVideoContainer.innerHTML = "";
    previewIframe.classList.remove("hidden");
    previewOpenLink.href = isValidHttpUrl(currentPreviewItem.url) ? currentPreviewItem.url : "#";
    previewIframe.src = isValidHttpUrl(currentPreviewItem.url)
      ? currentPreviewItem.url
      : "about:blank";
  }
}

function openPreview(item, initialMode = "site") {
  currentPreviewItem = item;
  previewTitle.textContent = item.title || "서비스 미리보기";
  previewSubtitle.textContent = `${item.author || ""} — ${getHostname(item.url)}`;
  const hasVideo = Boolean(item.demoVideoUrl && isValidHttpUrl(item.demoVideoUrl));
  modeVideoBtn.classList.toggle("hidden", !hasVideo);
  previewStage.classList.remove("mobile");
  document.querySelectorAll("[data-viewport]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.viewport === "desktop");
  });
  setPreviewMode(hasVideo && initialMode === "video" ? "video" : "site");
  openModal(previewModal);
}

async function handleLike(item, btn) {
  if (btn.disabled) return;
  btn.disabled = true;
  try {
    await updateDoc(doc(db, "websites", item.id), {
      likes: increment(1),
    });
    markLiked(item.id);
    btn.classList.add("liked");
    showToast("추천이 반영되었습니다.");
  } catch (err) {
    console.error("Like error:", err);
    btn.disabled = false;
    showToast("추천 처리 중 오류가 발생했습니다.");
  }
}

async function handleCopy(text, successMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
  } catch {
    showToast("클립보드 복사에 실패했습니다.");
  }
}

function openAgentGuide() {
  const llmsUrl = getLlmsUrl();
  llmsUrlLink.href = llmsUrl;
  llmsUrlLink.textContent = llmsUrl;
  agentPromptText.textContent = getAgentPrompt();
  openModal(agentHelpModal);
}

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const websitesCol = collection(db, "websites");

onSnapshot(
  websitesCol,
  (snapshot) => {
    allItems = snapshot.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    }));
    loadingState.classList.add("hidden");
    errorState.classList.add("hidden");
    renderCategories();
    renderGallery();
  },
  (err) => {
    console.error("Firestore read error:", err);
    loadingState.classList.add("hidden");
    errorState.classList.remove("hidden");
    errorDesc.textContent = err.message || "데이터베이스 연결 중 오류가 발생했습니다.";
  }
);

document.getElementById("openUploadBtn").addEventListener("click", () => {
  formError.classList.add("hidden");
  openModal(uploadModal);
});

document.getElementById("emptyUploadBtn").addEventListener("click", () => {
  formError.classList.add("hidden");
  openModal(uploadModal);
});

document.getElementById("openAgentHelpBtn").addEventListener("click", openAgentGuide);
document.getElementById("emptyAgentBtn").addEventListener("click", openAgentGuide);

document.getElementById("quickCopyPromptBtn").addEventListener("click", () => {
  handleCopy(getAgentPrompt(), "에이전트 제출 프롬프트를 복사했습니다.");
});

document.getElementById("copyPromptBtn").addEventListener("click", () => {
  handleCopy(getAgentPrompt(), "프롬프트를 복사했습니다.");
});

document.getElementById("copyLlmsUrlBtn").addEventListener("click", () => {
  handleCopy(getLlmsUrl(), "llms.txt 주소를 복사했습니다.");
});

document.querySelectorAll("[data-close]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = document.getElementById(btn.dataset.close);
    if (target) closeModal(target);
  });
});

[uploadModal, agentHelpModal, previewModal].forEach((modal) => {
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal(modal);
  });
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    [previewModal, uploadModal, agentHelpModal].forEach((m) => {
      if (!m.classList.contains("hidden")) closeModal(m);
    });
  }
});

modeSiteBtn.addEventListener("click", () => setPreviewMode("site"));
modeVideoBtn.addEventListener("click", () => setPreviewMode("video"));

document.querySelectorAll("[data-viewport]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-viewport]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    previewStage.classList.toggle("mobile", btn.dataset.viewport === "mobile");
  });
});

searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  renderGallery();
});

sortSelect.addEventListener("change", (e) => {
  sortBy = e.target.value;
  renderGallery();
});

fieldDescription.addEventListener("input", () => {
  descCount.textContent = String(fieldDescription.value.length);
});

uploadForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  formError.classList.add("hidden");

  const title = uploadForm.title.value.trim();
  const author = uploadForm.author.value.trim();
  const category = uploadForm.category.value;
  const url = uploadForm.url.value.trim();
  const description = uploadForm.description.value.trim();
  const githubUrl = uploadForm.githubUrl.value.trim();
  const thumbnailUrl = uploadForm.thumbnailUrl.value.trim();
  const demoVideoUrl = uploadForm.demoVideoUrl.value.trim();
  const tagsRaw = uploadForm.tags.value.trim();

  const tags = tagsRaw
    ? [...new Set(tagsRaw.split(",").map((t) => t.trim().slice(0, 24)).filter(Boolean))].slice(0, 8)
    : [];

  if (!title || title.length > 80) {
    return showFormError("서비스명을 1~80자 이내로 입력해 주세요.");
  }
  if (!author || author.length > 50) {
    return showFormError("제작자 / 팀명을 1~50자 이내로 입력해 주세요.");
  }
  if (!isValidHttpUrl(url) || url.length < 8 || url.length > 300) {
    return showFormError("배포 주소는 http:// 또는 https://로 시작하는 URL이어야 합니다.");
  }
  if (!description || description.length > 500) {
    return showFormError("핵심 기능 및 차별점을 1~500자 이내로 입력해 주세요.");
  }
  if (githubUrl && (!isValidHttpUrl(githubUrl) || githubUrl.length > 300)) {
    return showFormError("GitHub 주소는 http:// 또는 https://로 시작해야 합니다.");
  }
  if (thumbnailUrl && (!isValidHttpUrl(thumbnailUrl) || thumbnailUrl.length > 500)) {
    return showFormError("대표 화면 이미지 주소는 http:// 또는 https://로 시작해야 합니다.");
  }
  if (demoVideoUrl && (!isValidHttpUrl(demoVideoUrl) || demoVideoUrl.length > 500)) {
    return showFormError("데모 영상 주소는 http:// 또는 https://로 시작해야 합니다.");
  }

  submitUploadBtn.disabled = true;
  submitUploadBtn.textContent = "등록 중...";

  try {
    const payload = {
      title,
      author,
      category,
      url,
      description,
      githubUrl,
      thumbnailUrl,
      demoVideoUrl,
      tags,
      likes: 0,
      submittedByAgent: false,
      createdAt: Timestamp.now(),
    };
    await addDoc(websitesCol, payload);
    uploadForm.reset();
    descCount.textContent = "0";
    closeModal(uploadModal);
    showToast("프로젝트가 아카이브에 등록되었습니다.");
  } catch (err) {
    console.error("Upload error:", err);
    showFormError(`등록 실패: ${err.message}`);
  } finally {
    submitUploadBtn.disabled = false;
    submitUploadBtn.textContent = "등록";
  }
});

function showFormError(msg) {
  formError.textContent = msg;
  formError.classList.remove("hidden");
}

renderCategories();
