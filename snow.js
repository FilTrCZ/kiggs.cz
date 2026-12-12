/**
 * KIGGS — Sdílené efekty webu (Vánoční sněžení + Oznamovací lišta)
 * Ovládáno z centrálního Velína webu (/admin/) přes app_settings v Supabase.
 */
(() => {
    const SNOW_CACHE_KEY = "kiggs_snow_enabled";
    const SNOW_LOCAL_KEY = "kiggs_snow_local_enabled";
    const BANNER_CACHE_KEY = "kiggs_banner_cache_v1";
    const BANNER_LOCAL_KEY = "kiggs_banner_local_v1";
    const BANNER_DISMISS_KEY = "kiggs_banner_dismissed_v1";
    const VISITS_SEEN_KEY = "kiggs_visit_seen_v1";
    const VISITS_CACHE_KEY = "kiggs_visits_cache_v1";
    const VISITS_LOCAL_KEY = "kiggs_visits_local_v1";
    const VISITS_LOCAL_PUBLIC_KEY = "kiggs_visits_local_public_v1";
    const LANG_KEY = "kiggs_lang";

    /* ========================================================================
       1. VÁNOČNÍ SNĚŽENÍ (KiggsSnow)
       ======================================================================== */
    let snowActive = false;
    let canvas = null;
    let ctx = null;
    let flakes = [];
    let rafId = null;
    let lastTs = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const prefersReducedMotion = () => {
        try {
            return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        } catch {
            return false;
        }
    };

    function readSnowCached() {
        try { return localStorage.getItem(SNOW_CACHE_KEY) === "1"; } catch { return false; }
    }
    function writeSnowCached(val) {
        try { localStorage.setItem(SNOW_CACHE_KEY, val ? "1" : "0"); } catch {}
    }

    function makeFlake(randomY) {
        const layer = Math.random();
        const isGold = Math.random() < 0.06;
        let r, vy, vx, alpha;
        if (layer < 0.55) {
            r = 1.0 + Math.random() * 1.1;
            vy = 16 + Math.random() * 16;
            vx = (Math.random() - 0.5) * 10;
            alpha = 0.28 + Math.random() * 0.28;
        } else if (layer < 0.88) {
            r = 2.0 + Math.random() * 1.5;
            vy = 28 + Math.random() * 20;
            vx = (Math.random() - 0.5) * 14;
            alpha = 0.45 + Math.random() * 0.30;
        } else {
            r = 3.4 + Math.random() * 1.8;
            vy = 40 + Math.random() * 22;
            vx = (Math.random() - 0.5) * 18;
            alpha = 0.52 + Math.random() * 0.28;
        }
        return {
            x: Math.random() * width,
            y: randomY ? Math.random() * height : -10 - Math.random() * 30,
            r, vy, vx, alpha,
            phase: Math.random() * Math.PI * 2,
            swaySpeed: 0.45 + Math.random() * 0.85,
            swayAmp: 8 + Math.random() * 18,
            gold: isGold
        };
    }

    function resizeSnow() {
        if (!canvas) return;
        width = window.innerWidth || document.documentElement.clientWidth || 360;
        height = window.innerHeight || document.documentElement.clientHeight || 640;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const targetCount = Math.max(32, Math.min(72, Math.round((width * height) / 22000)));
        if (flakes.length < targetCount) {
            while (flakes.length < targetCount) flakes.push(makeFlake(true));
        } else if (flakes.length > targetCount) {
            flakes.length = targetCount;
        }
    }

    function tickSnow(ts) {
        if (!snowActive || !ctx) { rafId = null; return; }
        if (document.visibilityState === "hidden") { lastTs = 0; rafId = null; return; }
        const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
        lastTs = ts;

        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < flakes.length; i++) {
            const f = flakes[i];
            f.phase += f.swaySpeed * dt;
            f.y += f.vy * dt;
            f.x += (f.vx + Math.sin(f.phase) * f.swayAmp) * dt;

            if (f.y > height + 12) { flakes[i] = makeFlake(false); continue; }
            if (f.x < -12) f.x = width + 10;
            else if (f.x > width + 12) f.x = -10;

            const rgb = f.gold ? "255, 242, 185" : "235, 245, 255";
            if (f.r >= 2.6) {
                const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 1.45);
                grad.addColorStop(0, `rgba(${rgb}, ${f.alpha})`);
                grad.addColorStop(0.55, `rgba(${rgb}, ${(f.alpha * 0.55).toFixed(3)})`);
                grad.addColorStop(1, `rgba(${rgb}, 0)`);
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(f.x, f.y, f.r * 1.45, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.fillStyle = `rgba(${rgb}, ${f.alpha})`;
                ctx.beginPath();
                ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        rafId = window.requestAnimationFrame(tickSnow);
    }

    function ensureSnowCanvas() {
        if (canvas) return;
        canvas = document.createElement("canvas");
        canvas.id = "kiggs-snow-canvas";
        canvas.setAttribute("aria-hidden", "true");
        Object.assign(canvas.style, {
            position: "fixed",
            inset: "0",
            width: "100%",
            height: "100%",
            pointerEvents: "none",
            zIndex: "15",
            opacity: "0",
            transition: "opacity 0.6s ease"
        });
        document.body.appendChild(canvas);
        ctx = canvas.getContext("2d");
        resizeSnow();
    }

    function startSnow() {
        if (prefersReducedMotion()) return;
        if (!document.body) {
            document.addEventListener("DOMContentLoaded", startSnow, { once: true });
            return;
        }
        snowActive = true;
        ensureSnowCanvas();
        resizeSnow();
        window.requestAnimationFrame(() => {
            if (canvas && snowActive) canvas.style.opacity = "1";
        });
        if (!rafId && document.visibilityState !== "hidden") {
            lastTs = 0;
            rafId = window.requestAnimationFrame(tickSnow);
        }
    }

    function stopSnow() {
        snowActive = false;
        if (rafId) { window.cancelAnimationFrame(rafId); rafId = null; }
        if (canvas) {
            canvas.style.opacity = "0";
            const ref = canvas;
            window.setTimeout(() => {
                if (!snowActive && ref && ref.parentNode) {
                    ref.parentNode.removeChild(ref);
                    if (canvas === ref) { canvas = null; ctx = null; flakes = []; }
                }
            }, 620);
        }
    }

    function setSnow(enabled, persist = true) {
        const on = Boolean(enabled);
        if (persist) writeSnowCached(on);
        if (on) startSnow();
        else stopSnow();
    }

    /* ========================================================================
       2. OZNAMOVACÍ LIŠTA NA HORNÍ OKRAJ WEBU (KiggsBanner)
       ======================================================================== */
    const BANNER_THEMES = {
        gold: {
            bg: "linear-gradient(90deg, rgba(242,211,43,0.16) 0%, rgba(14,24,42,0.94) 50%, rgba(242,211,43,0.16) 100%)",
            border: "rgba(242, 211, 43, 0.36)",
            color: "#fef3c7",
            link: "#f2d32b"
        },
        ice: {
            bg: "linear-gradient(90deg, rgba(56,189,248,0.18) 0%, rgba(12,25,46,0.94) 50%, rgba(186,230,253,0.16) 100%)",
            border: "rgba(56, 189, 248, 0.42)",
            color: "#e0f2fe",
            link: "#7dd3fc"
        },
        green: {
            bg: "linear-gradient(90deg, rgba(52,211,153,0.16) 0%, rgba(11,28,36,0.94) 50%, rgba(52,211,153,0.16) 100%)",
            border: "rgba(52, 211, 153, 0.38)",
            color: "#d1fae5",
            link: "#34d399"
        },
        alert: {
            bg: "linear-gradient(90deg, rgba(255,107,107,0.20) 0%, rgba(36,14,22,0.95) 50%, rgba(255,107,107,0.20) 100%)",
            border: "rgba(255, 107, 107, 0.42)",
            color: "#fee2e2",
            link: "#fca5a5"
        }
    };

    const isAdminPage = () => {
        try {
            const p = (window.location.pathname || "").toLowerCase();
            return p.includes("/admin/") || p.endsWith("/admin") || p.endsWith("/admin.html");
        } catch {
            return false;
        }
    };

    let bannerState = null;
    let bannerEl = null;

    function readBannerCached() {
        try {
            const raw = localStorage.getItem(BANNER_CACHE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    }

    function writeBannerCached(obj) {
        try { localStorage.setItem(BANNER_CACHE_KEY, JSON.stringify(obj)); } catch {}
    }

    function bannerKey(st) {
        return `${st.text_cs || ""}|${st.text_en || ""}|${st.style || ""}|${st.link || ""}`;
    }

    function isBannerDismissed(st) {
        try { return sessionStorage.getItem(BANNER_DISMISS_KEY) === bannerKey(st); } catch { return false; }
    }

    function updateBannerOffset() {
        const h = bannerEl && bannerEl.isConnected ? Math.ceil(bannerEl.getBoundingClientRect().height) : 0;
        document.documentElement.style.setProperty("--kiggs-banner-h", `${h}px`);
    }

    function removeBannerEl() {
        if (bannerEl && bannerEl.parentNode) bannerEl.parentNode.removeChild(bannerEl);
        bannerEl = null;
        updateBannerOffset();
    }

    function getCurrentLang() {
        try { return localStorage.getItem(LANG_KEY) === "en" ? "en" : "cs"; } catch { return "cs"; }
    }

    function isSafeLink(url) {
        const u = String(url || "").trim();
        return u.startsWith("https://") || u.startsWith("http://") || u.startsWith("/");
    }

    function renderBanner() {
        if (isAdminPage()) { removeBannerEl(); return; }
        if (!bannerState || !bannerState.enabled) { removeBannerEl(); return; }

        const lang = getCurrentLang();
        const text = (lang === "en" && bannerState.text_en) ? bannerState.text_en : (bannerState.text_cs || bannerState.text_en || "");
        if (!text.trim() || isBannerDismissed(bannerState)) { removeBannerEl(); return; }

        if (!document.body) {
            document.addEventListener("DOMContentLoaded", renderBanner, { once: true });
            return;
        }

        const theme = BANNER_THEMES[bannerState.style] || BANNER_THEMES.gold;
        if (!bannerEl) {
            bannerEl = document.createElement("div");
            bannerEl.id = "kiggs-site-banner";
            bannerEl.setAttribute("role", "region");
            bannerEl.setAttribute("aria-label", lang === "en" ? "Announcement" : "Oznámení");
            document.body.insertBefore(bannerEl, document.body.firstChild);
        }

        Object.assign(bannerEl.style, {
            position: "relative",
            zIndex: "26",
            width: "100%",
            padding: "max(10px, env(safe-area-inset-top)) 44px 10px 18px",
            background: theme.bg,
            borderBottom: `1px solid ${theme.border}`,
            backdropFilter: "blur(14px)",
            webkitBackdropFilter: "blur(14px)",
            color: theme.color,
            fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
            fontSize: "0.86rem",
            fontWeight: "500",
            lineHeight: "1.45",
            textAlign: "center",
            boxShadow: "0 8px 24px rgba(0, 0, 0, 0.28)"
        });

        bannerEl.innerHTML = "";
        const link = isSafeLink(bannerState.link) ? bannerState.link.trim() : "";
        if (link) {
            const a = document.createElement("a");
            a.href = link;
            if (/^https?:\/\//i.test(link)) {
                a.target = "_blank";
                a.rel = "noopener noreferrer";
            }
            a.textContent = text;
            Object.assign(a.style, {
                color: theme.color,
                textDecoration: "underline",
                textDecorationColor: theme.link,
                textUnderlineOffset: "3px"
            });
            bannerEl.appendChild(a);
        } else {
            const span = document.createElement("span");
            span.textContent = text;
            bannerEl.appendChild(span);
        }

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.textContent = "✕";
        closeBtn.setAttribute("aria-label", lang === "en" ? "Close announcement" : "Zavřít oznámení");
        Object.assign(closeBtn.style, {
            position: "absolute",
            right: "10px",
            top: "50%",
            transform: "translateY(-50%)",
            appearance: "none",
            border: "0",
            background: "transparent",
            color: theme.color,
            opacity: "0.72",
            cursor: "pointer",
            fontSize: "0.95rem",
            padding: "4px 8px",
            lineHeight: "1"
        });
        closeBtn.addEventListener("click", () => {
            try { sessionStorage.setItem(BANNER_DISMISS_KEY, bannerKey(bannerState)); } catch {}
            removeBannerEl();
        });
        bannerEl.appendChild(closeBtn);

        updateBannerOffset();
    }

    function setBanner(payload, persist = true) {
        if (!payload || typeof payload !== "object") return;
        bannerState = {
            enabled: Boolean(payload.banner_enabled ?? payload.enabled),
            text_cs: String(payload.banner_text_cs ?? payload.text_cs ?? "").trim(),
            text_en: String(payload.banner_text_en ?? payload.text_en ?? "").trim(),
            style: String(payload.banner_style ?? payload.style ?? "gold").trim() || "gold",
            link: String(payload.banner_link ?? payload.link ?? "").trim()
        };
        if (persist) writeBannerCached(bannerState);
        renderBanner();
    }

    /* ========================================================================
       3. ANONYMNÍ POČÍTADLO NÁVŠTĚV (KiggsVisits — bez cookies, 1×/den/stránku)
       ======================================================================== */
    let visitsState = { show: false, total: null };

    function readVisitsCached() {
        try {
            const raw = localStorage.getItem(VISITS_CACHE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    }

    function writeVisitsCached(obj) {
        try { localStorage.setItem(VISITS_CACHE_KEY, JSON.stringify(obj)); } catch {}
    }

    function getLocalDateKey() {
        const d = new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${y}-${m}-${day}`;
    }

    function detectVisitPage() {
        if (isAdminPage()) return null;
        try {
            const p = (window.location.pathname || "/").toLowerCase();
            if (p.includes("404.html") || p.includes("offline.html")) return null;
            if (p.endsWith("/lov/soukromi.html") || p.endsWith("soukromi.html")) return "privacy";
            if (p.includes("/lov/") || p.endsWith("/lov")) return "lov";
            if (p.endsWith("/secret.html") || p.endsWith("secret.html")) return "secret";
            if (p === "/" || p.endsWith("/index.html") || p === "") return "home";
        } catch {}
        return null;
    }

    function isLikelyBot() {
        try {
            if (navigator.webdriver) return true;
            const ua = navigator.userAgent || "";
            return /bot|crawl|spider|slurp|mediapartners|headless|lighthouse|pingdom|uptimerobot|facebookexternalhit|telegrambot|whatsapp/i.test(ua);
        } catch {
            return false;
        }
    }

    function hasSeenPageToday(page) {
        const today = getLocalDateKey();
        try {
            const raw = localStorage.getItem(VISITS_SEEN_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.date === today && parsed.pages && parsed.pages[page]) return true;
            }
        } catch {}
        try {
            if (sessionStorage.getItem(`${VISITS_SEEN_KEY}_${page}`) === today) return true;
        } catch {}
        return false;
    }

    function markSeenPageToday(page) {
        const today = getLocalDateKey();
        try {
            let obj = { date: today, pages: {} };
            const raw = localStorage.getItem(VISITS_SEEN_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.date === today && parsed.pages && typeof parsed.pages === "object") {
                    obj = parsed;
                }
            }
            obj.pages[page] = 1;
            localStorage.setItem(VISITS_SEEN_KEY, JSON.stringify(obj));
        } catch {}
        try { sessionStorage.setItem(`${VISITS_SEEN_KEY}_${page}`, today); } catch {}
    }

    function formatVisitsText(count) {
        const n = Math.max(0, Math.round(Number(count) || 0));
        const lang = getCurrentLang();
        const numStr = n.toLocaleString(lang === "en" ? "en-US" : "cs-CZ");
        if (lang === "en") {
            return `${numStr} ${n === 1 ? "visit" : "visits"}`;
        }
        const word = n === 1 ? "návštěva" : (n >= 2 && n <= 4 ? "návštěvy" : "návštěv");
        return `${numStr} ${word}`;
    }

    function renderVisitsBadge() {
        if (isAdminPage()) return;
        const existing = document.getElementById("kiggs-visit-counter");
        if (!visitsState || !visitsState.show || visitsState.total == null) {
            if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
            return;
        }

        const homeFooter = document.getElementById("site-footer");
        const lovFooter = document.querySelector(".lov-footer");
        const host = homeFooter || lovFooter;
        if (!host) return;

        let span = existing;
        if (!span) {
            span = document.createElement("span");
            span.id = "kiggs-visit-counter";
            Object.assign(span.style, {
                fontVariantNumeric: "tabular-nums",
                opacity: "0.88"
            });
            if (homeFooter) {
                homeFooter.appendChild(span);
            } else {
                const firstChild = lovFooter.firstElementChild;
                if (firstChild && firstChild.nextSibling) {
                    lovFooter.insertBefore(span, firstChild.nextSibling);
                } else {
                    lovFooter.appendChild(span);
                }
            }
        }
        span.textContent = homeFooter
            ? `  •  ${formatVisitsText(visitsState.total)}`
            : `• ${formatVisitsText(visitsState.total)}`;
    }

    function setVisitsState(payload, persist = true) {
        if (!payload || typeof payload !== "object") return;
        const show = Boolean(payload.show_visits_public ?? payload.show);
        const rawTotal = payload.total_visits ?? payload.total;
        const total = rawTotal != null && !Number.isNaN(Number(rawTotal)) ? Number(rawTotal) : null;
        visitsState = { show, total };
        if (persist) writeVisitsCached(visitsState);
        renderVisitsBadge();
    }

    function trackPageVisit() {
        const page = detectVisitPage();
        if (!page || isLikelyBot()) return;
        const needSite = !hasSeenPageToday("site");
        const needPage = !hasSeenPageToday(page);
        if (!needSite && !needPage) return;

        const cfg = window.KIGGS_LOV_CONFIG || {};
        if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) {
            if (needSite) markSeenPageToday("site");
            if (needPage) markSeenPageToday(page);
            const url = `${cfg.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/rpc/record_site_visit`;
            const headers = {
                "Content-Type": "application/json",
                "apikey": cfg.SUPABASE_ANON_KEY
            };
            if (!cfg.SUPABASE_ANON_KEY.startsWith("sb_publishable_")) {
                headers["Authorization"] = `Bearer ${cfg.SUPABASE_ANON_KEY}`;
            }
            fetch(url, {
                method: "POST",
                headers,
                body: JSON.stringify({ p_page: page, p_count_site: needSite })
            })
                .then((r) => (r.ok ? r.json() : null))
                .then((data) => {
                    if (data && data.ok) setVisitsState(data, true);
                })
                .catch(() => {});
        } else {
            if (needSite) markSeenPageToday("site");
            if (needPage) markSeenPageToday(page);
            try {
                const today = getLocalDateKey();
                const raw = localStorage.getItem(VISITS_LOCAL_KEY);
                const store = raw ? JSON.parse(raw) : {};
                if (!store[today]) store[today] = {};
                if (needPage) store[today][page] = (Number(store[today][page]) || 0) + 1;
                if (needSite) store[today].site = (Number(store[today].site) || 0) + 1;
                localStorage.setItem(VISITS_LOCAL_KEY, JSON.stringify(store));
                let sum = 0;
                Object.values(store).forEach((dayObj) => {
                    sum += Number((dayObj && dayObj.site) || 0);
                });
                const isPub = localStorage.getItem(VISITS_LOCAL_PUBLIC_KEY) === "1";
                setVisitsState({ show: isPub, total: sum }, true);
            } catch {}
        }
    }

    /* ========================================================================
       4. SYNCHRONIZACE ZE SERVERU / LOKÁLNÍHO REŽIMU
       ======================================================================== */
    function applyFromStatusPayload(data) {
        if (!data || typeof data !== "object") return;
        if (typeof data.snow_enabled === "boolean") setSnow(data.snow_enabled, true);
        if (typeof data.banner_enabled === "boolean") setBanner(data, true);
        if (typeof data.show_visits_public === "boolean") setVisitsState(data, true);
    }

    function syncFromServer() {
        const cfg = window.KIGGS_LOV_CONFIG || {};
        if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) {
            const url = `${cfg.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/rpc/get_trail_status`;
            const headers = {
                "Content-Type": "application/json",
                "apikey": cfg.SUPABASE_ANON_KEY
            };
            if (!cfg.SUPABASE_ANON_KEY.startsWith("sb_publishable_")) {
                headers["Authorization"] = `Bearer ${cfg.SUPABASE_ANON_KEY}`;
            }
            fetch(url, { method: "POST", headers, body: "{}" })
                .then((r) => (r.ok ? r.json() : null))
                .then((data) => { if (data) applyFromStatusPayload(data); })
                .catch(() => {});
        } else {
            try {
                const localSnow = localStorage.getItem(SNOW_LOCAL_KEY);
                if (localSnow === "1") setSnow(true, true);
                else if (localSnow === "0") setSnow(false, true);
                const rawBanner = localStorage.getItem(BANNER_LOCAL_KEY);
                if (rawBanner) setBanner(JSON.parse(rawBanner), true);
                const isPub = localStorage.getItem(VISITS_LOCAL_PUBLIC_KEY) === "1";
                const rawV = localStorage.getItem(VISITS_LOCAL_KEY);
                let sum = 0;
                if (rawV) {
                    const st = JSON.parse(rawV);
                    Object.values(st || {}).forEach((d) => { sum += Number((d && d.site) || 0); });
                }
                setVisitsState({ show: isPub, total: sum }, true);
            } catch {}
        }
    }

    window.addEventListener("resize", () => {
        if (snowActive) resizeSnow();
        if (bannerEl) updateBannerOffset();
    }, { passive: true });

    document.addEventListener("visibilitychange", () => {
        if (snowActive && document.visibilityState === "visible" && !rafId) {
            lastTs = 0;
            rafId = window.requestAnimationFrame(tickSnow);
        }
    });

    // Okamžitá reakce na přepnutí CZ | EN na libovolné stránce
    document.addEventListener("click", (e) => {
        const btn = e.target && e.target.closest ? e.target.closest(".lang-btn") : null;
        if (btn) {
            window.setTimeout(() => {
                if (bannerState) renderBanner();
                renderVisitsBadge();
            }, 0);
        }
    });

    if (readSnowCached()) startSnow();
    const cachedBanner = readBannerCached();
    if (cachedBanner) {
        bannerState = cachedBanner;
        renderBanner();
    }
    const cachedVisits = readVisitsCached();
    if (cachedVisits) {
        visitsState = cachedVisits;
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", renderVisitsBadge, { once: true });
        } else {
            renderVisitsBadge();
        }
    }
    trackPageVisit();

    window.KiggsSnow = {
        set: setSnow,
        sync: syncFromServer,
        isActive: () => snowActive
    };

    window.KiggsBanner = {
        set: setBanner,
        refresh: renderBanner,
        themes: BANNER_THEMES
    };

    window.KiggsVisits = {
        set: setVisitsState,
        refresh: renderVisitsBadge
    };

    window.KiggsSiteEffects = {
        apply: applyFromStatusPayload,
        sync: syncFromServer
    };
})();
