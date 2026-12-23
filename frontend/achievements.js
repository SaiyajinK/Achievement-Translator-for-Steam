import { ICON_HOVER, ICON_NORMAL } from './icons';
import { STEAM_LANGUAGES, MY_TAB_NAMES, buttonLabel, originalButtonLabel, getLanguage, normalizeText } from './locales';

	const BUTTON_ID = "at-achievement-translate";
	const CSS_ID = "at-achievement-style";
	const LIBRARY_SELECTOR = "[class~=\"AchievementsOverlayContainer\"] [class~=\"AchievementsPageContainer\"]";
	const LIBRARY_PAGE_SELECTOR = "[class~=\"AchievementsPage\"], [class~=\"_0QXPdJFkA68-\"]";
	const OVERLAY_BODY_SELECTOR = "[class~=\"OverlayPopupBody\"], [class~=\"SxNtKCK28Es-\"]";
	const ACHIEVEMENT_TABLE_SELECTOR = "[class~=\"AchievementsTable\"], [class~=\"mO--At6y9Bk-\"]";
	const ACHIEVEMENT_ROW_SELECTOR = "[class~=\"AchievementRow\"], [class~=\"FG2fskqwjdY-\"]";
	const DESKTOP_PANEL_SELECTOR = "[class~=\"DesktopPanel\"], [class~=\"zkgtVT8rcpY-\"]";
	const ACHIEVEMENT_HEADING_SELECTOR = "h1[class~=\"Heading\"], h1[class~=\"RQiiCbyKjEE-\"], h1[class~=\"CYJ1C2fZ7fQ-\"], h1[class~=\"x5JNDi1xGVU-\"], h1[class~=\"bz4--FVE6gI-\"], h1[class~=\"_2ud3T-rgVWM-\"]";
	const ACHIEVEMENT_TEXT_SELECTOR = "[class~=\"Text\"], [class~=\"gpsGqMUNmEk-\"], [class~=\"Jyj0QiKgpFc-\"], [class~=\"PItKbEYis-o-\"], [class~=\"yBEtdT3lf6U-\"], [class~=\"ZoCZEWLduxk-\"], [class~=\"Jdh5xEDKkUY-\"], [class~=\"DnlJfaF8AAs-\"], [class~=\"_16cCO2VPXRc-\"], [class~=\"vAZbCg4tuXM-\"], [class~=\"cEhrtIM4JnM-\"], [class~=\"_68XkHqywkY4-\"], [class~=\"-yXLRMT9VYI-\"], [class~=\"XdrecRFvT7Y-\"], [class~=\"-GD-brDCagI-\"], [class~=\"HbWiruX3Cmw-\"], [class~=\"gUmyoD6WNJo-\"], [class~=\"F7iP2sHuEyY-\"], [class~=\"Q4xy37VWms4-\"], [class~=\"JJWOk--VgGc-\"], [class~=\"judkNVDI3a4-\"], [class~=\"SKNyDw8i0-E-\"], [class~=\"x33wTzZ7xXI-\"], [class~=\"ID5BNxSGHBI-\"], [class~=\"Bsxl8IYhsBo-\"], [class~=\"kFEWpnkuEBw-\"]";
	const MODERN_BUTTON_ROW_ID = "at-achievement-button-row";
	const OVERLAY_ACHIEVEMENTS_SELECTOR = ":is([class~=\"OverlayPopup\"], [class~=\"i3MwXyLhj00-\"], [class~=\"a924d-UhvAk-\"]):is(.Achievements, [class~=\"OverlayAchievements\"], [class~=\"_5aS7TMB35j4-\"], [class~=\"RSHVZvm-VhI-\"], [class~=\"ZIP-MWMiskE-\"])";
	const OVERLAY_TABS_SELECTOR = ":is([class~=\"AchievementTabs\"], [class~=\"WBQbEjeAHww-\"])";
	const TAB_SELECTOR = OVERLAY_TABS_SELECTOR + " [role=\"tablist\"] [role=\"tab\"]";
	const SESSION_CACHE = /* @__PURE__ */ new Map();
	const LOAD_REQUESTS = /* @__PURE__ */ new Map();
	const pendingCacheTranslations = new WeakMap();
	function createAchievementTranslator() {
		const translatedViews = new WeakMap();
		function viewState(cache) {
			let state = translatedViews.get(cache);
			if (!state) translatedViews.set(cache, state = { progress: false, my: false, global: false });
			return state;
		}
		const APP_ID_CACHE = /* @__PURE__ */ new Map();
		const TAB_LANGUAGE_STATUS = /* @__PURE__ */ new Map();
		const REACT_OVERLAY_APPIDS = /* @__PURE__ */ new WeakMap();
		let mountedOverlayDocument = null;
		let overlayMountVersion = 0;
		let allowModernPopup = false;
		let activeDocument = null;
		let activeGame = "";
		let activeTab = null;
		let language = null;
		let cachedLanguage = null;
		let button = null;
		let currentPromise = null;
		let inProgress = false;
		let progressDone = 0;
		let progressTotal = 0;
		let detectionVersion = 0;
		let observer = null;
		let refreshTimer = null;
		let monitorTimer = null;
		function steamWindow() {
			return activeDocument?.defaultView || null;
		}
		function gameOverlayBody(doc) {
			const body = doc?.body;
			if (body?.matches(OVERLAY_BODY_SELECTOR)) return body;
			if (body?.classList.contains("ModalDialogBody") &&
				(doc === mountedOverlayDocument || body.querySelector("#popup_target [data-achievement-translator-overlay-marker]"))) return body;
			return null;
		}
		function libraryAchievements(doc) {
			for (const page of doc.querySelectorAll(LIBRARY_PAGE_SELECTOR)) {
				if (!gameOverlayBody(doc) && !page.closest(OVERLAY_BODY_SELECTOR)) return page.closest('[class~="AchievementsPageContainer"]') || page;
			}
			return null;
		}
		function modernAchievements(doc) {
			const body = gameOverlayBody(doc);
			const popup = body?.querySelector(OVERLAY_ACHIEVEMENTS_SELECTOR);
			if (popup) return popup;
			const target = body?.querySelector("#popup_target");
			if (target?.querySelector(ACHIEVEMENT_TABLE_SELECTOR)) return target;
			return allowModernPopup ? libraryAchievements(doc) : null;
		}
		function overlay() {
			if (!activeDocument) return null;
			const modernPage = modernAchievements(activeDocument);
			if (modernPage) return modernPage;
			if (libraryAchievements(activeDocument)) return null;
			const library = activeDocument.querySelector(LIBRARY_SELECTOR);
			if (library) return library;
			const game = gameOverlayBody(activeDocument);
			return game?.querySelector(OVERLAY_TABS_SELECTOR + " [role=\"tablist\"] [role=\"tab\"]") ? game : null;
		}
		function isGameOverlay() {
			return !!gameOverlayBody(activeDocument);
		}
		function isNewAchievementsPage() {
			return !!activeDocument && !!modernAchievements(activeDocument);
		}
		/** Insert a full row after the toolbar that contains the switches and filter. */
		function modernButtonAnchor() {
			const popup = overlay();
			if (popup && isGameOverlay()) {
				const table = popup.querySelector(ACHIEVEMENT_TABLE_SELECTOR);
				if (!table?.parentElement) return null;
				let section = table.previousElementSibling;
				while (section) {
					if (section.querySelectorAll("[role=\"switch\"]").length >= 2) return section;
					section = section.previousElementSibling;
				}
				return table;
			}
			const panel = popup?.querySelector(DESKTOP_PANEL_SELECTOR) || popup;
			const filter = panel?.querySelector("[role=\"combobox\"]");
			const fallback = popup?.querySelector(ACHIEVEMENT_TABLE_SELECTOR) ?? null;
			if (!panel || !filter) return fallback;
			const firstSwitch = panel.querySelector("[role=\"switch\"]");
			const table = popup?.querySelector(ACHIEVEMENT_TABLE_SELECTOR);
			let toolbar = filter.parentElement;
			while (toolbar && toolbar !== panel) {
				if (table && toolbar.contains(table)) return fallback;
				if (firstSwitch ? toolbar.contains(firstSwitch) : toolbar.style.getPropertyValue("--justify").trim() === "space-between") {
					let parent = toolbar.parentElement;
					while (parent && parent !== panel && !(table && parent.contains(table))) {
						const layout = parent.ownerDocument.defaultView?.getComputedStyle(parent);
						if (!layout?.display.includes("flex") || !layout.flexDirection.startsWith("row")) break;
						toolbar = parent;
						parent = parent.parentElement;
					}
					return toolbar;
				}
				toolbar = toolbar.parentElement;
			}
			return fallback;
		}
		function placeModernButton() {
			if (!activeDocument || !button) return;
			const toolbar = modernButtonAnchor();
			if (!toolbar) return;
			let holder = activeDocument.getElementById(MODERN_BUTTON_ROW_ID);
			if (!holder) {
				holder = activeDocument.createElement("div");
				holder.id = MODERN_BUTTON_ROW_ID;
			}
			if (button.parentElement !== holder) holder.appendChild(button);
			if (toolbar.matches(ACHIEVEMENT_TABLE_SELECTOR)) {
				if (toolbar.previousElementSibling !== holder) toolbar.before(holder);
			} else if (toolbar.nextElementSibling !== holder) toolbar.after(holder);
		}
		function sameLanguage(a, b) {
			const x = a.toLowerCase().replace("_", "-");
			const y = b.toLowerCase().replace("_", "-");
			if (!x || x === "und" || !y) return false;
			return x === y || x.startsWith("es") && y.startsWith("es") || x.startsWith("pt") && y.startsWith("pt") || ["nb", "no"].includes(x) && ["nb", "no"].includes(y);
		}
		function keyOf(appId, lang) {
			return appId + "" + lang;
		}
		function normalized(value) {
			return normalizeText(value).normalize("NFKC");
		}
		function firstTab() {
			const root = overlay();
			if (!root) return null;
			const tabs = [...root.querySelectorAll(TAB_SELECTOR)];
			if (isGameOverlay()) return tabs.find((tab) => /progress$/i.test(tab.id)) || tabs[0] || null;
			return tabs.find((tab) => /achievements$/i.test(tab.id)) || tabs.find((tab) => MY_TAB_NAMES.has(normalizeText(tab.textContent || ""))) || tabs[0] || null;
		}
		function installCSS() {
			if (!activeDocument || activeDocument.getElementById(CSS_ID)) return;
			const style = activeDocument.createElement("style");
			style.id = CSS_ID;
			style.textContent = `
      #${BUTTON_ID} {
        display: inline-flex !important;
        align-items: center;
        justify-content: center;
        gap: 8px;
        box-sizing: border-box;
        flex: 0 0 auto;
        white-space: nowrap;
        vertical-align: middle;
        cursor: pointer;
        font-weight: bold;
        font-size: 12px;
        line-height: 21px;
        letter-spacing: .5px;
        text-transform: uppercase;
        background-color: rgba(0, 0, 0, 0);
        color: #dcdedf;
        padding: 6px 16px;
        border: none;
        font-family: "Motiva Sans", Helvetica, sans-serif;
        border-radius: 64px;
        height: 34px;
      }
      #${BUTTON_ID}:hover:not(:disabled) {
        background: rgba(255, 255, 255, .12);
        color: #fff;
        border-radius: 64px;
      }
      #${BUTTON_ID}:active:not(:disabled) {
        background: rgba(255, 255, 255, .12);
        color: #fff;
        border-radius: 64px;
      }
      #${BUTTON_ID} img { width:21px;height:21px;object-fit:contain;flex:0 0 21px; filter:brightness(0) invert(1) !important }
      /* Center the four controls in the in-game overlay only. Keep library layout unchanged. */
      [data-at-game-overlay-tabs="yes"] {
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 100%;
      }
      [data-at-game-overlay-tabs="yes"] > [class~="TabRowSpacer"] {
        flex: 0 0 0px !important;
        width: 0 !important;
      }
      #${MODERN_BUTTON_ROW_ID} {
        display: flex;
        justify-content: flex-start;
        width: 100%;
        flex-shrink: 0;
        min-width: 0;
      }
      #${MODERN_BUTTON_ROW_ID} > #${BUTTON_ID} {
        font-size: 13px;
        font-weight: 400;
        color: #fff;
        letter-spacing: normal;
        text-transform: none;
        text-align: start;
        white-space: normal;
        max-width: 100%;
        height: auto;
        padding: 6px 8px;
        border-radius: 2px;
      }
      #${MODERN_BUTTON_ROW_ID} > #${BUTTON_ID}:hover:not(:disabled),
      #${MODERN_BUTTON_ROW_ID} > #${BUTTON_ID}:active:not(:disabled) {
        color: #fff;
        background-color: rgba(255, 255, 255, .1);
      }
      #${BUTTON_ID}:disabled { opacity:.38;cursor:default }
      #${BUTTON_ID}[data-busy="yes"] { cursor:progress }
      #${BUTTON_ID}[data-busy="yes"] img { animation:at-achievement-pulse .8s ease-in-out infinite alternate }
      @keyframes at-achievement-pulse {from{opacity:.3}to{opacity:1}}`;
			activeDocument.head.appendChild(style);
		}
		function currentCache() {
			if (!language) return void 0;
			const id = getAppId();
			if (id) return SESSION_CACHE.get(keyOf(id, language));
			const name = normalized(gameName());
			return [...SESSION_CACHE.values()].find((cache) => cache.language === language && normalized(cache.gameName) === name);
		}
		function detectionKey(appId, lang, tab) {
			return `${keyOf(appId, lang)}\u001e${tab}`;
		}
		function buttonNeedsDetection() {
			const tab = selectedTab();
			if (!tab || !language) return true;
			const cache = currentCache();
			if (cache?.complete[tab] || (cache && viewState(cache)[tab])) return false;
			const appId = getAppId();
			if (!appId) return true;
			return TAB_LANGUAGE_STATUS.get(detectionKey(appId, language, tab)) !== "different";
		}
		function refreshButton() {
			setButton(buttonNeedsDetection());
		}
		function setButton(disabled, reason) {
			if (!button) return;
			const cache = currentCache();
			const tab = selectedTab();
			const canToggle = !!(cache && tab && viewState(cache)[tab]);
			const label = language ? canToggle ? originalButtonLabel(language) : cache?.complete[tab] ? showTranslationLabel(language) : buttonLabel(language) : "Translate achievements";
			button.disabled = inProgress || !language || disabled && !canToggle;
			button.title = reason || button.dataset.translationError || label;
			button.setAttribute("aria-label", label);
			const caption = button.querySelector("span");
			const captionText = inProgress ? `${language ? buttonLabel(language) : label} (${progressTotal ? `${progressDone}/${progressTotal}` : "…"})` : label;
			if (caption && caption.textContent !== captionText) caption.textContent = captionText;
			button.dataset.busy = inProgress ? "yes" : "no";
		}
		function alignGameOverlayTabs() {
			if (!isGameOverlay()) return;
			const root = overlay();
			const strip = firstTab()?.parentElement;
			if (root && strip && root.contains(strip)) strip.dataset.atGameOverlayTabs = "yes";
		}
		function installButton() {
			if (!activeDocument || !language) return;
			const modernToolbar = isNewAchievementsPage() ? modernButtonAnchor() : null;
			const tab = modernToolbar ? null : firstTab();
			if (!modernToolbar && !tab?.parentElement) return;
			if (activeDocument.getElementById(BUTTON_ID) && !button?.isConnected) {
				alignGameOverlayTabs();
				return;
			}
			if (button?.isConnected) {
				if (modernToolbar) placeModernButton();
				else if (tab && button.nextElementSibling !== tab) tab.before(button);
				alignGameOverlayTabs();
				return;
			}
			installCSS();
			button = activeDocument.createElement("button");
			button.type = "button";
			button.id = BUTTON_ID;
			const icon = activeDocument.createElement("img");
			icon.alt = "";
			icon.draggable = false;
			icon.src = ICON_NORMAL;
			const label = activeDocument.createElement("span");
			button.append(icon, label);
			button.addEventListener("mouseenter", () => {
				if (button && !button.disabled) icon.src = ICON_HOVER;
			});
			button.addEventListener("mouseleave", () => {
				icon.src = ICON_NORMAL;
			});
			button.addEventListener("click", () => {
				if (!button?.disabled) translateSelected();
			});
			if (modernToolbar) placeModernButton();
			else tab?.before(button);
			alignGameOverlayTabs();
			refreshButton();
		}
		function gameName() {
			const root = overlay();
			if (!root) return "";
			const title = root.querySelector("[class~=\"GameName\"], [class*=\"GameName\"], [class~=\"AppName\"]");
			if (title?.textContent?.trim()) return title.textContent.trim();
			return (root.querySelector("[class*=\"HeaderContainer\"], [class*=\"HeaderWrapper\"]")?.innerText || root.innerText || "").split(/\r?\n/).map((s) => s.trim()).find(Boolean) || "";
		}
		function appIdFromReact(root) {
			const key = Object.keys(root).find((k) => k.startsWith("__reactFiber$") || k.startsWith("__reactInternalInstance$"));
			if (!key) return "";
			let fiber = root[key];
			for (let depth = 0; fiber && depth < 30; depth++) {
				for (const props of [fiber.memoizedProps, fiber.pendingProps]) {
					if (!props || typeof props !== "object") continue;
					for (const object of [props, ...[
						"app",
						"game",
						"gameInfo",
						"details",
						"data",
						"appInfo",
						"achievementInfo"
					].map((k) => props[k]).filter((v) => v && typeof v === "object")]) {
						const values = object;
						for (const prop of [
							"appid",
							"appID",
							"appId",
							"nAppID",
							"unAppID"
						]) {
							const id = values[prop];
							if ((typeof id === "string" || typeof id === "number") && /^\d{1,12}$/.test(String(id))) return String(id);
						}
					}
				}
				fiber = fiber.return;
			}
			return "";
		}
		function appIdFromDOM(name) {
			const doc = activeDocument;
			if (!doc) return "";
			const root = overlay();
			if (!root) return "";
			for (const element of [root, ...root.querySelectorAll("[data-appid], [data-app-id], [data-gameid]")]) {
				const id = element.getAttribute("data-appid") || element.getAttribute("data-app-id") || element.getAttribute("data-gameid");
				if (id && /^\d{1,12}$/.test(id)) return id;
			}
			const reactCandidates = [root, ...root.querySelectorAll("[class~=\"AchievementTabs\"], [class~=\"GamepadTabbedPage\"], [class~=\"AchievementList\"], [class~=\"OverlayPopup\"]")];
			for (const candidate of reactCandidates) {
				const reactId = appIdFromReact(candidate);
				if (reactId) return reactId;
			}
			for (const img of root.querySelectorAll("img[src]")) {
				const match = img.src.match(/\/(?:apps|app)\/(\d{1,12})\//i);
				if (match) return match[1];
			}
			const pathID = (doc.location.pathname + doc.location.hash).match(/(?:\/app\/|\/games\/details\/|\/stats\/)(\d{1,12})(?:\/|$)/);
			if (pathID) return pathID[1];
			for (const item of doc.querySelectorAll("[data-appid], [data-app-id]")) {
				if (!name || !normalized(item.textContent || "").includes(normalized(name))) continue;
				const id = item.dataset.appid || item.dataset.appId;
				if (id && /^\d{1,12}$/.test(id)) return id;
			}
			return "";
		}
		function asEntries(obj) {
			if (!obj || typeof obj !== "object") return [];
			if (obj instanceof Map) return [...obj.entries()].map(([id, value]) => [String(id), value]);
			if (Array.isArray(obj)) return obj.map((value, index) => [String(index), value]);
			return Object.entries(obj);
		}
		function appIdFromStore(name) {
			if (!name) return "";
			const target = normalized(name);
			const win = steamWindow();
			const sharedStore = globalThis.appStore;
			for (const store of [win?.appStore, sharedStore]) for (const [key, info] of asEntries(store?.m_mapApps || store?.m_rgApps)) {
				if (!info || typeof info !== "object") continue;
				const obj = info;
				if (normalized(String(obj.display_name || obj.strDisplayName || obj.strName || obj.name || "")) !== target) continue;
				const id = String(obj.appid || obj.appID || obj.nAppID || key);
				if (/^\d{1,12}$/.test(id)) return id;
			}
			return "";
		}
		function getAppId() {
			const reactId = activeDocument ? REACT_OVERLAY_APPIDS.get(activeDocument) : void 0;
			if (reactId && isGameOverlay()) return reactId;
			const name = gameName();
			const id = isGameOverlay() ? appIdFromDOM(name) : appIdFromDOM(name) || APP_ID_CACHE.get(normalized(name)) || appIdFromStore(name);
			if (id && !isGameOverlay() && name) APP_ID_CACHE.set(normalized(name), id);
			return id || "";
		}
		async function getAchievements(appId) {
			let openerApps;
			try {
				openerApps = (steamWindow()?.opener)?.SteamClient?.Apps;
			} catch {}
			const api = steamWindow()?.SteamClient?.Apps || (typeof SteamClient !== "undefined" ? SteamClient?.Apps : void 0) || openerApps;
			if (!api?.GetMyAchievementsForApp) throw new Error("SteamClient.Apps.GetMyAchievementsForApp unavailable");
			const entries = (await api.GetMyAchievementsForApp(appId))?.data?.rgAchievements;
			if (!Array.isArray(entries) || !entries.length) throw new Error("Steam achievement API returned no entries");
			return entries.filter((item) => item && typeof item.strID === "string" && typeof item.strName === "string");
		}
		/** Never modify the inactive tab's DOM, even if Steam keeps it mounted. */
		function selectedTab() {
			if (isNewAchievementsPage()) return "global";
			const tab = overlay()?.querySelector(OVERLAY_TABS_SELECTOR + " [role=\"tablist\"] [role=\"tab\"][aria-selected=\"true\"]");
			if (!tab) return null;
			if (/global$/i.test(tab.id)) return "global";
			if (/progress$/i.test(tab.id)) return "progress";
			return "my";
		}
		function captureRows(tab) {
			const root = overlay();
			if (!root || selectedTab() !== tab) return [];
			if (isNewAchievementsPage()) return [...root.querySelectorAll(ACHIEVEMENT_ROW_SELECTOR)];
			const selector = tab === "global" ? "[class~=\"GlobalAchievementListItem\"]" : tab === "my" ? "[class~=\"AchievementListItemBase\"]" : "[class~=\"AchievementListItemBase\"], [class~=\"GlobalAchievementListItem\"], [class*=\"AchievementListItem\"]";
			const panelId = root.querySelector(OVERLAY_TABS_SELECTOR + " [role=\"tablist\"] [role=\"tab\"][aria-selected=\"true\"]")?.getAttribute("aria-controls");
			return [...((panelId ? activeDocument?.getElementById(panelId) : null) || root).querySelectorAll(selector)];
		}
		function rowFields(row) {
			if (isNewAchievementsPage()) {
				const title = row.querySelector(ACHIEVEMENT_HEADING_SELECTOR);
				const description = title?.parentElement?.nextElementSibling;
				return {
					name: title || void 0,
					desc: description?.matches(ACHIEVEMENT_TEXT_SELECTOR) ? description : void 0
				};
			}
			const name = row.querySelector("[class~=\"Title\"], [class~=\"AchievementTitle\"]");
			const desc = row.querySelector("[class~=\"Description\"], [class~=\"AchievementDescription\"]");
			if (name) return {
				name,
				desc: desc || void 0
			};
			const walker = row.ownerDocument.createTreeWalker(row, NodeFilter.SHOW_TEXT);
			const elements = [];
			while (walker.nextNode()) {
				const node = walker.currentNode;
				const text = node.textContent?.trim() || "";
				if (!text || text.length > 450 || /%|\b\d{1,2}:\d{2}\b|\b(?:unlocked|débloqué|freigeschaltet|desbloqueado|sbloccato|разблокировано)\b/i.test(text)) continue;
				const parent = node.parentElement;
				if (!parent || parent.closest("button,script,style,noscript")) continue;
				elements.push(parent);
				if (elements.length >= 2) break;
			}
			return {
				name: elements[0],
				desc: elements[1]
			};
		}
		function findModernDescription(row, name, candidate, expected) {
			if (!expected) return;
			if (candidate?.textContent?.trim() === expected) return candidate;
			if (!isNewAchievementsPage()) return;
			const walker = row.ownerDocument.createTreeWalker(row, NodeFilter.SHOW_TEXT);
			while (walker.nextNode()) {
				const node = walker.currentNode;
				const parent = node.parentElement;
				if (parent && !name?.contains(parent) && !parent.closest("button,script,style,noscript") &&
					node.nodeValue?.trim() === expected) return parent;
			}
		}
		function replaceLeafText(element, original, replacement) {
			if (original === replacement) return;
			const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
			while (walker.nextNode()) {
				const text = walker.currentNode;
				const content = text.nodeValue || "";
				if (content.trim() === original) {
					text.nodeValue = content.replace(original, replacement);
					return;
				}
			}
		}
		function applyCache(cache, tab) {
			for (const root of captureRows(tab)) {
				const { name, desc: descriptionCandidate } = rowFields(root);
				const current = name?.textContent?.trim() || "";
				if (!current) continue;
				const record = cache.byID.get(root.id) || cache.byName.get(normalized(current));
				if (!record) continue;
				const desc = findModernDescription(root, name, descriptionCandidate, record.description);
				if (name && current !== record.translatedName && (current === record.name || normalized(current) === normalized(record.name))) replaceLeafText(name, record.name, record.translatedName);
				const shownDescription = desc?.textContent?.trim() || "";
				if (desc && record.description && shownDescription === record.description) replaceLeafText(desc, record.description, record.translatedDescription);
			}
		}
		function restoreCache(cache, tab) {
			for (const root of captureRows(tab)) {
				const { name, desc: descriptionCandidate } = rowFields(root);
				const current = name?.textContent?.trim() || "";
				if (!current) continue;
				const record = cache.byID.get(root.id) || cache.byName.get(normalized(current));
				if (!record) continue;
				const desc = findModernDescription(root, name, descriptionCandidate, record.translatedDescription);
				if (name && current === record.translatedName && record.translatedName !== record.name) replaceLeafText(name, record.translatedName, record.name);
				const displayedDescription = desc?.textContent?.trim() || "";
				if (desc && record.translatedDescription !== record.description && displayedDescription === record.translatedDescription) replaceLeafText(desc, record.translatedDescription, record.description);
			}
		}
		function makeLookup(cache) {
			cache.byID.clear();
			cache.byName.clear();
			for (const entry of cache.entries) {
				cache.byID.set(entry.id, entry);
				cache.byName.set(normalized(entry.name), entry);
				cache.byName.set(normalized(entry.translatedName), entry);
			}
		}
		function entryMatches(entry, item) {
			return entry?.name === item.strName && entry.description === (item.strDescription || "");
		}
		function entryComplete(entry, item) {
			return entryMatches(entry, item) && entry.nameReady && !!entry.translatedName.trim() &&
				(!item.strDescription || (entry.descriptionReady && !!entry.translatedDescription.trim()));
		}
		function validateCache(cache, tab, items) {
			const entries = new Map(cache.entries.map(entry => [entry.id, entry]));
			return cache.complete[tab] = items.length > 0 &&
				items.every(item => entryComplete(entries.get(item.strID), item));
		}
		function showTranslationLabel(lang) {
			return ({ french: "Afficher la traduction", german: "Übersetzung anzeigen", spanish: "Mostrar traducción",
				latam: "Mostrar traducción", italian: "Mostra traduzione", portuguese: "Mostrar tradução", brazilian: "Mostrar tradução",
				dutch: "Vertaling tonen", danish: "Vis oversættelse", norwegian: "Vis oversettelsen", swedish: "Visa översättningen",
				finnish: "Näytä käännös", polish: "Pokaż tłumaczenie", czech: "Zobrazit překlad", hungarian: "Fordítás megjelenítése",
				romanian: "Afișează traducerea", bulgarian: "Покажи превода", greek: "Εμφάνιση μετάφρασης",
				russian: "Показать перевод", ukrainian: "Показати переклад", turkish: "Çeviriyi göster",
				schinese: "显示译文", tchinese: "顯示譯文", japanese: "翻訳を表示", koreana: "번역 보기",
				thai: "แสดงคำแปล", vietnamese: "Hiển thị bản dịch", indonesian: "Tampilkan terjemahan", malay: "Tunjukkan terjemahan"
			})[lang] || "Show translation";
		}
		function makeEmptyCache(appId, lang) {
			return {
				appId,
				gameName: gameName(),
				language: lang,
				entries: [],
				complete: {
					progress: false,
					my: false,
					global: false
				},
				byID: /* @__PURE__ */ new Map(),
				byName: /* @__PURE__ */ new Map()
			};
		}
		/** Load the JSON once per game/language, only from the plugin backend. */
		function ensureCache(appId, lang) {
			const key = keyOf(appId, lang);
			const existing = LOAD_REQUESTS.get(key);
			if (existing) return existing;
			const load = (async () => {
				let cache = SESSION_CACHE.get(key);
				if (cache) return cache;
				cache = makeEmptyCache(appId, lang);
				try {
					const result = await backend.loadAchievementCache(appId, lang);
					if (result?.ok && result.data) {
						const stored = JSON.parse(result.data);
						if (stored.version === 1 && stored.appId === appId && stored.language === lang && Array.isArray(stored.entries)) {
							cache.gameName = typeof stored.gameName === "string" ? stored.gameName : gameName();
							cache.entries = stored.entries.filter((entry) => entry && typeof entry.id === "string" && typeof entry.name === "string" && typeof entry.description === "string" && typeof entry.translatedName === "string" && typeof entry.translatedDescription === "string" && typeof entry.nameReady === "boolean" && typeof entry.descriptionReady === "boolean");
							makeLookup(cache);
						}
					} else if (result?.ok === false) console.warn("[Achievement Translator] Disk cache unavailable:", result.error);
				} catch (error) {
					console.warn("[Achievement Translator] Could not read persistent cache:", error);
				}
				SESSION_CACHE.set(key, cache);
				return cache;
			})();
			LOAD_REQUESTS.set(key, load);
			return load;
		}
		async function saveCache(cache) {
			const payload = {
				version: 1,
				appId: cache.appId,
				language: cache.language,
				gameName: cache.gameName,
				complete: cache.complete,
				entries: cache.entries
			};
			try {
				const result = await backend.saveAchievementCache(cache.appId, cache.language, JSON.stringify(payload));
				if (!result?.ok) console.warn("[Achievement Translator] Cache save failed:", result?.error);
				else if (result.path) console.info("[Achievement Translator] Cache stored:", result.path);
			} catch (error) {
				console.warn("[Achievement Translator] Cache save failed:", error);
			}
		}
		function drawFromCache() {
			const cache = currentCache();
			const tab = selectedTab();
			if (!cache || !tab) return;
			if (viewState(cache)[tab]) applyCache(cache, tab);
			else restoreCache(cache, tab);
		}
		function tabAchievements(all, tab) {
			if (tab === "global") return all;
			const rows = captureRows(tab);
			if (tab === "progress") {
				const ids = new Set(rows.map((r) => r.id).filter(Boolean));
				const names = new Set(rows.map((r) => normalized(rowFields(r).name?.textContent || "")).filter(Boolean));
				return all.filter((a) => ids.has(a.strID) || names.has(normalized(a.strName)));
			}
			if (all.some((a) => typeof a.flAchieved === "number" || typeof a.bAchieved === "boolean")) return all.filter((a) => Number(a.flAchieved || 0) > 0 || a.bAchieved === true);
			const ids = new Set(rows.map((r) => r.id).filter(Boolean));
			const names = new Set(rows.map((r) => normalized(rowFields(r).name?.textContent || "")).filter(Boolean));
			return all.filter((a) => ids.has(a.strID) || names.has(normalized(a.strName)));
		}
		async function detectNeed(game, version) {
			if (!language || inProgress) return;
			const appId = getAppId();
			const tab = selectedTab();
			if (!appId || !tab) return;
			const lang = language;
			const key = detectionKey(appId, lang, tab);
			const cache = await ensureCache(appId, lang);
			if (version !== detectionVersion || game !== activeGame || selectedTab() !== tab || inProgress) return;
			try {
				const items = tabAchievements(await getAchievements(appId), tab);
				if (version !== detectionVersion || game !== activeGame || selectedTab() !== tab || inProgress) return;
				if (validateCache(cache, tab, items) || cache.entries.length) {
					TAB_LANGUAGE_STATUS.set(key, "different");
					refreshButton();
					return;
				}
				if (!items.length || TAB_LANGUAGE_STATUS.get(key)) {
					refreshButton();
					return;
				}
				const chunks = Array.from({ length: 4 }, (_, n) => items.filter((_, i) => i % 4 === n).map((a) => a.strName + ". " + a.strDescription).join(". ").slice(0, 2600)).filter(Boolean);
				const result = await Promise.all(chunks.map((text) => backend.detectAchievementLanguage(text, STEAM_LANGUAGES[lang].code)));
				if (version !== detectionVersion || game !== activeGame || selectedTab() !== tab || inProgress) return;
				const same = result.every((r) => r.ok && sameLanguage(r.detected || "", STEAM_LANGUAGES[lang].code));
				TAB_LANGUAGE_STATUS.set(key, same ? "same" : "different");
				refreshButton();
			} catch (error) {
				console.warn("[Achievement Translator] Language detection unavailable:", error);
				if (version === detectionVersion && game === activeGame && selectedTab() === tab && !inProgress) {
					TAB_LANGUAGE_STATUS.set(key, "different");
					refreshButton();
				}
			}
		}
		function isRateLimited(error) {
			return error instanceof Error && error.message === "HTTP 429";
		}
		async function translateItem(text, target, sequential = false) {
			if (!text.trim()) return "";
			let lastError;
			for (let attempt = 0; attempt < 3; attempt++) try {
				const result = await backend.translateAchievementText(text, target, "auto");
				if (result?.ok && typeof result.text === "string" && result.text.trim()) return result.text.trim();
				throw new Error(result?.error || "Empty translation");
			} catch (error) {
				if (isRateLimited(error)) throw error;
				lastError = error;
				if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
			}
			console.warn("[Achievement Translator] Failed translating:", text, lastError);
			throw lastError;
		}
		/** Send up to 4 texts in a single request. Check *every* marker and fall back to
		* individual translation if the remote provider changes/removes delimiters.
		* Never cache a guessed alignment. */
		async function translateBatch(texts, target, sequential = false) {
			if (texts.length === 1) return [await translateItem(texts[0], target, sequential)];
			const combined = texts.map((value, i) => `[[AT${i}]] ${value}`).join("\n");
			try {
				const result = await backend.translateAchievementText(combined, target, "auto");
				if (result?.error === "HTTP 429") throw new Error(result.error);
				if (result?.ok && typeof result.text === "string") {
					const segments = result.text.split(/\[\[\s*AT\s*(\d+)\s*\]\]/i);
					const parsed = /* @__PURE__ */ new Map();
					for (let i = 1; i + 1 < segments.length; i += 2) {
						const position = Number(segments[i]);
						const value = segments[i + 1].trim();
						if (!Number.isInteger(position) || position < 0 || position >= texts.length || !value || parsed.has(position)) throw new Error("Translation batch markers invalid");
						parsed.set(position, value);
					}
					if (parsed.size !== texts.length || segments[0].trim()) throw new Error("Translation batch markers missing");
					return texts.map((_, i) => parsed.get(i));
				}
			} catch (error) {
				if (isRateLimited(error)) throw error;
			}
			if (!sequential) return Promise.all(texts.map((text) => translateItem(text, target)));
			const results = [];
			for (const text of texts) results.push(await translateItem(text, target, true));
			return results;
		}
		async function translateWithFallback(texts, target, sequential, route) {
			if (!route.useFallback) {
				try {
					return await translateBatch(texts, target, sequential);
				} catch (error) {
					if (!isRateLimited(error)) throw error;
					route.useFallback = true;
				}
			}
			let translations;
			let message;
			try {
				const result = await backend.translateAchievementFallback(JSON.stringify(texts), target);
				if (result?.ok) translations = JSON.parse(result.data);
				else message = result?.error;
			} catch (error) {
				message = error?.message || String(error);
			}
			if (Array.isArray(translations) && translations.length === texts.length &&
				translations.every(text => typeof text === "string" && text.trim())) {
				return translations.map(text => text.trim());
			}
			const error = new Error(message || "Invalid fallback result from Millennium");
			error.stopTranslation = true;
			throw error;
		}
		/** Consolidate repeated identical texts across achievements, including titles and
		* descriptions. Fallback entries are translated individually if a batch is bad. */
		function groupJobs(jobs) {
			const grouped = [];
			let group = [];
			let size = 0;
			for (const job of jobs) {
				if (group.length && (group.length >= 4 || size + job.source.length > 1100)) {
					grouped.push(group);
					group = [];
					size = 0;
				}
				group.push(job);
				size += job.source.length;
			}
			if (group.length) grouped.push(group);
			return grouped;
		}
		async function translateCachedAchievements(cache, tab, modernPopup, onProgress, reportFailure) {
			const previous = pendingCacheTranslations.get(cache);
			const run = async () => {
				if (previous) {
					try { await previous; } catch {}
				}
				return fillAchievementCache(cache, tab, modernPopup, onProgress, reportFailure);
			};
			const pending = run();
			pendingCacheTranslations.set(cache, pending);
			try {
				return await pending;
			} finally {
				if (pendingCacheTranslations.get(cache) === pending) pendingCacheTranslations.delete(cache);
			}
		}
		async function fillAchievementCache(cache, tab, modernPopup, onProgress, reportFailure) {
			const appId = cache.appId;
			const target = STEAM_LANGUAGES[cache.language].code;
			const achievements = tabAchievements(await getAchievements(appId), tab);
			if (validateCache(cache, tab, achievements)) return true;
			if (!achievements.length) throw new Error("No achievements for selected tab");
			const entriesByID = new Map(cache.entries.map((entry) => [entry.id, entry]));
			const jobs = [];
			for (const item of achievements) {
				let entry = entriesByID.get(item.strID);
				if (!entryMatches(entry, item)) {
					entry = {
						id: item.strID,
						name: item.strName,
						description: item.strDescription || "",
						translatedName: entry?.name === item.strName ? entry.translatedName : item.strName,
						translatedDescription: entry?.description === (item.strDescription || "") ? entry.translatedDescription : item.strDescription || "",
						nameReady: entry?.name === item.strName && entry.nameReady,
						descriptionReady: !item.strDescription || (entry?.description === item.strDescription && entry.descriptionReady)
					};
					entriesByID.set(entry.id, entry);
				}
				if ((!entry.nameReady || !entry.translatedName.trim()) && entry.name) jobs.push({
					entry,
					field: "translatedName",
					source: entry.name
				});
				if ((!entry.descriptionReady || !entry.translatedDescription.trim()) && entry.description) jobs.push({
					entry,
					field: "translatedDescription",
					source: entry.description
				});
			}
			cache.entries = [...entriesByID.values()];
			const distinct = /* @__PURE__ */ new Map();
			for (const job of jobs) {
				const listeners = distinct.get(job.source) || [];
				listeners.push(job);
				distinct.set(job.source, listeners);
			}
			const batches = groupJobs([...distinct.values()].map((items) => items[0]));
			const updateProgress = () => {
				const done = achievements.filter((item) => {
					const entry = entriesByID.get(item.strID);
					return !!entry?.nameReady && !!entry.descriptionReady;
				}).length;
				onProgress(done, achievements.length);
			};
			updateProgress();
			const route = { useFallback: false };
			let nextBatch = 0;
			const worker = async () => {
				for (;;) {
					const index = nextBatch++;
					if (route.stopped || index >= batches.length) return;
					const batch = batches[index];
					try {
						const results = await translateWithFallback(batch.map((job) => job.source), target, modernPopup, route);
						for (let n = 0; n < batch.length; n++) for (const job of distinct.get(batch[n].source) || []) {
							job.entry[job.field] = results[n];
							if (job.field === "translatedName") job.entry.nameReady = true;
							else job.entry.descriptionReady = true;
						}
					} catch (error) {
						reportFailure(error);
						console.warn("[Achievement Translator] Failed batch:", error);
						if (error?.stopTranslation || (modernPopup && isRateLimited(error))) { route.stopped = true; return; }
					}
					updateProgress();
				}
			};
			await Promise.all(Array.from({ length: Math.min(modernPopup ? 1 : 4, batches.length) }, () => worker()));
			validateCache(cache, tab, achievements);
			makeLookup(cache);
			await saveCache(cache);
			return !modernPopup || cache.complete[tab] || achievements.some((item) => {
				const entry = entriesByID.get(item.strID);
				return !!entry && (entry.nameReady && !!entry.name || entry.descriptionReady && !!entry.description);
			});
		}
		async function translateSelected() {
			if (currentPromise || !language || !button) return;
			const tab = selectedTab();
			if (!tab) return;
			const appId = getAppId();
			if (!appId) {
				console.error("[Achievement Translator] AppID unavailable for:", gameName());
				button.title = "AppID unavailable — see Steam DevTools console";
				return;
			}
			const cached = SESSION_CACHE.get(keyOf(appId, language));
			if (cached && (viewState(cached)[tab] || cached.complete[tab])) {
				viewState(cached)[tab] = !viewState(cached)[tab];
				drawFromCache();
				refreshButton();
				return;
			}
			const gameToken = activeGame;
			const modernPopup = isNewAchievementsPage();
			const clickedButton = button;
			delete clickedButton.dataset.translationError;
			const reportFailure = (error) => {
				if (!modernPopup || clickedButton !== button || gameToken !== activeGame) return;
				clickedButton.dataset.translationError = error instanceof Error ? error.message : String(error);
			};
			const lang = language;
			const work = async () => {
				inProgress = true;
				progressDone = 0;
				progressTotal = 0;
				++detectionVersion;
				setButton(true);
				try {
					const cache = await ensureCache(appId, lang);
					if (!cache) throw new Error("Cache unavailable");
					if (viewState(cache)[tab]) {
						viewState(cache)[tab] = false;
						if (gameToken === activeGame && selectedTab() === tab) restoreCache(cache, tab);
						return;
					}
					viewState(cache)[tab] = await translateCachedAchievements(cache, tab, modernPopup, (done, total) => {
						progressDone = done;
						progressTotal = total;
						if (gameToken === activeGame && selectedTab() === tab) setButton(true);
					}, reportFailure);
					if (viewState(cache)[tab] && gameToken === activeGame && selectedTab() === tab) applyCache(cache, tab);
				} catch (error) {
					reportFailure(error);
					console.error("[Achievement Translator] Selected tab translation failed:", error);
				} finally {
					inProgress = false;
					progressDone = 0;
					progressTotal = 0;
					currentPromise = null;
					refreshButton();
				}
			};
			currentPromise = work();
			await currentPromise;
		}
		function scheduleRefresh() {
			if (refreshTimer) clearTimeout(refreshTimer);
			refreshTimer = setTimeout(() => {
				refreshTimer = null;
				refresh();
			}, 30);
		}
		function refresh() {
			if (!overlay() || !language) return;
			installButton();
			const id = getAppId();
			const token = id || gameName();
			const tab = selectedTab();
			if (token !== activeGame || tab !== activeTab) {
				activeGame = token;
				activeTab = tab;
				if (button) delete button.dataset.translationError;
				++detectionVersion;
				const version = detectionVersion;
				refreshButton();
				if (id) ensureCache(id, language).then(() => {
					if (activeGame === token && activeTab === tab) {
						drawFromCache();
						refreshButton();
					}
				});
				detectNeed(token, version);
			}
			drawFromCache();
			refreshButton();
		}
		async function steamLanguage() {
			try {
				const lang = getLanguage(await SteamClient?.Settings?.GetCurrentLanguage?.());
				if (lang) return lang;
			} catch {}
			try {
				const method = frontend?.getAchievementClientLanguage;
				if (method) {
					const lang = getLanguage(await method());
					if (lang) return lang;
				}
			} catch {}
			const win = steamWindow();
			return getLanguage(new URLSearchParams(activeDocument?.location.search || "").get("LANGUAGE")) || getLanguage(win?.g_strLanguage) || getLanguage(activeDocument?.documentElement.lang);
		}
		/** Called by the React JSX hook when its DOM marker mounts inside the overlay. */
		function registerReactOverlayDocument(doc, appId) {
			const id = String(appId || "");
			if (id && !/^\d{1,12}$/.test(id)) {
				console.warn("[Achievement Translator] React overlay mounted without a valid AppID.");
				return;
			}
			if (!gameOverlayBody(doc) && !doc?.body?.matches("[class~=\"ModalDialogBody\"]")) return;
			if (id) REACT_OVERLAY_APPIDS.set(doc, id);
			else REACT_OVERLAY_APPIDS.delete(doc);
			++overlayMountVersion;
			mountedOverlayDocument = doc;
			attach(doc);
			console.debug("[Achievement Translator] React overlay connected, AppID:", id);
		}
		/** Never keep a detached popup pinned after its React tree unmounts. */
		function unregisterReactOverlayDocument(doc) {
			if (mountedOverlayDocument !== doc) return;
			const version = overlayMountVersion;
			queueMicrotask(() => {
				if (version !== overlayMountVersion || mountedOverlayDocument !== doc) return;
				mountedOverlayDocument = null;
				observer?.disconnect();
				observer = null;
				if (refreshTimer) clearTimeout(refreshTimer);
				refreshTimer = null;
				if (button?.parentElement?.id === MODERN_BUTTON_ROW_ID) button.parentElement.remove();
				button?.remove();
				button = null;
				activeDocument = null;
				activeGame = "";
				activeTab = null;
				++detectionVersion;
			});
		}
		function findDocument() {
			const isAchievementsPopup = (doc) => {
				const body = gameOverlayBody(doc);
				return !!body && (!!modernAchievements(doc) || !!body.querySelector(OVERLAY_TABS_SELECTOR + " [role=\"tablist\"] [role=\"tab\"]"));
			};
			const isLibraryAchievements = (doc) => libraryAchievements(doc) ? allowModernPopup : !!doc.querySelector(LIBRARY_SELECTOR);
			const candidates = [];
			if (typeof document !== "undefined") candidates.push(document);
			const nav = globalThis.FocusNavController;
			for (const ctx of nav?.m_rgAllContexts || []) try {
				const doc = ctx.m_activeWindow?.document;
				if (doc?.body && !candidates.includes(doc)) candidates.push(doc);
			} catch {}
			return allowModernPopup ? candidates.find(isLibraryAchievements) || null : candidates.find(isAchievementsPopup) || candidates.find(isLibraryAchievements) || null;
		}
		function attach(doc) {
			if (activeDocument === doc && observer) return;
			observer?.disconnect();
			if (button?.isConnected) button.remove();
			activeDocument = doc;
			button = null;
			activeGame = "";
			activeTab = null;
			language = cachedLanguage || getLanguage(new URLSearchParams(doc.location.search).get("LANGUAGE"));
			observer = new MutationObserver(scheduleRefresh);
			observer.observe(doc.body, {
				childList: true,
				subtree: true
			});
			if (language) refresh();
			else steamLanguage().then((lang) => {
				if (activeDocument !== doc) return;
				language = lang;
				if (lang) refresh();
			});
		}
		async function startAchievementTranslator(enableModernPopup = false) {
			if (monitorTimer) return;
			allowModernPopup = enableModernPopup;
			const tick = () => {
				const doc = findDocument();
				if (doc) attach(doc);
			};
			steamLanguage().then((lang) => {
				if (lang) cachedLanguage = lang;
			});
			tick();
			monitorTimer = setInterval(tick, 100);
		}
		// The Manager supplies a view for the same Steam achievement list and cache.
		async function managerTranslationLabels() {
			const lang = await steamLanguage() || "english";
			return { translate: buttonLabel(lang), original: originalButtonLabel(lang), lang };
		}
		// Optional frontend integration with the official Achievement Manager.
		function startManagerIntegration() {
			const states = new Map();
			let labels;
			const modalDocuments = new Map();
			const react = window.SP_REACT;
			function captureManagerModal(host) {
				const show = host?.showModal;
				if (typeof show !== "function" || !react?.createElement || !react.cloneElement || !react.Fragment) return;
				function showWithManagerCapture(element, parent, options, ...rest) {
					if (options?.strTitle !== "Achievement Manager" || !element?.props?.appId) {
						return Reflect.apply(show, this, arguments);
					}
					const appId = String(element.props.appId);
					let doc;
					const ref = (marker) => {
						if (marker) {
							doc = marker.ownerDocument;
							let modals = modalDocuments.get(doc);
							if (!modals) modalDocuments.set(doc, modals = new Map());
							modals.set(ref, appId);
							queueMicrotask(scan);
						} else if (doc) {
							const modals = modalDocuments.get(doc);
							modals?.delete(ref);
							if (!modals?.size) modalDocuments.delete(doc);
							doc = undefined;
						}
					};
					function ManagerModalCapture(props) {
						return react.createElement(react.Fragment, null, react.cloneElement(element, props),
							react.createElement("span", { hidden: true, ref }));
					}
					const wrapped = react.createElement(ManagerModalCapture, element.props);
					return Reflect.apply(show, this, [wrapped, parent, options, ...rest]);
				}
				try { host.showModal = showWithManagerCapture; } catch {}
			}
			const painted = new WeakMap();
			const fields = root => [...root.querySelectorAll(".amw-rowtitle, .amw-rowdesc")].flatMap(element => {
				const text = element.firstChild;
				if (text?.nodeType !== 3 || text !== element.lastChild) return [];
				const propsKey = Object.keys(element).find(key => key.startsWith("__reactProps$"));
				const previous = painted.get(text);
				const original = element[propsKey]?.children ?? (previous?.expected === text.data ? previous.original : text.data);
				if (typeof original !== "string" || !original.trim()) return [];
				if (element.classList.contains("amw-rowtitle")) return [{ text, source: original, suffix: "", isTitle: true }];
				const suffix = original.match(/(?:^|  ·  )(?:Unlocked .+?(?:  ·  Will be (?:unlocked|locked))?|Will be (?:unlocked|locked))$/)?.[0] || "";
				const source = original.slice(0, original.length - suffix.length);
				return source && source !== "Hidden achievement" ? [{ text, source, suffix, isTitle: false }] : [];
			});
			function render(state) {
				const { root, button, caption, enabled, busy, error } = state;
				state.lastComplete = state.cache?.complete.global;
				const label = enabled && !busy ? labels.original : !busy && state.cache?.complete.global ? showTranslationLabel(labels.lang) : labels.translate;
				const progress = busy ? state.total ? `${state.done}/${state.total}` : "…" : "";
				const captionText = progress ? `${label} (${progress})` : label;
				if (caption.textContent !== captionText) caption.textContent = captionText;
				button.setAttribute("aria-label", progress ? `${label} (${progress})` : label);
				button.setAttribute("aria-busy", String(busy));
				button.setAttribute("aria-disabled", String(busy));
				button.title = error || label;
				for (const { text, source, suffix, isTitle } of fields(root)) {
					const translations = isTitle ? state.names : state.descriptions;
					const expected = (enabled ? translations.get(source) ?? source : source) + suffix;
					if (text.data !== expected) {
						painted.set(text, { original: source + suffix, expected });
						text.data = expected;
					}
				}
			}
			function managerAppId(root) {
				return appIdFromReact(root) || [...(modalDocuments.get(root.ownerDocument)?.values() || [])].at(-1) || "";
			}
			async function inspectManagerCache(state) {
				try {
					const appId = managerAppId(state.root);
					if (!appId) return;
					const cache = await ensureCache(appId, labels.lang);
					const items = await getAchievements(appId);
					if (state.busy || !state.button.isConnected) return;
					validateCache(cache, "global", items);
					state.cache = cache;
					render(state);
				} catch {}
			}
			function showManagerTranslation(state, cache) {
				state.names.clear();
				state.descriptions.clear();
				for (const entry of cache.entries) {
					if (entry.nameReady) state.names.set(entry.name, entry.translatedName);
					if (entry.descriptionReady) state.descriptions.set(entry.description, entry.translatedDescription);
				}
			}
			async function update(state) {
				state.busy = true;
				state.done = 0;
				state.total = 0;
				render(state);
				try {
					const appId = managerAppId(state.root);
					if (!appId) throw new Error("AppID unavailable");
					const cache = state.cache = await ensureCache(appId, labels.lang);
					state.enabled = await translateCachedAchievements(cache, "global", true, (done, total) => {
						state.done = done;
						state.total = total;
						if (state.button.isConnected) render(state);
					}, error => {
						state.error = String(error?.message || error);
					});
					showManagerTranslation(state, cache);
				} catch (error) {
					state.error = String(error?.message || error);
					console.warn("[Achievement Translator] Achievement Manager:", state.error);
				} finally {
					state.busy = false;
					if (state.root.isConnected && state.button.isConnected) render(state);
				}
			}
			function scan() {
				const active = new Set();
				if (labels) {
					const docs = new Set([document, ...modalDocuments.keys()]);
					for (const ctx of globalThis.FocusNavController?.m_rgAllContexts || []) try {
						if (ctx.m_activeWindow?.document?.body) docs.add(ctx.m_activeWindow.document);
					} catch {}
					for (const doc of docs) for (const root of doc.querySelectorAll(".amw-root:not(.amw-alt)")) {
						const side = root.querySelector(".amw-side");
						const note = side?.querySelector(".amw-side-note");
						if (!note || !root.querySelector(".amw-rowtitle")) continue;
						active.add(root);
						let state = states.get(root);
						if (!state) {
							const wrapper = doc.createElement("div");
							wrapper.style.cssText = "margin-top:auto;padding:0 14px 24px";
							const style = doc.createElement("style");
							style.textContent = `
								.amw-root .at-manager-translation + .amw-side-note{margin-top:0}
								.amw-root .at-manager-translation > .at-manager-button{
									display:grid !important;grid-template-columns:21px minmax(0,1fr);align-items:center;gap:8px;
									width:max-content !important;min-width:0 !important;max-width:100%;height:34px;min-height:34px;box-sizing:border-box;margin:0;padding:0 10px !important;
									position:static;transform:none !important;text-align:left;font-size:13px;font-weight:400;color:#fff
								}
								.amw-root .at-manager-translation > .at-manager-button:hover,
								.amw-root .at-manager-translation > .at-manager-button:focus-visible{
									background:rgba(255,255,255,.1);color:var(--minimal_dark_color,#1a9fff)
								}
								.amw-root .at-manager-button[aria-busy="true"]{cursor:progress}
								.amw-root .at-manager-button > .at-manager-icon{
									width:21px;height:21px;background:currentColor;mask:url("${ICON_NORMAL}") center/contain no-repeat
								}
								.amw-root .at-manager-button:is(:hover,:focus-visible) > .at-manager-icon{
									mask-image:url("${ICON_HOVER}")
								}
								.amw-root .at-manager-button > .at-manager-caption{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-variant-numeric:tabular-nums}
								.amw-root .at-manager-button[aria-busy="true"] > .at-manager-caption{font-size:11px}
							`;
							wrapper.className = "at-manager-translation";
							const button = doc.createElement("button");
							button.className = "DialogButton _DialogLayout Secondary Focusable at-manager-button";
							button.type = "button";
							const icon = doc.createElement("span");
							icon.className = "at-manager-icon";
							icon.setAttribute("aria-hidden", "true");
							const caption = doc.createElement("span");
							caption.className = "at-manager-caption";
							button.append(icon, caption);
							wrapper.append(style, button);
							state = { root, wrapper, button, caption, names: new Map(), descriptions: new Map(), enabled: false, busy: false, error: "" };
							states.set(root, state);
							button.addEventListener("click", () => {
								if (state.busy) return;
								state.error = "";
								if (state.enabled) {
									state.enabled = false;
									render(state);
								} else if (state.cache?.complete.global) {
									showManagerTranslation(state, state.cache);
									state.enabled = true;
									render(state);
								} else void update(state);
							});
							note.before(wrapper);
							render(state);
							void inspectManagerCache(state);
						} else if (!state.wrapper.isConnected) note.before(state.wrapper);
						if (state.enabled || state.lastComplete !== state.cache?.complete.global) render(state);
					}
				}
				for (const [root, state] of states) if (!active.has(root)) {
					if (root.isConnected && !root.ownerDocument.defaultView?.closed && (modalDocuments.has(root.ownerDocument) || root.ownerDocument === document)) {
						state.wrapper.remove();
						continue;
					}
					state.enabled = false;
					if (root.isConnected) render(state);
					state.wrapper.remove();
					states.delete(root);
				}
			}
			captureManagerModal(window.MILLENNIUM_API);
			if (!window.MILLENNIUM_API?.showModal) captureManagerModal(window);
			managerTranslationLabels().then(value => { labels = value; scan(); });
			setInterval(scan, 300);
		}
		return {
			startAchievementTranslator,
			startManagerIntegration,
			registerReactOverlayDocument,
			unregisterReactOverlayDocument
		};
	}
	const desktopTranslator = createAchievementTranslator();
	const overlayTranslator = createAchievementTranslator();
	export const startAchievementTranslator = desktopTranslator.startAchievementTranslator;
	export const registerReactOverlayDocument = overlayTranslator.registerReactOverlayDocument;
	export const unregisterReactOverlayDocument = overlayTranslator.unregisterReactOverlayDocument;


export const startManagerIntegration = desktopTranslator.startManagerIntegration;
