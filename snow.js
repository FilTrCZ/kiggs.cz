/**
 * KIGGS — Jemný vánoční efekt sněžení (ovládaný z Velína smečky / app_settings.snow_enabled)
 * Respektuje prefers-reduced-motion, pozastavuje se při neaktivním panelu a nikdy neblokuje klikání.
 */
(() => {
    const CACHE_KEY = "kiggs_snow_enabled";
    const LOCAL_KEY = "kiggs_snow_local_enabled";

    let active = false;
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

    function readCached() {
        try {
            return localStorage.getItem(CACHE_KEY) === "1";
        } catch {
            return false;
        }
    }

    function writeCached(val) {
        try {
            localStorage.setItem(CACHE_KEY, val ? "1" : "0");
        } catch {}
    }

    function makeFlake(randomY) {
        // 3 hloubkové vrstvy pro jemný prostorový efekt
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
            r,
            vy,
            vx,
            alpha,
            phase: Math.random() * Math.PI * 2,
            swaySpeed: 0.45 + Math.random() * 0.85,
            swayAmp: 8 + Math.random() * 18,
            gold: isGold
        };
    }

    function resize() {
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

    function tick(ts) {
        if (!active || !ctx) {
            rafId = null;
            return;
        }
        if (document.visibilityState === "hidden") {
            lastTs = 0;
            rafId = null;
            return;
        }
        const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
        lastTs = ts;

        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < flakes.length; i++) {
            const f = flakes[i];
            f.phase += f.swaySpeed * dt;
            f.y += f.vy * dt;
            f.x += (f.vx + Math.sin(f.phase) * f.swayAmp) * dt;

            if (f.y > height + 12) {
                flakes[i] = makeFlake(false);
                continue;
            }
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

        rafId = window.requestAnimationFrame(tick);
    }

    function ensureCanvas() {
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
        resize();
    }

    function start() {
        if (prefersReducedMotion()) return;
        if (!document.body) {
            document.addEventListener("DOMContentLoaded", start, { once: true });
            return;
        }
        active = true;
        ensureCanvas();
        resize();
        window.requestAnimationFrame(() => {
            if (canvas && active) canvas.style.opacity = "1";
        });
        if (!rafId && document.visibilityState !== "hidden") {
            lastTs = 0;
            rafId = window.requestAnimationFrame(tick);
        }
    }

    function stop() {
        active = false;
        if (rafId) {
            window.cancelAnimationFrame(rafId);
            rafId = null;
        }
        if (canvas) {
            canvas.style.opacity = "0";
            const ref = canvas;
            window.setTimeout(() => {
                if (!active && ref && ref.parentNode) {
                    ref.parentNode.removeChild(ref);
                    if (canvas === ref) {
                        canvas = null;
                        ctx = null;
                        flakes = [];
                    }
                }
            }, 620);
        }
    }

    function set(enabled, persist = true) {
        const on = Boolean(enabled);
        if (persist) writeCached(on);
        if (on) start();
        else stop();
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
                .then((data) => {
                    if (data && typeof data.snow_enabled === "boolean") {
                        set(data.snow_enabled, true);
                    }
                })
                .catch(() => {});
        } else {
            try {
                const localSnow = localStorage.getItem(LOCAL_KEY);
                if (localSnow === "1") set(true, true);
                else if (localSnow === "0") set(false, true);
            } catch {}
        }
    }

    window.addEventListener("resize", () => {
        if (active) resize();
    }, { passive: true });

    document.addEventListener("visibilitychange", () => {
        if (active && document.visibilityState === "visible" && !rafId) {
            lastTs = 0;
            rafId = window.requestAnimationFrame(tick);
        }
    });

    // Okamžitě aplikuj poslední známý stav z cache (bez probliknutí), server ho případně aktualizuje
    if (readCached()) start();

    window.KiggsSnow = {
        set,
        sync: syncFromServer,
        isActive: () => active
    };
})();
