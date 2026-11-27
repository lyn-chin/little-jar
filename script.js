/* =========================================================
   Little Jar. — Application Logic (Vanilla JavaScript)
   ========================================================= */

(() => {
  "use strict";

  /* -------------------------------------------------------
     Constants & Storage Keys
     ------------------------------------------------------- */
  const STORAGE_KEYS = {
    emotions: "littleJar_emotions",
    happiness: "littleJar_happiness",
    emotionDraft: "littleJar_emotionDraft"
  };

  const DECORATION_MAP = {
    star: "☆",
    heart: "♡",
    cloud: "☁",
    flower: "✿",
    moon: "☾",
    sparkle: "✧"
  };

  /* -------------------------------------------------------
     Application State
     ------------------------------------------------------- */
  const state = {
    currentPage: "home",
    emotions: [],
    happiness: [],
    memoriesFilter: "all",
    editingEmotionId: null,
    initialEmotionSnapshot: null,
    editingHappinessId: null,
    happinessReturnPage: "happiness",
    pendingNavigationTarget: null,
    activeDetailRecord: null,
    draftDebounceTimer: null,
    isDrawerAnimating: false
  };

  /* -------------------------------------------------------
     DOM Cache
     ------------------------------------------------------- */
  const dom = {
    pages: document.querySelectorAll(".page"),
    navLinks: document.querySelectorAll(".site-nav .nav-link"),

    // Let it out
    emotionForm: document.getElementById("emotion-form"),
    emotionModeBadge: document.getElementById("emotion-mode-badge"),
    emotionDate: document.getElementById("emotion-date"),
    emotionTitle: document.getElementById("emotion-title"),
    emotionContent: document.getElementById("emotion-content"),
    emotionDecorations: document.getElementById("emotion-decorations"),
    emotionDraftStatus: document.getElementById("emotion-draft-status"),
    btnEmotionBack: document.getElementById("btn-emotion-back"),
    drawerOverlay: document.getElementById("drawer-animation-overlay"),

    // Happiness Jar
    jarClickable: document.getElementById("jar-clickable"),
    jarVisual: document.getElementById("jar-visual"),
    jarDecorItems: document.querySelectorAll(".jar-decor-item"),
    jarCountEn: document.getElementById("jar-count-en"),
    jarCountZh: document.getElementById("jar-count-zh"),
    btnOpenJar: document.getElementById("btn-open-jar"),
    btnAddHappiness: document.getElementById("btn-add-happiness"),
    btnRandomMemory: document.getElementById("btn-random-memory"),

    // Memory Cards
    btnCardsBack: document.getElementById("btn-cards-back"),
    btnCardsAdd: document.getElementById("btn-cards-add"),
    memoryCardsGrid: document.getElementById("memory-cards-grid"),
    memoryCardsEmpty: document.getElementById("memory-cards-empty"),

    // Happiness Form
    happinessForm: document.getElementById("happiness-form"),
    happinessFormTitle: document.getElementById("happiness-form-title"),
    happinessDate: document.getElementById("happiness-date"),
    happinessTitle: document.getElementById("happiness-title"),
    happinessContent: document.getElementById("happiness-content"),
    happinessDecorations: document.getElementById("happiness-decorations"),
    btnHappinessSave: document.getElementById("btn-happiness-save"),
    btnHappinessCancel: document.getElementById("btn-happiness-cancel"),

    // My Memories
    filterTabs: document.querySelectorAll(".filter-tab"),
    memoriesList: document.getElementById("memories-list"),
    memoriesEmpty: document.getElementById("memories-empty"),

    // Settings
    btnExportData: document.getElementById("btn-export-data"),
    btnImportData: document.getElementById("btn-import-data"),
    inputImportFile: document.getElementById("input-import-file"),
    btnClearData: document.getElementById("btn-clear-data"),

    // Modals
    modalDraftRestore: document.getElementById("modal-draft-restore"),
    btnDraftContinue: document.getElementById("btn-draft-continue"),
    btnDraftDiscard: document.getElementById("btn-draft-discard"),

    modalEmotionConfirm: document.getElementById("modal-emotion-confirm"),
    btnConfirmSave: document.getElementById("btn-confirm-save"),
    btnConfirmEdit: document.getElementById("btn-confirm-edit"),
    btnConfirmDiscard: document.getElementById("btn-confirm-discard"),

    modalRecordDetail: document.getElementById("modal-record-detail"),
    detailBadge: document.getElementById("detail-badge"),
    detailDate: document.getElementById("detail-date"),
    detailDeco: document.getElementById("detail-deco"),
    detailTitle: document.getElementById("detail-title"),
    detailContent: document.getElementById("detail-content"),
    btnDetailEdit: document.getElementById("btn-detail-edit"),
    btnDetailDelete: document.getElementById("btn-detail-delete"),
    btnDetailClose: document.getElementById("btn-detail-close"),

    modalRandomMemory: document.getElementById("modal-random-memory"),
    randomMemoryDate: document.getElementById("random-memory-date"),
    randomMemoryDeco: document.getElementById("random-memory-deco"),
    randomMemoryTitle: document.getElementById("random-memory-title"),
    randomMemoryContent: document.getElementById("random-memory-content"),
    btnRandomClose: document.getElementById("btn-random-close"),

    modalConfirmDialog: document.getElementById("modal-confirm-dialog"),
    confirmDialogTitle: document.getElementById("confirm-dialog-title"),
    confirmDialogMessage: document.getElementById("confirm-dialog-message"),
    confirmDialogCancel: document.getElementById("confirm-dialog-cancel"),
    confirmDialogOk: document.getElementById("confirm-dialog-ok"),

    toastContainer: document.getElementById("toast-container")
  };

  /* -------------------------------------------------------
     Utilities & Safe Storage Helpers
     ------------------------------------------------------- */
  function generateId(prefix) {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `${prefix}_${crypto.randomUUID()}`;
    }
    const randomPart = Math.random().toString(36).slice(2, 10);
    return `${prefix}_${Date.now().toString(36)}_${randomPart}`;
  }

  function getTodayLocalDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function getNowISO() {
    return new Date().toISOString();
  }

  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return { ok: true, data: fallback };
      const parsed = JSON.parse(raw);
      return { ok: true, data: parsed };
    } catch (error) {
      return { ok: false, data: fallback, error };
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return { ok: true };
    } catch (error) {
      return { ok: false, error };
    }
  }

  function removeStorage(key) {
    try {
      localStorage.removeItem(key);
      return { ok: true };
    } catch (error) {
      return { ok: false, error };
    }
  }

  function showToast(message, isError = false) {
    const toast = document.createElement("div");
    toast.className = isError ? "toast toast--error" : "toast";
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);

    window.setTimeout(() => {
      toast.remove();
    }, 3000);
  }

  function sortRecordsNewestFirst(records) {
    return [...records].sort((a, b) => {
      const dateCompare = (b.date || "").localeCompare(a.date || "");
      if (dateCompare !== 0) return dateCompare;
      return (b.createdAt || "").localeCompare(a.createdAt || "");
    });
  }

  function getDecorationSymbol(key) {
    return DECORATION_MAP[key] || "";
  }

  function getSelectedDecoration(containerEl) {
    const selectedBtn = containerEl.querySelector(".deco-btn.is-selected");
    return selectedBtn ? selectedBtn.dataset.deco : "";
  }

  function setSelectedDecoration(containerEl, decoKey) {
    const buttons = containerEl.querySelectorAll(".deco-btn");
    buttons.forEach((btn) => {
      const isMatch = Boolean(decoKey) && btn.dataset.deco === decoKey;
      btn.classList.toggle("is-selected", isMatch);
      btn.setAttribute("aria-pressed", String(isMatch));
    });
  }

  function bindDecorationPicker(containerEl, onChange) {
    containerEl.addEventListener("click", (event) => {
      const btn = event.target.closest(".deco-btn");
      if (!btn) return;

      const wasSelected = btn.classList.contains("is-selected");
      const nextDeco = wasSelected ? "" : btn.dataset.deco;
      setSelectedDecoration(containerEl, nextDeco);

      if (typeof onChange === "function") {
        onChange(nextDeco);
      }
    });
  }

  /* -------------------------------------------------------
     Modal Helpers
     ------------------------------------------------------- */
  function openModal(modalEl) {
    modalEl.hidden = false;
  }

  function closeModal(modalEl) {
    modalEl.hidden = true;
  }

  function openConfirmDialog({ title, message, confirmLabel = "確定", isDanger = true }) {
    return new Promise((resolve) => {
      dom.confirmDialogTitle.textContent = title;
      dom.confirmDialogMessage.textContent = message;
      dom.confirmDialogOk.textContent = confirmLabel;
      dom.confirmDialogOk.className = isDanger ? "btn btn-danger-soft" : "btn btn-primary-blue";

      const cleanup = () => {
        dom.confirmDialogOk.removeEventListener("click", handleOk);
        dom.confirmDialogCancel.removeEventListener("click", handleCancel);
        dom.modalConfirmDialog.removeEventListener("click", handleBackdrop);
        closeModal(dom.modalConfirmDialog);
      };

      const handleOk = () => {
        cleanup();
        resolve(true);
      };

      const handleCancel = () => {
        cleanup();
        resolve(false);
      };

      const handleBackdrop = (event) => {
        if (event.target === dom.modalConfirmDialog) {
          handleCancel();
        }
      };

      dom.confirmDialogOk.addEventListener("click", handleOk);
      dom.confirmDialogCancel.addEventListener("click", handleCancel);
      dom.modalConfirmDialog.addEventListener("click", handleBackdrop);
      openModal(dom.modalConfirmDialog);
    });
  }

  /* -------------------------------------------------------
     Page Navigation
     ------------------------------------------------------- */
  function updateActiveNav(targetPage) {
    let navKey = targetPage;
    if (targetPage === "memory-cards" || targetPage === "happiness-form") {
      navKey = "happiness";
    }
    dom.navLinks.forEach((link) => {
      link.classList.toggle("is-active", link.dataset.nav === navKey);
    });
  }

  function switchPageImmediate(targetPage) {
    state.currentPage = targetPage;
    dom.pages.forEach((pageEl) => {
      const isTarget = pageEl.id === `page-${targetPage}`;
      pageEl.hidden = !isTarget;
      pageEl.classList.toggle("is-active", isTarget);
    });
    updateActiveNav(targetPage);
    window.scrollTo({ top: 0, behavior: "instant" });

    if (targetPage === "happiness") renderJar();
    if (targetPage === "memory-cards") renderMemoryCards();
    if (targetPage === "memories") renderAllMemories();
  }

  function showPage(targetPage, options = {}) {
    if (state.isDrawerAnimating) return;

    // Protect unsaved work when leaving Let it out
    if (state.currentPage === "let-it-out" && targetPage !== "let-it-out" && !options.skipGuard) {
      if (hasUnsavedEmotionChanges()) {
        state.pendingNavigationTarget = targetPage;
        openModal(dom.modalEmotionConfirm);
        return;
      }
      resetEmotionFormState();
    }

    switchPageImmediate(targetPage);

    if (targetPage === "let-it-out" && !options.isEditing) {
      prepareNewEmotionSession();
    }
  }

  /* -------------------------------------------------------
     Emotion Draft (Auto-save & Restore)
     ------------------------------------------------------- */
  function getEmotionFormValues() {
    return {
      date: dom.emotionDate.value || getTodayLocalDate(),
      title: dom.emotionTitle.value,
      content: dom.emotionContent.value,
      decoration: getSelectedDecoration(dom.emotionDecorations)
    };
  }

  function hasMeaningfulDraft(draft) {
    if (!draft || typeof draft !== "object") return false;
    return Boolean(
      (draft.title && draft.title.trim()) ||
      (draft.content && draft.content.trim()) ||
      draft.decoration
    );
  }

  function hasUnsavedEmotionChanges() {
    const current = getEmotionFormValues();
    if (state.editingEmotionId && state.initialEmotionSnapshot) {
      return (
        current.date !== state.initialEmotionSnapshot.date ||
        current.title !== state.initialEmotionSnapshot.title ||
        current.content !== state.initialEmotionSnapshot.content ||
        current.decoration !== state.initialEmotionSnapshot.decoration
      );
    }
    return hasMeaningfulDraft(current);
  }

  function saveEmotionDraft() {
    if (state.editingEmotionId !== null) return;

    const current = getEmotionFormValues();
    if (!hasMeaningfulDraft(current)) {
      removeStorage(STORAGE_KEYS.emotionDraft);
      dom.emotionDraftStatus.textContent = "";
      return;
    }

    const draftPayload = {
      date: current.date,
      title: current.title,
      content: current.content,
      decoration: current.decoration,
      updatedAt: getNowISO()
    };

    const result = writeStorage(STORAGE_KEYS.emotionDraft, draftPayload);
    if (result.ok) {
      dom.emotionDraftStatus.textContent = "草稿已自動暫存";
    } else {
      dom.emotionDraftStatus.textContent = "暫存失敗（儲存空間不足）";
    }
  }

  function scheduleEmotionDraftSave() {
    if (state.editingEmotionId !== null) return;
    window.clearTimeout(state.draftDebounceTimer);
    dom.emotionDraftStatus.textContent = "正在暫存……";
    state.draftDebounceTimer = window.setTimeout(() => {
      saveEmotionDraft();
    }, 500);
  }

  function loadEmotionDraft() {
    const result = readStorage(STORAGE_KEYS.emotionDraft, null);
    if (!result.ok || !hasMeaningfulDraft(result.data)) return null;
    return result.data;
  }

  function clearEmotionDraft() {
    window.clearTimeout(state.draftDebounceTimer);
    removeStorage(STORAGE_KEYS.emotionDraft);
    dom.emotionDraftStatus.textContent = "";
  }

  function resetEmotionFormState() {
    state.editingEmotionId = null;
    state.initialEmotionSnapshot = null;
    dom.emotionModeBadge.hidden = true;
    dom.emotionDate.value = getTodayLocalDate();
    dom.emotionTitle.value = "";
    dom.emotionContent.value = "";
    setSelectedDecoration(dom.emotionDecorations, "");
    dom.emotionDraftStatus.textContent = "";
  }

  function prepareNewEmotionSession() {
    resetEmotionFormState();
    const existingDraft = loadEmotionDraft();
    if (existingDraft) {
      openModal(dom.modalDraftRestore);
    }
  }

  function applyDraftToEmotionForm(draft) {
    dom.emotionDate.value = draft.date || getTodayLocalDate();
    dom.emotionTitle.value = draft.title || "";
    dom.emotionContent.value = draft.content || "";
    setSelectedDecoration(dom.emotionDecorations, draft.decoration || "");
    dom.emotionDraftStatus.textContent = "已恢復上次草稿";
  }

  /* -------------------------------------------------------
     Emotion Records (Save, Edit, Drawer Animation)
     ------------------------------------------------------- */
  function requestEmotionSave() {
    const current = getEmotionFormValues();
    if (!current.content.trim()) {
      showToast("請寫下想說的話，再收進抽屜。", true);
      dom.emotionContent.focus();
      return;
    }
    state.pendingNavigationTarget = "home";
    openModal(dom.modalEmotionConfirm);
  }

  function playDrawerAnimationAndReturnHome() {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    state.isDrawerAnimating = true;
    dom.drawerOverlay.hidden = false;
    dom.drawerOverlay.classList.remove("is-playing");

    // Trigger reflow for clean animation restart
    void dom.drawerOverlay.offsetWidth;
    dom.drawerOverlay.classList.add("is-playing");

    const duration = prefersReducedMotion ? 700 : 1150;
    window.setTimeout(() => {
      dom.drawerOverlay.classList.remove("is-playing");
      dom.drawerOverlay.hidden = true;
      state.isDrawerAnimating = false;
      resetEmotionFormState();
      showPage("home", { skipGuard: true });
    }, duration);
  }

  function confirmEmotionSave() {
    const current = getEmotionFormValues();
    if (!current.content.trim()) {
      closeModal(dom.modalEmotionConfirm);
      showToast("內容為空時無法保存，請寫下想說的話，或選擇放棄這篇。", true);
      dom.emotionContent.focus();
      return;
    }

    const nowISO = getNowISO();
    let nextEmotions;

    if (state.editingEmotionId) {
      nextEmotions = state.emotions.map((item) => {
        if (item.id !== state.editingEmotionId) return item;
        return {
          ...item,
          date: current.date,
          title: current.title.trim(),
          content: current.content,
          decoration: current.decoration,
          updatedAt: nowISO
        };
      });
    } else {
      const newRecord = {
        id: generateId("emotion"),
        type: "emotion",
        date: current.date,
        title: current.title.trim(),
        content: current.content,
        decoration: current.decoration,
        createdAt: nowISO,
        updatedAt: nowISO
      };
      nextEmotions = [newRecord, ...state.emotions];
    }

    const writeRes = writeStorage(STORAGE_KEYS.emotions, nextEmotions);
    if (!writeRes.ok) {
      closeModal(dom.modalEmotionConfirm);
      showToast("無法寫入瀏覽器儲存空間，內容已保留，請稍後再試或先匯出備份。", true);
      return;
    }

    state.emotions = nextEmotions;
    if (!state.editingEmotionId) {
      clearEmotionDraft();
    }

    closeModal(dom.modalEmotionConfirm);
    state.pendingNavigationTarget = null;
    playDrawerAnimationAndReturnHome();
  }

  function discardEmotionDraft() {
    if (!state.editingEmotionId) {
      clearEmotionDraft();
    }
    const target = state.pendingNavigationTarget || "home";
    state.pendingNavigationTarget = null;
    closeModal(dom.modalEmotionConfirm);
    resetEmotionFormState();
    showPage(target, { skipGuard: true });
  }

  function editEmotion(record) {
    state.editingEmotionId = record.id;
    state.initialEmotionSnapshot = {
      date: record.date || getTodayLocalDate(),
      title: record.title || "",
      content: record.content || "",
      decoration: record.decoration || ""
    };

    showPage("let-it-out", { isEditing: true, skipGuard: true });
    dom.emotionModeBadge.hidden = false;
    dom.emotionDraftStatus.textContent = "";
    dom.emotionDate.value = state.initialEmotionSnapshot.date;
    dom.emotionTitle.value = state.initialEmotionSnapshot.title;
    dom.emotionContent.value = state.initialEmotionSnapshot.content;
    setSelectedDecoration(dom.emotionDecorations, state.initialEmotionSnapshot.decoration);
  }

  /* -------------------------------------------------------
     Happiness Jar & Records
     ------------------------------------------------------- */
  function renderJar() {
    const count = state.happiness.length;
    const unit = count === 1 ? "little moment" : "little moments";
    dom.jarCountEn.textContent = `${count} ${unit}`;
    dom.jarCountZh.textContent = `已經收藏了 ${count} 個小小的幸福。`;

    // Show subtle decorative elements inside jar based on count (non-interactive)
    dom.jarDecorItems.forEach((group) => {
      const tier = Number(group.dataset.tier);
      const threshold = tier === 1 ? 1 : tier === 2 ? 3 : tier === 3 ? 6 : 10;
      group.classList.toggle("is-visible", count >= threshold);
    });
  }

  function openHappinessForm(record = null, returnPage = "happiness") {
    state.editingHappinessId = record ? record.id : null;
    state.happinessReturnPage = returnPage;

    if (record) {
      dom.happinessFormTitle.textContent = "編輯這份快樂回憶";
      dom.btnHappinessSave.textContent = "保存修改";
      dom.happinessDate.value = record.date || getTodayLocalDate();
      dom.happinessTitle.value = record.title || "";
      dom.happinessContent.value = record.content || "";
      setSelectedDecoration(dom.happinessDecorations, record.decoration || "");
    } else {
      dom.happinessFormTitle.textContent = "收藏一個小小幸福";
      dom.btnHappinessSave.textContent = "放進我的瓶子";
      dom.happinessDate.value = getTodayLocalDate();
      dom.happinessTitle.value = "";
      dom.happinessContent.value = "";
      setSelectedDecoration(dom.happinessDecorations, "");
    }

    showPage("happiness-form");
  }

  function saveHappinessRecord(event) {
    event.preventDefault();

    const date = dom.happinessDate.value || getTodayLocalDate();
    const title = dom.happinessTitle.value.trim();
    const content = dom.happinessContent.value;
    const decoration = getSelectedDecoration(dom.happinessDecorations);

    if (!content.trim()) {
      showToast("請寫下這個小小的快樂瞬間。", true);
      dom.happinessContent.focus();
      return;
    }

    const nowISO = getNowISO();
    let nextHappiness;

    if (state.editingHappinessId) {
      nextHappiness = state.happiness.map((item) => {
        if (item.id !== state.editingHappinessId) return item;
        return {
          ...item,
          date,
          title,
          content,
          decoration,
          updatedAt: nowISO
        };
      });
    } else {
      const newRecord = {
        id: generateId("happy"),
        type: "happiness",
        date,
        title,
        content,
        decoration,
        createdAt: nowISO,
        updatedAt: nowISO
      };
      nextHappiness = [newRecord, ...state.happiness];
    }

    const writeRes = writeStorage(STORAGE_KEYS.happiness, nextHappiness);
    if (!writeRes.ok) {
      showToast("儲存失敗，請檢查瀏覽器儲存空間。", true);
      return;
    }

    state.happiness = nextHappiness;
    const wasEditing = Boolean(state.editingHappinessId);
    state.editingHappinessId = null;

    renderJar();
    renderMemoryCards();
    showPage("happiness");
    showToast(wasEditing ? "已更新這份回憶。" : "已經放進你的快樂瓶子裡了。");
  }

  function randomMemory() {
    if (state.happiness.length === 0) {
      showToast("瓶子還是空的，等你想收藏的時候再來。");
      return;
    }

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const randomIndex = Math.floor(Math.random() * state.happiness.length);
    const chosen = state.happiness[randomIndex];

    const showNoteModal = () => {
      dom.randomMemoryDate.textContent = chosen.date || "";
      dom.randomMemoryDeco.textContent = getDecorationSymbol(chosen.decoration);
      dom.randomMemoryTitle.textContent = chosen.title || "小小的幸福瞬間";
      dom.randomMemoryContent.textContent = chosen.content || "";
      openModal(dom.modalRandomMemory);
    };

    if (prefersReducedMotion) {
      showNoteModal();
      return;
    }

    dom.jarVisual.classList.remove("is-shaking");
    void dom.jarVisual.offsetWidth;
    dom.jarVisual.classList.add("is-shaking");

    window.setTimeout(() => {
      dom.jarVisual.classList.remove("is-shaking");
      showNoteModal();
    }, 520);
  }

  /* -------------------------------------------------------
     Memory Cards & My Memories Rendering
     ------------------------------------------------------- */
  function renderMemoryCards() {
    dom.memoryCardsGrid.textContent = "";
    const sorted = sortRecordsNewestFirst(state.happiness);

    if (sorted.length === 0) {
      dom.memoryCardsEmpty.hidden = false;
      return;
    }

    dom.memoryCardsEmpty.hidden = true;
    const pastelClasses = ["scrapbook-card--pink", "scrapbook-card--blue", "scrapbook-card--cream"];

    sorted.forEach((record, index) => {
      const cardBtn = document.createElement("button");
      cardBtn.type = "button";
      cardBtn.className = `scrapbook-card ${pastelClasses[index % pastelClasses.length]}`;

      const metaDiv = document.createElement("div");
      metaDiv.className = "card-top-meta";

      const dateSpan = document.createElement("span");
      dateSpan.textContent = record.date || "";

      const decoSpan = document.createElement("span");
      decoSpan.className = "card-deco";
      decoSpan.textContent = getDecorationSymbol(record.decoration);

      metaDiv.append(dateSpan, decoSpan);

      const titleEl = document.createElement("h2");
      titleEl.className = "card-title";
      titleEl.textContent = record.title || "小小的幸福瞬間";

      const snippetEl = document.createElement("p");
      snippetEl.className = "card-snippet";
      snippetEl.textContent = record.content || "";

      cardBtn.append(metaDiv, titleEl, snippetEl);
      cardBtn.addEventListener("click", () => openRecordDetail(record));
      dom.memoryCardsGrid.appendChild(cardBtn);
    });
  }

  function renderAllMemories() {
    dom.memoriesList.textContent = "";

    let combined = [];
    if (state.memoriesFilter === "all") {
      combined = [...state.emotions, ...state.happiness];
    } else if (state.memoriesFilter === "emotion") {
      combined = [...state.emotions];
    } else {
      combined = [...state.happiness];
    }

    const sorted = sortRecordsNewestFirst(combined);
    if (sorted.length === 0) {
      dom.memoriesEmpty.hidden = false;
      return;
    }

    dom.memoriesEmpty.hidden = true;

    sorted.forEach((record) => {
      const isEmotion = record.type === "emotion";

      const rowEl = document.createElement("article");
      rowEl.className = `memory-row ${isEmotion ? "memory-row--emotion" : "memory-row--happiness"}`;

      const headEl = document.createElement("div");
      headEl.className = "memory-row-head";

      const metaEl = document.createElement("div");
      metaEl.className = "memory-row-meta";

      const badgeEl = document.createElement("span");
      badgeEl.className = `record-badge ${isEmotion ? "record-badge--emotion" : "record-badge--happiness"}`;
      badgeEl.textContent = isEmotion ? "Let it out" : "Happiness";

      const dateEl = document.createElement("span");
      dateEl.className = "memory-date";
      dateEl.textContent = record.date || "";

      const decoEl = document.createElement("span");
      decoEl.textContent = getDecorationSymbol(record.decoration);

      metaEl.append(badgeEl, dateEl);
      if (decoEl.textContent) metaEl.appendChild(decoEl);

      const actionsEl = document.createElement("div");
      actionsEl.className = "memory-row-actions";

      const viewBtn = document.createElement("button");
      viewBtn.type = "button";
      viewBtn.className = "btn btn-small btn-secondary";
      viewBtn.textContent = "閱讀";
      viewBtn.addEventListener("click", () => openRecordDetail(record));

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-small btn-secondary";
      editBtn.textContent = "編輯";
      editBtn.addEventListener("click", () => handleEditRecord(record));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "btn btn-small btn-danger-soft";
      deleteBtn.textContent = "刪除";
      deleteBtn.addEventListener("click", () => handleDeleteRecord(record));

      actionsEl.append(viewBtn, editBtn, deleteBtn);
      headEl.append(metaEl, actionsEl);

      const titleEl = document.createElement("h2");
      titleEl.className = "card-title";
      titleEl.textContent = record.title || (isEmotion ? "無題的紀錄" : "小小的幸福瞬間");

      const summaryEl = document.createElement("p");
      summaryEl.className = "card-snippet";
      summaryEl.textContent = record.content || "";

      rowEl.append(headEl, titleEl, summaryEl);
      dom.memoriesList.appendChild(rowEl);
    });
  }

  /* -------------------------------------------------------
     Record Detail, Edit & Delete
     ------------------------------------------------------- */
  function openRecordDetail(record) {
    state.activeDetailRecord = record;
    const isEmotion = record.type === "emotion";

    dom.detailBadge.className = `record-badge ${isEmotion ? "record-badge--emotion" : "record-badge--happiness"}`;
    dom.detailBadge.textContent = isEmotion ? "Let it out" : "Happiness";
    dom.detailDate.textContent = record.date || "";
    dom.detailDeco.textContent = getDecorationSymbol(record.decoration);
    dom.detailTitle.textContent = record.title || (isEmotion ? "無題的紀錄" : "小小的幸福瞬間");
    dom.detailContent.textContent = record.content || "";

    openModal(dom.modalRecordDetail);
  }

  function handleEditRecord(record) {
    closeModal(dom.modalRecordDetail);
    if (record.type === "emotion") {
      editEmotion(record);
    } else {
      const returnPage = state.currentPage === "memory-cards" ? "memory-cards" : "memories";
      openHappinessForm(record, returnPage);
    }
  }

  async function handleDeleteRecord(record) {
    const confirmed = await openConfirmDialog({
      title: "確定要刪除這篇紀錄嗎？",
      message: "刪除後就無法從瓶子或抽屜裡找回來了。",
      confirmLabel: "刪除紀錄",
      isDanger: true
    });

    if (!confirmed) return;

    if (record.type === "emotion") {
      const next = state.emotions.filter((item) => item.id !== record.id);
      const res = writeStorage(STORAGE_KEYS.emotions, next);
      if (!res.ok) {
        showToast("刪除失敗，請稍後再試。", true);
        return;
      }
      state.emotions = next;
    } else {
      const next = state.happiness.filter((item) => item.id !== record.id);
      const res = writeStorage(STORAGE_KEYS.happiness, next);
      if (!res.ok) {
        showToast("刪除失敗，請稍後再試。", true);
        return;
      }
      state.happiness = next;
      renderJar();
      renderMemoryCards();
    }

    closeModal(dom.modalRecordDetail);
    renderAllMemories();
    showToast("已刪除這篇紀錄。");
  }

  /* -------------------------------------------------------
     Settings: Export, Import, Clear All Data
     ------------------------------------------------------- */
  function exportData() {
    const payload = {
      app: "Little Jar.",
      version: 1,
      exportedAt: getNowISO(),
      emotions: state.emotions,
      happiness: state.happiness
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `little-jar-backup-${getTodayLocalDate()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    showToast("已匯出 JSON 備份檔案。");
  }

  function validateImportedRecord(item, expectedType) {
    if (!item || typeof item !== "object") return false;
    if (typeof item.id !== "string" || !item.id.trim()) return false;
    if (item.type !== expectedType) return false;
    if (typeof item.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) return false;
    if (typeof item.content !== "string" || !item.content.trim()) return false;
    if (item.title !== undefined && typeof item.title !== "string") return false;
    if (item.decoration !== undefined && typeof item.decoration !== "string") return false;
    return true;
  }

  function validateBackupPayload(data) {
    if (!data || typeof data !== "object") return false;
    if (!Array.isArray(data.emotions) || !Array.isArray(data.happiness)) return false;

    const validEmotions = data.emotions.every((item) => validateImportedRecord(item, "emotion"));
    const validHappiness = data.happiness.every((item) => validateImportedRecord(item, "happiness"));
    return validEmotions && validHappiness;
  }

  function importData(file) {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      let parsed;
      try {
        parsed = JSON.parse(String(reader.result));
      } catch {
        showToast("匯入失敗：檔案不是有效的 JSON 格式。", true);
        return;
      }

      if (!validateBackupPayload(parsed)) {
        showToast("匯入失敗：JSON 結構不完整或欄位格式不符，現有紀錄未被更動。", true);
        return;
      }

      const confirmed = await openConfirmDialog({
        title: "確定要匯入這份備份嗎？",
        message: `檔案內包含 ${parsed.emotions.length} 篇情緒紀錄與 ${parsed.happiness.length} 篇快樂紀錄。匯入後將會覆蓋目前的紀錄。`,
        confirmLabel: "確認匯入",
        isDanger: false
      });

      if (!confirmed) return;

      const res1 = writeStorage(STORAGE_KEYS.emotions, parsed.emotions);
      const res2 = writeStorage(STORAGE_KEYS.happiness, parsed.happiness);

      if (!res1.ok || !res2.ok) {
        showToast("匯入寫入失敗，請檢查瀏覽器儲存空間。", true);
        return;
      }

      state.emotions = parsed.emotions;
      state.happiness = parsed.happiness;
      renderJar();
      renderMemoryCards();
      renderAllMemories();
      showToast("備份資料匯入成功。");
    };

    reader.onerror = () => {
      showToast("讀取檔案時發生錯誤。", true);
    };

    reader.readAsText(file, "UTF-8");
  }

  async function clearAllData() {
    const stepOne = await openConfirmDialog({
      title: "確定要清除所有資料嗎？",
      message: "這將會移除你所有的情緒書寫、快樂回憶與暫存草稿。建議先匯出 JSON 備份。",
      confirmLabel: "下一步，確認清除",
      isDanger: true
    });

    if (!stepOne) return;

    const stepTwo = await openConfirmDialog({
      title: "最後確認：永久刪除所有資料",
      message: "刪除後無法復原，確定要清空整個 Little Jar 嗎？",
      confirmLabel: "確定全部清除",
      isDanger: true
    });

    if (!stepTwo) return;

    removeStorage(STORAGE_KEYS.emotions);
    removeStorage(STORAGE_KEYS.happiness);
    removeStorage(STORAGE_KEYS.emotionDraft);

    state.emotions = [];
    state.happiness = [];
    resetEmotionFormState();
    renderJar();
    renderMemoryCards();
    renderAllMemories();
    showToast("已清除所有資料。");
  }

  /* -------------------------------------------------------
     Initialization & Event Listeners
     ------------------------------------------------------- */
  function loadInitialData() {
    const emotionsRes = readStorage(STORAGE_KEYS.emotions, []);
    const happinessRes = readStorage(STORAGE_KEYS.happiness, []);

    state.emotions = Array.isArray(emotionsRes.data) ? emotionsRes.data : [];
    state.happiness = Array.isArray(happinessRes.data) ? happinessRes.data : [];

    if (!emotionsRes.ok || !happinessRes.ok) {
      showToast("部分資料讀取異常，已載入安全預設值。", true);
    }
  }

  function bindEvents() {
    // Global [data-nav] buttons
    document.addEventListener("click", (event) => {
      const navTrigger = event.target.closest("[data-nav]");
      if (!navTrigger) return;
      showPage(navTrigger.dataset.nav);
    });

    // Let it out events
    dom.btnEmotionBack.addEventListener("click", () => showPage("home"));
    dom.emotionForm.addEventListener("submit", (event) => {
      event.preventDefault();
      requestEmotionSave();
    });

    dom.emotionDate.addEventListener("change", scheduleEmotionDraftSave);
    dom.emotionTitle.addEventListener("input", scheduleEmotionDraftSave);
    dom.emotionContent.addEventListener("input", scheduleEmotionDraftSave);
    bindDecorationPicker(dom.emotionDecorations, scheduleEmotionDraftSave);

    // Draft restore modal
    dom.btnDraftContinue.addEventListener("click", () => {
      const draft = loadEmotionDraft();
      if (draft) applyDraftToEmotionForm(draft);
      closeModal(dom.modalDraftRestore);
    });

    dom.btnDraftDiscard.addEventListener("click", () => {
      clearEmotionDraft();
      resetEmotionFormState();
      closeModal(dom.modalDraftRestore);
    });

    // Save confirmation modal
    dom.btnConfirmSave.addEventListener("click", confirmEmotionSave);
    dom.btnConfirmEdit.addEventListener("click", () => {
      state.pendingNavigationTarget = null;
      closeModal(dom.modalEmotionConfirm);
    });
    dom.btnConfirmDiscard.addEventListener("click", discardEmotionDraft);

    // Happiness Jar events
    dom.jarClickable.addEventListener("click", () => showPage("memory-cards"));
    dom.btnOpenJar.addEventListener("click", () => showPage("memory-cards"));
    dom.btnAddHappiness.addEventListener("click", () => openHappinessForm(null, "happiness"));
    dom.btnRandomMemory.addEventListener("click", randomMemory);

    // Memory Cards events
    dom.btnCardsBack.addEventListener("click", () => showPage("happiness"));
    dom.btnCardsAdd.addEventListener("click", () => openHappinessForm(null, "memory-cards"));

    // Happiness Form events
    bindDecorationPicker(dom.happinessDecorations);
    dom.happinessForm.addEventListener("submit", saveHappinessRecord);
    dom.btnHappinessCancel.addEventListener("click", () => showPage(state.happinessReturnPage || "happiness"));

    // My Memories filter tabs
    dom.filterTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        state.memoriesFilter = tab.dataset.filter;
        dom.filterTabs.forEach((btn) => {
          const isMatch = btn === tab;
          btn.classList.toggle("is-active", isMatch);
          btn.setAttribute("aria-selected", String(isMatch));
        });
        renderAllMemories();
      });
    });

    // Record Detail modal
    dom.btnDetailClose.addEventListener("click", () => closeModal(dom.modalRecordDetail));
    dom.btnDetailEdit.addEventListener("click", () => {
      if (state.activeDetailRecord) handleEditRecord(state.activeDetailRecord);
    });
    dom.btnDetailDelete.addEventListener("click", () => {
      if (state.activeDetailRecord) handleDeleteRecord(state.activeDetailRecord);
    });
    dom.modalRecordDetail.addEventListener("click", (event) => {
      if (event.target === dom.modalRecordDetail) closeModal(dom.modalRecordDetail);
    });

    // Random Memory modal
    dom.btnRandomClose.addEventListener("click", () => closeModal(dom.modalRandomMemory));
    dom.modalRandomMemory.addEventListener("click", (event) => {
      if (event.target === dom.modalRandomMemory) closeModal(dom.modalRandomMemory);
    });

    // Settings
    dom.btnExportData.addEventListener("click", exportData);
    dom.btnImportData.addEventListener("click", () => {
      dom.inputImportFile.value = "";
      dom.inputImportFile.click();
    });
    dom.inputImportFile.addEventListener("change", (event) => {
      const file = event.target.files && event.target.files[0];
      if (file) importData(file);
    });
    dom.btnClearData.addEventListener("click", clearAllData);
  }

  function init() {
    loadInitialData();
    bindEvents();
    renderJar();
    showPage("home", { skipGuard: true });
  }

  init();
})();