/**
 * js/app.js
 * Controlador principal de la interfície web (100% client-side).
 */
window.RSP = window.RSP || {};

(function (RSP) {
    const STORAGE_KEY = "rsp_percentatges_ogs_v1";
    const THEME_KEY = "rsp_theme_v1";

    const state = {
        entityId: null,
        entityName: "",
        persones: [],
        membresVotes: {},
        activeTab: "persones",
        searchQuery: "",
        apiEntities: [],
        selected: {
            persones: new Set(),
            membres: new Set(),
            particips: new Set()
        },
        lastCheckedIdx: {
            persones: null,
            membres: null,
            particips: null
        }
    };

    // DOM refs
    const els = {};

    function cacheDom() {
        els.entitySubtitle = document.getElementById("entitySubtitle");
        els.kpiTotalPersons = document.getElementById("kpiTotalPersons");
        els.kpiVotingPersons = document.getElementById("kpiVotingPersons");
        els.kpiTotalMembers = document.getElementById("kpiTotalMembers");
        els.kpiTotalParticips = document.getElementById("kpiTotalParticips");
        els.kpiStatusCard = document.getElementById("kpiStatusCard");
        els.kpiStatusText = document.getElementById("kpiStatusText");

        els.badgePersones = document.getElementById("badgePersones");
        els.badgeMembres = document.getElementById("badgeMembres");
        els.badgeMembresWarn = document.getElementById("badgeMembresWarn");
        els.badgeParticips = document.getElementById("badgeParticips");

        els.missingVoteBanner = document.getElementById("missingVoteBanner");
        els.tableSearch = document.getElementById("tableSearch");
        els.btnAddVacants = document.getElementById("btnAddVacants");
        els.btnGoMembres = document.getElementById("btnGoMembres");

        els.tbodyPersones = document.getElementById("tbodyPersones");
        els.tbodyMembres = document.getElementById("tbodyMembres");
        els.tbodyParticips = document.getElementById("tbodyParticips");

        els.comboMenu = document.getElementById("comboMenu");
        els.selectionBar = document.getElementById("selectionBar");
        els.selectionCountText = document.getElementById("selectionCountText");
        els.btnCopySelected = document.getElementById("btnCopySelected");
        els.btnDeleteSelected = document.getElementById("btnDeleteSelected");
        els.btnClearSelection = document.getElementById("btnClearSelection");
        els.selectAllPersones = document.getElementById("selectAllPersones");
        els.selectAllMembres = document.getElementById("selectAllMembres");
        els.selectAllParticips = document.getElementById("selectAllParticips");

        els.btnLoadAPI = document.getElementById("btnLoadAPI");
        els.btnImportExcel = document.getElementById("btnImportExcel");
        els.excelFileInput = document.getElementById("excelFileInput");
        els.btnNewBlank = document.getElementById("btnNewBlank");
        els.btnExportExcel = document.getElementById("btnExportExcel");
        els.btnToggleTheme = document.getElementById("btnToggleTheme");

        els.apiModal = document.getElementById("apiModal");
        els.btnCloseApiModal = document.getElementById("btnCloseApiModal");
        els.apiLoadingState = document.getElementById("apiLoadingState");
        els.apiLoadingText = document.getElementById("apiLoadingText");
        els.apiErrorState = document.getElementById("apiErrorState");
        els.apiErrorText = document.getElementById("apiErrorText");
        els.btnRetryApi = document.getElementById("btnRetryApi");
        els.apiPickerContent = document.getElementById("apiPickerContent");
        els.apiEntitySearch = document.getElementById("apiEntitySearch");
        els.btnRefreshApi = document.getElementById("btnRefreshApi");
        els.apiEntityCount = document.getElementById("apiEntityCount");
        els.apiEntityList = document.getElementById("apiEntityList");
        els.vacantsModal = document.getElementById("vacantsModal");
        els.btnCloseVacantsModal = document.getElementById("btnCloseVacantsModal");
        els.btnCancelVacants = document.getElementById("btnCancelVacants");
        els.vacantsForm = document.getElementById("vacantsForm");
        els.vacantsCount = document.getElementById("vacantsCount");
        els.vacantsMembre = document.getElementById("vacantsMembre");
        els.vacantsParticip = document.getElementById("vacantsParticip");
        els.vacantsMembresList = document.getElementById("vacantsMembresList");
        els.vacantsParticipsList = document.getElementById("vacantsParticipsList");
        els.toastContainer = document.getElementById("toastContainer");
    }

    function showToast(msg, type = "info") {
        const div = document.createElement("div");
        div.className = `toast ${type}`;
        div.textContent = msg;
        els.toastContainer.appendChild(div);
        setTimeout(() => {
            div.remove();
        }, 3500);
    }

    function saveState() {
        try {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({
                    entityId: state.entityId,
                    entityName: state.entityName,
                    persones: state.persones,
                    membresVotes: state.membresVotes
                })
            );
        } catch (e) {
            // Ignora errors de quota
        }
    }

    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed.persones)) {
                state.entityId = parsed.entityId || null;
                state.entityName = parsed.entityName || "";
                state.persones = parsed.persones;
                state.membresVotes = parsed.membresVotes || {};
            }
        } catch (e) {
            // Ignora JSON corrupte
        }
    }

    function getComputed() {
        return RSP.Calculator.compute(state.persones, state.membresVotes);
    }

    function updateHeaderAndKPIs(computed) {
        const { summary } = computed;
        if (state.entityName) {
            els.entitySubtitle.innerHTML = `Entitat activa: <strong>${escapeHtml(state.entityName)}</strong>${state.entityId ? ` (Reg. ${escapeHtml(state.entityId)})` : ""}`;
        } else {
            els.entitySubtitle.textContent =
                "Cap entitat carregada — introdueix dades manualment o carrega des de Dades Obertes";
        }

        els.kpiTotalPersons.textContent = summary.totalPersons;
        els.kpiVotingPersons.textContent = summary.votingPersons;
        els.kpiTotalMembers.textContent = summary.totalMembers;
        els.kpiTotalParticips.textContent = summary.totalParticips;

        els.badgePersones.textContent = summary.totalPersons;
        els.badgeMembres.textContent = summary.totalMembers;
        els.badgeParticips.textContent = summary.totalParticips;

        if (summary.missingVoteCount > 0) {
            els.kpiStatusCard.classList.remove("ok");
            els.kpiStatusCard.classList.add("error");
            els.kpiStatusText.textContent = `Falta dret de vot (${summary.missingVoteCount} files)`;
            els.missingVoteBanner.classList.remove("hidden");
            els.badgeMembresWarn.classList.remove("hidden");
        } else if (summary.totalPersons === 0) {
            els.kpiStatusCard.classList.remove("ok", "error");
            els.kpiStatusText.textContent = "Sense dades";
            els.missingVoteBanner.classList.add("hidden");
            els.badgeMembresWarn.classList.add("hidden");
        } else if (summary.votingPersons === 0) {
            els.kpiStatusCard.classList.remove("ok");
            els.kpiStatusCard.classList.add("error");
            els.kpiStatusText.textContent = "Cap persona amb dret de vot";
            els.missingVoteBanner.classList.add("hidden");
            els.badgeMembresWarn.classList.add("hidden");
        } else {
            els.kpiStatusCard.classList.remove("error");
            els.kpiStatusCard.classList.add("ok");
            els.kpiStatusText.textContent = `Correcte (${summary.totalPct.toFixed(2)}%)`;
            els.missingVoteBanner.classList.add("hidden");
            els.badgeMembresWarn.classList.add("hidden");
        }
    }

    const comboState = {
        membre: [],
        particip: [],
        activeInput: null,
        activeField: null
    };

    function updateDatalists(computed) {
        const uniqueMembres = new Set(
            state.persones.map((p) => (p.membre || "").trim()).filter(Boolean)
        );
        const uniqueParticips = new Set(
            state.persones.map((p) => (p.particip || "").trim()).filter(Boolean)
        );
        uniqueParticips.add("No partícip");

        comboState.membre = Array.from(uniqueMembres).sort((a, b) => a.localeCompare(b, "ca"));
        comboState.particip = Array.from(uniqueParticips).sort((a, b) => a.localeCompare(b, "ca"));
    }

    function openComboMenu(inputEl, field) {
        const options = comboState[field] || [];
        comboState.activeInput = inputEl;
        comboState.activeField = field;

        const currentVal = (inputEl.value || "").trim();
        if (options.length === 0) {
            els.comboMenu.innerHTML = `<div class="combo-empty">Encara no hi ha valors informats en aquesta columna.</div>`;
        } else {
            els.comboMenu.innerHTML = options
                .map((opt) => {
                    const selectedClass = opt === currentVal ? " is-selected" : "";
                    return `<button type="button" class="combo-option${selectedClass}" data-value="${escapeAttr(opt)}">${escapeHtml(opt)}</button>`;
                })
                .join("");
        }

        const wrap = inputEl.closest(".combo-wrap") || inputEl;
        const rect = wrap.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const menuWidth = Math.max(rect.width, 240);

        els.comboMenu.style.width = `${menuWidth}px`;
        els.comboMenu.style.left = `${Math.min(rect.left, window.innerWidth - menuWidth - 12)}px`;
        els.comboMenu.classList.remove("hidden");

        const menuHeight = Math.min(els.comboMenu.scrollHeight, 240);
        if (spaceBelow < menuHeight + 8 && rect.top > menuHeight + 8) {
            els.comboMenu.style.top = `${rect.top - menuHeight - 4}px`;
        } else {
            els.comboMenu.style.top = `${rect.bottom + 4}px`;
        }
    }

    function closeComboMenu() {
        els.comboMenu.classList.add("hidden");
        comboState.activeInput = null;
        comboState.activeField = null;
    }

    function matchesSearch(text) {
        if (!state.searchQuery) return true;
        return (text || "").toLowerCase().includes(state.searchQuery);
    }

    function buildGhostRowHtml() {
        return `
            <tr class="ghost-row" data-ghost="true">
                <td class="col-check" title="Fila nova">+</td>
                <td class="cell-editable">
                    <input type="text" class="cell-input" data-field="nom" value="" placeholder="+ Escriu o enganxa aquí...">
                </td>
                <td class="cell-editable" data-cell="membre">
                    <div class="combo-wrap">
                        <input type="text" class="cell-input" data-field="membre" value="" placeholder="Membre OGS">
                        <button type="button" class="combo-toggle" data-action="toggle-combo" data-field="membre" tabindex="-1" title="Mostrar tots els membres">▾</button>
                    </div>
                </td>
                <td class="cell-editable">
                    <div class="combo-wrap">
                        <input type="text" class="cell-input" data-field="particip" value="" placeholder="Partícip o No partícip">
                        <button type="button" class="combo-toggle" data-action="toggle-combo" data-field="particip" tabindex="-1" title="Mostrar tots els partícips">▾</button>
                    </div>
                </td>
                <td class="cell-calculated col-zone-start" data-cell="dretVot">
                    <span class="cell-readonly muted">—</span>
                </td>
                <td class="cell-calculated num-col" data-cell="percentatge">
                    <span class="cell-readonly muted">—</span>
                </td>
                <td class="col-actions"></td>
            </tr>
        `;
    }

    function renderPersonesTable(computed) {
        const rows = computed.persones;
        const html = [];
        rows.forEach((p, idx) => {
            if (!matchesSearch(`${p.nom} ${p.membre} ${p.particip}`)) return;
            const errClass = p.isError ? "cf-error-red" : "";
            const pctClass = p.isError ? "num-col cell-error-val" : "num-col";

            const isSelected = state.selected.persones.has(idx);
            html.push(`
                <tr data-idx="${idx}" class="${isSelected ? "row-selected" : ""}">
                    <td class="col-check"><input type="checkbox" class="row-check" data-tab="persones" data-idx="${idx}" ${isSelected ? "checked" : ""}></td>
                    <td class="cell-editable">
                        <input type="text" class="cell-input" data-field="nom" value="${escapeAttr(p.nom)}" placeholder="Nom persona o No informat">
                    </td>
                    <td class="cell-editable ${errClass}" data-cell="membre">
                        <div class="combo-wrap">
                            <input type="text" class="cell-input" data-field="membre" value="${escapeAttr(p.membre)}" placeholder="Membre OGS">
                            <button type="button" class="combo-toggle" data-action="toggle-combo" data-field="membre" tabindex="-1" title="Mostrar tots els membres">▾</button>
                        </div>
                    </td>
                    <td class="cell-editable">
                        <div class="combo-wrap">
                            <input type="text" class="cell-input" data-field="particip" value="${escapeAttr(p.particip)}" placeholder="Partícip o No partícip">
                            <button type="button" class="combo-toggle" data-action="toggle-combo" data-field="particip" tabindex="-1" title="Mostrar tots els partícips">▾</button>
                        </div>
                    </td>
                    <td class="cell-calculated col-zone-start cell-jump ${errClass}" data-cell="dretVot" data-jump-tab="membres" data-jump-membre="${escapeAttr(p.membre)}" title="Clica per editar el dret de vot a Membres OGS">
                        <span class="cell-readonly">${escapeHtml(String(p.dretVotDisplay))}</span>
                    </td>
                    <td class="cell-calculated cell-jump ${pctClass}" data-cell="percentatge" data-jump-tab="membres" data-jump-membre="${escapeAttr(p.membre)}" title="Clica per editar el dret de vot a Membres OGS">
                        <span class="cell-readonly">${escapeHtml(p.percentatgeDisplay)}</span>
                    </td>
                    <td class="col-actions">
                        <button type="button" class="btn-delete-row" data-action="delete-person" title="Eliminar fila">
                            <i data-lucide="trash-2"></i>
                        </button>
                    </td>
                </tr>
            `);
        });

        if (!state.searchQuery) {
            html.push(buildGhostRowHtml());
        } else if (html.length === 0) {
            html.push(`<tr><td colspan="7" class="empty-state">Cap coincidència amb el filtre actual.</td></tr>`);
        }

        els.tbodyPersones.innerHTML = html.join("");
    }

    /**
     * Actualitza només les cel·les calculades de Persones OGS sense destruir els <input> actius.
     */
    function refreshPersonesCalculatedCells(computed) {
        const trs = els.tbodyPersones.querySelectorAll("tr[data-idx]");
        trs.forEach((tr) => {
            const idx = parseInt(tr.dataset.idx, 10);
            const p = computed.persones[idx];
            if (!p) return;

            const tdMembre = tr.querySelector('td[data-cell="membre"]');
            const tdVote = tr.querySelector('td[data-cell="dretVot"]');
            const tdPct = tr.querySelector('td[data-cell="percentatge"]');

            if (tdMembre) tdMembre.classList.toggle("cf-error-red", p.isError);
            if (tdVote) {
                tdVote.classList.toggle("cf-error-red", p.isError);
                tdVote.dataset.jumpMembre = p.membre || "";
                tdVote.querySelector(".cell-readonly").textContent = String(p.dretVotDisplay);
            }
            if (tdPct) {
                tdPct.classList.toggle("cell-error-val", p.isError);
                tdPct.dataset.jumpMembre = p.membre || "";
                tdPct.querySelector(".cell-readonly").textContent = p.percentatgeDisplay;
            }
        });
    }

    function renderMembresTable(computed) {
        const rows = computed.membres;
        if (rows.length === 0) {
            els.tbodyMembres.innerHTML = `
                <tr>
                    <td colspan="6" class="empty-state">
                        No hi ha membres. Afegeix files a <strong>Persones OGS</strong> i apareixeran aquí automàticament.
                    </td>
                </tr>`;
            return;
        }

        const html = [];
        rows.forEach((m, idx) => {
            if (!matchesSearch(`${m.membre} ${m.particip}`)) return;
            const selectClass = m.dretVot === "" ? "cell-select vote-empty" : "cell-select";
            const isSelected = state.selected.membres.has(idx);
            html.push(`
                <tr data-idx="${idx}" class="${isSelected ? "row-selected" : ""}">
                    <td class="col-check"><input type="checkbox" class="row-check" data-tab="membres" data-idx="${idx}" ${isSelected ? "checked" : ""}></td>
                    <td class="cell-calculated cell-jump" data-jump-tab="persones" data-jump-field="membre" data-jump-value="${escapeAttr(m.membre)}" title="Clica per anar al primer registre a Persones OGS"><span class="cell-readonly">${escapeHtml(m.membre)}</span></td>
                    <td class="cell-calculated cell-jump" data-jump-tab="persones" data-jump-field="particip" data-jump-value="${escapeAttr(m.particip)}" title="Clica per anar al primer registre a Persones OGS"><span class="cell-readonly">${escapeHtml(m.particip)}</span></td>
                    <td class="cell-editable col-zone-start">
                        <select class="${selectClass}" data-membre="${escapeAttr(m.membre)}">
                            <option value="" ${m.dretVot === "" ? "selected" : ""}>-- Pendent --</option>
                            <option value="SI" ${m.dretVot === "SI" ? "selected" : ""}>SI</option>
                            <option value="NO" ${m.dretVot === "NO" ? "selected" : ""}>NO</option>
                        </select>
                    </td>
                    <td class="cell-calculated col-zone-start cell-jump num-col" data-jump-tab="persones" data-jump-membre="${escapeAttr(m.membre)}" data-jump-particip="${escapeAttr(m.particip)}" title="Clica per veure les persones a Persones OGS"><span class="cell-readonly">${m.personesCount}</span></td>
                    <td class="cell-calculated cell-jump num-col" data-jump-tab="persones" data-jump-membre="${escapeAttr(m.membre)}" data-jump-particip="${escapeAttr(m.particip)}" title="Clica per veure els percentatges a Persones OGS"><span class="cell-readonly">${m.percentatgeDisplay}</span></td>
                </tr>
            `);
        });

        els.tbodyMembres.innerHTML = html.length
            ? html.join("")
            : `<tr><td colspan="6" class="empty-state">Cap coincidència amb el filtre actual.</td></tr>`;
    }

    function renderParticipsTable(computed) {
        const rows = computed.particips;
        if (rows.length === 0) {
            els.tbodyParticips.innerHTML = `
                <tr>
                    <td colspan="4" class="empty-state">
                        No hi ha partícips. Afegeix files a <strong>Persones OGS</strong> i apareixeran aquí automàticament.
                    </td>
                </tr>`;
            return;
        }

        const html = [];
        rows.forEach((p, idx) => {
            if (!matchesSearch(p.particip)) return;
            const isSelected = state.selected.particips.has(idx);
            html.push(`
                <tr data-idx="${idx}" class="${isSelected ? "row-selected" : ""}">
                    <td class="col-check"><input type="checkbox" class="row-check" data-tab="particips" data-idx="${idx}" ${isSelected ? "checked" : ""}></td>
                    <td class="cell-calculated cell-jump" data-jump-tab="persones" data-jump-field="particip" data-jump-value="${escapeAttr(p.particip)}" title="Clica per anar al primer registre a Persones OGS"><span class="cell-readonly">${escapeHtml(p.particip)}</span></td>
                    <td class="cell-calculated cell-jump num-col" data-jump-tab="persones" data-jump-field="particip" data-jump-value="${escapeAttr(p.particip)}" title="Clica per veure les persones a Persones OGS"><span class="cell-readonly">${p.numPersones}</span></td>
                    <td class="cell-calculated cell-jump num-col" data-jump-tab="membres" data-jump-particip="${escapeAttr(p.particip)}" title="Clica per veure els membres a Membres OGS"><span class="cell-readonly">${p.percentatgeDisplay}</span></td>
                </tr>
            `);
        });

        els.tbodyParticips.innerHTML = html.length
            ? html.join("")
            : `<tr><td colspan="4" class="empty-state">Cap coincidència amb el filtre actual.</td></tr>`;
    }

    function renderAll() {
        const computed = getComputed();
        updateHeaderAndKPIs(computed);
        updateDatalists(computed);
        renderPersonesTable(computed);
        renderMembresTable(computed);
        renderParticipsTable(computed);
        updateSelectionUI();
        if (window.lucide) lucide.createIcons();
    }

    function switchTab(tabName) {
        state.activeTab = tabName;
        document.querySelectorAll(".tab-btn").forEach((btn) => {
            const isActive = btn.dataset.tab === tabName;
            btn.classList.toggle("active", isActive);
            btn.setAttribute("aria-selected", isActive ? "true" : "false");
        });
        document.querySelectorAll(".tab-panel").forEach((panel) => {
            panel.classList.toggle("active", panel.id === `panel-${tabName}`);
        });
        els.btnAddVacants.classList.toggle("hidden", tabName !== "persones");
        updateSelectionUI();
    }

    function addEmptyPersonRow(focusNew = true) {
        switchTab("persones");
        if (state.searchQuery) {
            state.searchQuery = "";
            els.tableSearch.value = "";
            renderAll();
        }
        if (focusNew) {
            const ghostInput = els.tbodyPersones.querySelector("tr.ghost-row input[data-field='nom']");
            if (ghostInput) {
                ghostInput.scrollIntoView({ block: "center", behavior: "smooth" });
                ghostInput.focus();
            }
        }
    }

    // =========================================================================
    // API Modal Logic
    // =========================================================================
    async function openApiModal(forceRefresh = false) {
        els.apiModal.classList.remove("hidden");
        if (RSP.Api.hasData() && !forceRefresh) {
            showApiPicker();
            return;
        }

        els.apiLoadingState.classList.remove("hidden");
        els.apiErrorState.classList.add("hidden");
        els.apiPickerContent.classList.add("hidden");

        try {
            state.apiEntities = await RSP.Api.syncAll((msg) => {
                els.apiLoadingText.textContent = msg;
            });
            showApiPicker();
        } catch (err) {
            els.apiLoadingState.classList.add("hidden");
            els.apiErrorState.classList.remove("hidden");
            els.apiErrorText.textContent = `Error connectant amb l'API de Dades Obertes: ${err.message}`;
        }
    }

    function showApiPicker() {
        els.apiLoadingState.classList.add("hidden");
        els.apiErrorState.classList.add("hidden");
        els.apiPickerContent.classList.remove("hidden");
        renderApiEntityList(els.apiEntitySearch.value);
        setTimeout(() => els.apiEntitySearch.focus(), 50);
    }

    function renderApiEntityList(query = "") {
        const q = (query || "").trim().toLowerCase();
        const filtered = state.apiEntities.filter(
            ([id, name]) => !q || name.toLowerCase().includes(q) || id.includes(q)
        );

        els.apiEntityCount.textContent = `${filtered.length} entitats trobades`;

        const slice = filtered.slice(0, 150);
        els.apiEntityList.innerHTML = slice
            .map(
                ([id, name]) => `
                <button type="button" class="entity-item" data-entity-id="${escapeAttr(id)}">
                    <span class="entity-name">${escapeHtml(name)}</span>
                    <span class="entity-id">Reg. ${escapeHtml(id)}</span>
                </button>`
            )
            .join("");

        if (filtered.length > 150) {
            els.apiEntityList.innerHTML += `<div class="empty-state" style="padding:12px !important;">Mostrant les primeres 150 entitats. Escriu per afinar la cerca.</div>`;
        } else if (filtered.length === 0) {
            els.apiEntityList.innerHTML = `<div class="empty-state">Cap entitat trobada amb aquest criteri.</div>`;
        }
    }

    function selectApiEntity(entityId) {
        const data = RSP.Api.buildEntityRows(entityId);
        state.entityId = data.entityId;
        state.entityName = data.entityName;
        state.persones = data.persones;
        state.membresVotes = data.membresVotes;
        state.selected.persones.clear();
        state.selected.membres.clear();
        state.selected.particips.clear();
        saveState();

        els.apiModal.classList.add("hidden");
        switchTab("persones");
        renderAll();
        showToast(`Carregades ${data.persones.length} files de "${data.entityName}"`, "success");
    }

    // =========================================================================
    // Event Binding
    // =========================================================================
    function bindEvents() {
        // Tabs
        document.querySelectorAll(".tab-btn").forEach((btn) => {
            btn.addEventListener("click", () => switchTab(btn.dataset.tab));
        });

        els.btnGoMembres.addEventListener("click", () => switchTab("membres"));

        // Search filter
        els.tableSearch.addEventListener("input", (e) => {
            state.searchQuery = e.target.value.trim().toLowerCase();
            const computed = getComputed();
            renderPersonesTable(computed);
            renderMembresTable(computed);
            renderParticipsTable(computed);
            if (window.lucide) lucide.createIcons();
        });

        // Modal "Afegir n files vacants"
        const closeVacantsModal = () => els.vacantsModal.classList.add("hidden");
        els.btnAddVacants.addEventListener("click", () => {
            updateDatalists(getComputed());
            els.vacantsMembresList.innerHTML = comboState.membre
                .map((m) => `<option value="${escapeAttr(m)}">`)
                .join("");
            els.vacantsParticipsList.innerHTML = comboState.particip
                .map((p) => `<option value="${escapeAttr(p)}">`)
                .join("");
            els.vacantsCount.value = "1";
            els.vacantsMembre.value = "";
            els.vacantsParticip.value = "";
            els.vacantsModal.classList.remove("hidden");
            setTimeout(() => {
                els.vacantsCount.focus();
                els.vacantsCount.select();
            }, 30);
        });
        els.btnCloseVacantsModal.addEventListener("click", closeVacantsModal);
        els.btnCancelVacants.addEventListener("click", closeVacantsModal);
        els.vacantsModal.addEventListener("click", (e) => {
            if (e.target === els.vacantsModal) closeVacantsModal();
        });
        els.vacantsForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const count = parseInt(els.vacantsCount.value, 10);
            if (!Number.isInteger(count) || count < 1) {
                showToast("Introdueix un número de persones vàlid (mínim 1).", "error");
                els.vacantsCount.focus();
                return;
            }
            const membre = els.vacantsMembre.value.trim();
            const particip = els.vacantsParticip.value.trim();
            for (let i = 0; i < count; i++) {
                state.persones.push({ nom: "No informat", membre, particip });
            }
            saveState();
            closeVacantsModal();
            switchTab("persones");
            renderAll();
            showToast(
                count === 1 ? "Afegida 1 fila" : `Afegides ${count} files`,
                "success"
            );
        });

        // Inline editing on Persones OGS (including promoting ghost row)
        els.tbodyPersones.addEventListener("input", (e) => {
            const input = e.target.closest("input[data-field]");
            if (!input) return;
            const tr = input.closest("tr");
            if (!tr) return;

            if (tr.dataset.ghost === "true") {
                const newIdx = state.persones.length;
                state.persones.push({ nom: "", membre: "", particip: "" });
                delete tr.dataset.ghost;
                tr.classList.remove("ghost-row");
                tr.dataset.idx = String(newIdx);
                const tdCheck = tr.querySelector(".col-check");
                if (tdCheck) {
                    tdCheck.removeAttribute("title");
                    tdCheck.innerHTML = `<input type="checkbox" class="row-check" data-tab="persones" data-idx="${newIdx}">`;
                }
                const tdVote = tr.querySelector('td[data-cell="dretVot"]');
                const tdPct = tr.querySelector('td[data-cell="percentatge"]');
                if (tdVote) {
                    tdVote.classList.add("cell-jump");
                    tdVote.dataset.jumpTab = "membres";
                    tdVote.title = "Clica per editar el dret de vot a Membres OGS";
                    tdVote.querySelector(".cell-readonly").classList.remove("muted");
                }
                if (tdPct) {
                    tdPct.classList.add("cell-jump");
                    tdPct.dataset.jumpTab = "membres";
                    tdPct.title = "Clica per editar el dret de vot a Membres OGS";
                    tdPct.querySelector(".cell-readonly").classList.remove("muted");
                }
                const tdActions = tr.querySelector(".col-actions");
                if (tdActions) {
                    tdActions.innerHTML = `<button type="button" class="btn-delete-row" data-action="delete-person" title="Eliminar fila"><i data-lucide="trash-2"></i></button>`;
                    if (window.lucide) lucide.createIcons({ attrs: {}, nameAttr: "data-lucide", root: tdActions });
                }
                els.tbodyPersones.insertAdjacentHTML("beforeend", buildGhostRowHtml());
            }

            const idx = parseInt(tr.dataset.idx, 10);
            const field = input.dataset.field;
            if (!state.persones[idx]) return;

            state.persones[idx][field] = input.value;
            saveState();

            const computed = getComputed();
            updateHeaderAndKPIs(computed);
            refreshPersonesCalculatedCells(computed);
            renderMembresTable(computed);
            renderParticipsTable(computed);
        });

        els.tbodyPersones.addEventListener("change", (e) => {
            if (e.target.matches("input[data-field='membre'], input[data-field='particip']")) {
                updateDatalists(getComputed());
            }
        });

        els.tbodyPersones.addEventListener("keydown", (e) => {
            if (e.key === "ArrowDown" && e.target.matches("input[data-field='membre'], input[data-field='particip']")) {
                e.preventDefault();
                updateDatalists(getComputed());
                openComboMenu(e.target, e.target.dataset.field);
                return;
            }
            if (e.key === "Escape") {
                closeComboMenu();
                return;
            }
            if (e.key === "Enter") {
                closeComboMenu();
                const tr = e.target.closest("tr[data-idx]");
                if (tr && parseInt(tr.dataset.idx, 10) === state.persones.length - 1) {
                    e.preventDefault();
                    addEmptyPersonRow(true);
                }
            }
        });

        els.tbodyPersones.addEventListener("click", (e) => {
            const comboBtn = e.target.closest("button[data-action='toggle-combo']");
            if (comboBtn) {
                e.stopPropagation();
                const wrap = comboBtn.closest(".combo-wrap");
                const input = wrap ? wrap.querySelector("input[data-field]") : null;
                if (!input) return;
                if (!els.comboMenu.classList.contains("hidden") && comboState.activeInput === input) {
                    closeComboMenu();
                } else {
                    updateDatalists(getComputed());
                    openComboMenu(input, comboBtn.dataset.field);
                    input.focus();
                }
                return;
            }

            const jumpCell = e.target.closest("td.cell-jump[data-jump-tab]");
            if (jumpCell) {
                jumpToPropagatedSource(jumpCell);
                return;
            }

            const btn = e.target.closest("button[data-action='delete-person']");
            if (!btn) return;
            const tr = btn.closest("tr[data-idx]");
            if (!tr) return;
            const idx = parseInt(tr.dataset.idx, 10);
            state.persones.splice(idx, 1);
            state.selected.persones.clear();
            saveState();
            renderAll();
        });

        els.comboMenu.addEventListener("click", (e) => {
            const optBtn = e.target.closest(".combo-option[data-value]");
            if (!optBtn || !comboState.activeInput) return;
            const input = comboState.activeInput;
            input.value = optBtn.dataset.value;
            input.dispatchEvent(new Event("input", { bubbles: true }));
            updateDatalists(getComputed());
            closeComboMenu();
            input.focus();
        });

        document.addEventListener("click", (e) => {
            if (
                !els.comboMenu.classList.contains("hidden") &&
                !e.target.closest("#comboMenu") &&
                !e.target.closest("button[data-action='toggle-combo']")
            ) {
                closeComboMenu();
            }
        });

        // Multi-row / multi-column Excel paste on Persones OGS (nom, membre, particip only)
        els.tbodyPersones.addEventListener("paste", (e) => {
            const input = e.target.closest("input[data-field]");
            if (!input) return;
            const tr = input.closest("tr");
            if (!tr) return;

            const text = (e.clipboardData || window.clipboardData)?.getData("text/plain") || "";
            if (!text.includes("\n") && !text.includes("\t")) return; // enganxat simple normal

            e.preventDefault();
            const grid = parseClipboardGrid(text);
            if (grid.length === 0) return;

            const editableFields = ["nom", "membre", "particip"];
            const startRow = tr.dataset.ghost === "true"
                ? state.persones.length
                : parseInt(tr.dataset.idx, 10);
            const startCol = editableFields.indexOf(input.dataset.field);
            if (startCol === -1 || Number.isNaN(startRow)) return;

            grid.forEach((cols, rOffset) => {
                const targetRow = startRow + rOffset;
                while (targetRow >= state.persones.length) {
                    state.persones.push({ nom: "", membre: "", particip: "" });
                }
                cols.forEach((val, cOffset) => {
                    const targetCol = startCol + cOffset;
                    if (targetCol < editableFields.length) {
                        state.persones[targetRow][editableFields[targetCol]] = val.trim();
                    }
                });
            });

            saveState();
            renderAll();
            showToast(`Enganxades ${grid.length} files a Persones OGS`, "success");
        });

        // Editing Dret de vot & jump-to-source in Membres OGS
        els.tbodyMembres.addEventListener("change", (e) => {
            const select = e.target.closest("select[data-membre]");
            if (!select) return;
            const membreName = select.dataset.membre;
            state.membresVotes[membreName] = select.value;
            saveState();
            renderAll();
        });

        els.tbodyMembres.addEventListener("click", (e) => {
            const jumpCell = e.target.closest("td.cell-jump[data-jump-tab]");
            if (jumpCell) jumpToPropagatedSource(jumpCell);
        });

        els.tbodyMembres.addEventListener("paste", (e) => {
            const select = e.target.closest("select[data-membre]");
            if (!select) return;
            const tr = select.closest("tr");
            if (!tr) return;

            const text = (e.clipboardData || window.clipboardData)?.getData("text/plain") || "";
            const grid = parseClipboardGrid(text);
            if (grid.length === 0) return;

            e.preventDefault();
            const allSelects = Array.from(els.tbodyMembres.querySelectorAll("select[data-membre]"));
            const startIdx = allSelects.indexOf(select);
            if (startIdx === -1) return;

            let updated = 0;
            grid.forEach((cols, rOffset) => {
                const targetSelect = allSelects[startIdx + rOffset];
                if (!targetSelect) return;
                const raw = (cols[0] || "").trim().toLowerCase();
                let normalized = null;
                if (raw === "si" || raw === "sí" || raw === "1") normalized = "SI";
                else if (raw === "no" || raw === "0") normalized = "NO";
                else if (raw === "") normalized = "";

                if (normalized !== null) {
                    state.membresVotes[targetSelect.dataset.membre] = normalized;
                    updated++;
                }
            });

            saveState();
            renderAll();
            showToast(`Actualitzat Dret de vot en ${updated} files`, "success");
        });

        // Jump-to-source in Partícips
        els.tbodyParticips.addEventListener("click", (e) => {
            const jumpCell = e.target.closest("td.cell-jump[data-jump-tab]");
            if (jumpCell) jumpToPropagatedSource(jumpCell);
        });

        // Header actions
        els.btnLoadAPI.addEventListener("click", () => openApiModal(false));

        els.btnImportExcel.addEventListener("click", () => {
            els.excelFileInput.value = "";
            els.excelFileInput.click();
        });

        els.excelFileInput.addEventListener("change", async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
                const data = await RSP.ExcelExport.importFile(file);
                state.entityId = null;
                state.entityName = data.entityName;
                state.persones = data.persones;
                state.membresVotes = data.membresVotes;
                state.selected.persones.clear();
                state.selected.membres.clear();
                state.selected.particips.clear();
                saveState();
                switchTab("persones");
                renderAll();
                showToast(`Carregades ${data.persones.length} files de "${file.name}"`, "success");
            } catch (err) {
                showToast(err.message || "Error llegint el fitxer Excel", "error");
            }
        });

        els.btnNewBlank.addEventListener("click", () => {
            if (
                state.persones.length > 0 &&
                !confirm("Vols començar una taula en blanc? Es perdran les dades actuals no exportades.")
            ) {
                return;
            }
            state.entityId = null;
            state.entityName = "";
            state.persones = [{ nom: "", membre: "", particip: "" }];
            state.membresVotes = {};
            state.selected.persones.clear();
            state.selected.membres.clear();
            state.selected.particips.clear();
            saveState();
            switchTab("persones");
            renderAll();
            showToast("Taula en blanc iniciada");
        });

        els.btnExportExcel.addEventListener("click", async () => {
            if (state.persones.length === 0) {
                showToast("Afegeix almenys una fila abans de descarregar l'Excel.", "error");
                return;
            }
            try {
                const computed = getComputed();
                await RSP.ExcelExport.download(state.entityName, computed);
                showToast("Excel descarregat correctament!", "success");
            } catch (err) {
                showToast(err.message || "Error generant l'Excel", "error");
            }
        });

        els.btnToggleTheme.addEventListener("click", () => {
            const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
            applyTheme(current === "dark" ? "light" : "dark", true);
        });

        // Modal events
        els.btnCloseApiModal.addEventListener("click", () => els.apiModal.classList.add("hidden"));
        els.apiModal.addEventListener("click", (e) => {
            if (e.target === els.apiModal) els.apiModal.classList.add("hidden");
        });
        els.btnRetryApi.addEventListener("click", () => openApiModal(true));
        els.btnRefreshApi.addEventListener("click", () => openApiModal(true));
        els.apiEntitySearch.addEventListener("input", (e) => renderApiEntityList(e.target.value));
        els.apiEntityList.addEventListener("click", (e) => {
            const item = e.target.closest(".entity-item[data-entity-id]");
            if (item) selectApiEntity(item.dataset.entityId);
        });

        // Row selection events (checkboxes + select all + action bar + shortcuts)
        [
            { tab: "persones", tbody: els.tbodyPersones, selectAll: els.selectAllPersones },
            { tab: "membres", tbody: els.tbodyMembres, selectAll: els.selectAllMembres },
            { tab: "particips", tbody: els.tbodyParticips, selectAll: els.selectAllParticips }
        ].forEach(({ tab, tbody, selectAll }) => {
            tbody.addEventListener("click", (e) => {
                const cb = e.target.closest("input.row-check");
                if (!cb) return;
                handleRowCheckboxClick(tab, tbody, cb, e);
            });

            selectAll.addEventListener("change", () => {
                const checks = tbody.querySelectorAll("input.row-check");
                checks.forEach((cb) => {
                    const idx = parseInt(cb.dataset.idx, 10);
                    if (selectAll.checked) state.selected[tab].add(idx);
                    else state.selected[tab].delete(idx);
                    cb.checked = selectAll.checked;
                    const tr = cb.closest("tr");
                    if (tr) tr.classList.toggle("row-selected", selectAll.checked);
                });
                updateSelectionUI();
            });
        });

        els.btnCopySelected.addEventListener("click", copySelectedRowsToClipboard);
        els.btnDeleteSelected.addEventListener("click", deleteSelectedPersonesRows);
        els.btnClearSelection.addEventListener("click", () => {
            state.selected[state.activeTab].clear();
            state.lastCheckedIdx[state.activeTab] = null;
            renderAll();
        });

        document.addEventListener("keydown", (e) => {
            const tag = document.activeElement?.tagName;
            const isEditingText = tag === "INPUT" && document.activeElement.type !== "checkbox";
            if (isEditingText || tag === "TEXTAREA" || tag === "SELECT") return;

            const sel = state.selected[state.activeTab];
            if (!sel || sel.size === 0) return;

            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
                e.preventDefault();
                copySelectedRowsToClipboard();
            } else if ((e.key === "Delete" || e.key === "Backspace") && state.activeTab === "persones") {
                e.preventDefault();
                deleteSelectedPersonesRows();
            }
        });
    }

    function handleRowCheckboxClick(tab, tbody, cb, event) {
        const checks = Array.from(tbody.querySelectorAll("input.row-check"));
        const pos = checks.indexOf(cb);
        const set = state.selected[tab];

        if (event.shiftKey && state.lastCheckedIdx[tab] !== null && pos !== -1) {
            const start = Math.min(state.lastCheckedIdx[tab], pos);
            const end = Math.max(state.lastCheckedIdx[tab], pos);
            const shouldCheck = cb.checked;
            for (let i = start; i <= end; i++) {
                const c = checks[i];
                const idx = parseInt(c.dataset.idx, 10);
                if (shouldCheck) set.add(idx);
                else set.delete(idx);
                c.checked = shouldCheck;
                const tr = c.closest("tr");
                if (tr) tr.classList.toggle("row-selected", shouldCheck);
            }
        } else {
            const idx = parseInt(cb.dataset.idx, 10);
            if (cb.checked) set.add(idx);
            else set.delete(idx);
            const tr = cb.closest("tr");
            if (tr) tr.classList.toggle("row-selected", cb.checked);
        }

        state.lastCheckedIdx[tab] = pos;
        updateSelectionUI();
    }

    function updateSelectionUI() {
        const tab = state.activeTab;
        const set = state.selected[tab];
        const count = set ? set.size : 0;

        els.selectionBar.classList.toggle("hidden", count === 0);
        els.selectionCountText.textContent = count === 1 ? "1 fila seleccionada" : `${count} files seleccionades`;
        els.btnDeleteSelected.classList.toggle("hidden", tab !== "persones");

        const syncSelectAll = (tabName, tbody, selectAllEl) => {
            const checks = Array.from(tbody.querySelectorAll("input.row-check"));
            if (checks.length === 0) {
                selectAllEl.checked = false;
                selectAllEl.indeterminate = false;
                return;
            }
            const checkedCount = checks.filter((c) => state.selected[tabName].has(parseInt(c.dataset.idx, 10))).length;
            selectAllEl.checked = checkedCount === checks.length;
            selectAllEl.indeterminate = checkedCount > 0 && checkedCount < checks.length;
        };

        syncSelectAll("persones", els.tbodyPersones, els.selectAllPersones);
        syncSelectAll("membres", els.tbodyMembres, els.selectAllMembres);
        syncSelectAll("particips", els.tbodyParticips, els.selectAllParticips);
    }

    async function copySelectedRowsToClipboard() {
        const tab = state.activeTab;
        const indices = Array.from(state.selected[tab]).sort((a, b) => a - b);
        if (indices.length === 0) return;

        const computed = getComputed();
        let lines = [];

        if (tab === "persones") {
            lines = indices
                .map((i) => computed.persones[i])
                .filter(Boolean)
                .map((p) => [p.nom || "", p.membre || "", p.particip || "", p.dretVotDisplay, p.percentatgeDisplay].join("\t"));
        } else if (tab === "membres") {
            lines = indices
                .map((i) => computed.membres[i])
                .filter(Boolean)
                .map((m) => [m.membre || "", m.particip || "", m.dretVot || "", m.personesCount, m.percentatgeDisplay].join("\t"));
        } else if (tab === "particips") {
            lines = indices
                .map((i) => computed.particips[i])
                .filter(Boolean)
                .map((p) => [p.particip || "", p.numPersones, p.percentatgeDisplay].join("\t"));
        }

        const tsv = lines.join("\n");
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(tsv);
            } else {
                const ta = document.createElement("textarea");
                ta.value = tsv;
                ta.style.position = "fixed";
                ta.style.opacity = "0";
                document.body.appendChild(ta);
                ta.select();
                document.execCommand("copy");
                document.body.removeChild(ta);
            }
            showToast(`Copiades ${lines.length} files al porta-retalls (llestes per enganxar a Excel)`, "success");
        } catch (err) {
            showToast("No s'ha pogut copiar al porta-retalls", "error");
        }
    }

    function deleteSelectedPersonesRows() {
        const indices = Array.from(state.selected.persones).sort((a, b) => b - a);
        if (indices.length === 0) return;
        indices.forEach((idx) => {
            if (idx >= 0 && idx < state.persones.length) {
                state.persones.splice(idx, 1);
            }
        });
        state.selected.persones.clear();
        state.lastCheckedIdx.persones = null;
        saveState();
        renderAll();
        showToast(`Eliminades ${indices.length} files`, "success");
    }

    function parseClipboardGrid(text) {
        const cleaned = String(text || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\n+$/, "");
        if (!cleaned) return [];
        return cleaned.split("\n").map((line) => line.split("\t"));
    }

    function jumpToPropagatedSource(jumpCell) {
        const targetTab = jumpCell.dataset.jumpTab;
        if (!targetTab) return;

        const findTarget = () => {
            if (targetTab === "membres") {
                const membreVal = (jumpCell.dataset.jumpMembre || "").trim();
                const participVal = (jumpCell.dataset.jumpParticip || "").trim();
                if (membreVal) {
                    const selects = els.tbodyMembres.querySelectorAll("select[data-membre]");
                    return Array.from(selects).find((s) => (s.dataset.membre || "").trim() === membreVal) || null;
                }
                if (participVal) {
                    const rows = els.tbodyMembres.querySelectorAll("tr");
                    for (const tr of rows) {
                        const pCell = tr.querySelector('td[data-jump-field="particip"]');
                        if (pCell && (pCell.dataset.jumpValue || "").trim() === participVal) {
                            return tr.querySelector("select[data-membre]") || tr;
                        }
                    }
                }
                return null;
            }
            if (targetTab === "persones") {
                const membreVal = jumpCell.dataset.jumpMembre;
                const participVal = jumpCell.dataset.jumpParticip;
                if (membreVal !== undefined && participVal !== undefined) {
                    const rows = els.tbodyPersones.querySelectorAll("tr[data-idx]");
                    for (const tr of rows) {
                        const mInp = tr.querySelector('input[data-field="membre"]');
                        const pInp = tr.querySelector('input[data-field="particip"]');
                        if (
                            mInp && pInp &&
                            mInp.value.trim() === membreVal.trim() &&
                            pInp.value.trim() === participVal.trim()
                        ) {
                            return tr.querySelector('input[data-field="nom"]') || mInp;
                        }
                    }
                    return null;
                }
                const field = jumpCell.dataset.jumpField;
                const val = (jumpCell.dataset.jumpValue || "").trim();
                const inputs = els.tbodyPersones.querySelectorAll(`input[data-field="${field}"]`);
                return Array.from(inputs).find((inp) => (inp.value || "").trim() === val) || null;
            }
            return null;
        };

        switchTab(targetTab);
        let targetEl = findTarget();
        if (!targetEl && state.searchQuery) {
            state.searchQuery = "";
            els.tableSearch.value = "";
            renderAll();
            targetEl = findTarget();
        }
        if (targetEl) {
            targetEl.scrollIntoView({ block: "center", behavior: "smooth" });
            targetEl.focus();
            if (typeof targetEl.select === "function") targetEl.select();
        }
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function escapeAttr(str) {
        return escapeHtml(str).replace(/'/g, "&#39;");
    }

    function applyTheme(theme, persist = false) {
        const isDark = theme === "dark";
        document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
        if (persist) {
            try {
                localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
            } catch (e) {}
        }
        if (els.btnToggleTheme) {
            els.btnToggleTheme.innerHTML = `<i data-lucide="${isDark ? "sun" : "moon"}"></i>`;
            els.btnToggleTheme.title = isDark ? "Canviar a mode clar" : "Canviar a mode fosc";
            if (window.lucide) lucide.createIcons({ root: els.btnToggleTheme });
        }
    }

    function initTheme() {
        let saved = null;
        try {
            saved = localStorage.getItem(THEME_KEY);
        } catch (e) {}
        const preferredDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
        applyTheme(saved || (preferredDark ? "dark" : "light"), false);
    }

    function init() {
        cacheDom();
        initTheme();
        loadState();
        bindEvents();
        renderAll();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})(window.RSP);
