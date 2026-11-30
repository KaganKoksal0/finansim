window.finansimGuide = {
    overlay: null,
    requestId: 0,
    activeSelector: null,
    scrollLock: null,
    touchMoveHandler: null,
    wheelHandler: null,

    lockPageScroll: function () {
        if (this.scrollLock) return;

        const html = document.documentElement;
        const body = document.body;
        const scrollX = window.scrollX || 0;
        const scrollY = window.scrollY || 0;
        const scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth);
        const computedPaddingRight = parseFloat(getComputedStyle(body).paddingRight) || 0;

        this.scrollLock = {
            scrollX,
            scrollY,
            htmlOverflow: html.style.overflow,
            htmlOverscrollBehavior: html.style.overscrollBehavior,
            bodyPosition: body.style.position,
            bodyTop: body.style.top,
            bodyLeft: body.style.left,
            bodyRight: body.style.right,
            bodyWidth: body.style.width,
            bodyOverflow: body.style.overflow,
            bodyBoxSizing: body.style.boxSizing,
            bodyPaddingRight: body.style.paddingRight,
            bodyOverscrollBehavior: body.style.overscrollBehavior
        };

        // Fix the document in place so both desktop and mobile page scrolling stop.
        body.style.position = "fixed";
        body.style.top = `-${scrollY}px`;
        body.style.left = "0";
        body.style.right = "0";
        body.style.width = "100%";
        body.style.overflow = "hidden";
        body.style.boxSizing = "border-box";
        if (scrollbarWidth > 0) {
            body.style.paddingRight = `${computedPaddingRight + scrollbarWidth}px`;
        }
        body.style.overscrollBehavior = "none";
        html.style.overflow = "hidden";
        html.style.overscrollBehavior = "none";

        // Mobile Safari/Chromium can still send touch scroll gestures to the page.
        // Keep the tutorial card itself usable when it needs internal scrolling.
        this.touchMoveHandler = event => {
            const target = event.target instanceof Element ? event.target : event.target?.parentElement;
            if (!target?.closest(".guide-tour-card")) event.preventDefault();
        };
        this.wheelHandler = event => {
            const target = event.target instanceof Element ? event.target : event.target?.parentElement;
            if (!target?.closest(".guide-tour-card")) event.preventDefault();
        };
        document.addEventListener("touchmove", this.touchMoveHandler, { capture: true, passive: false });
        document.addEventListener("wheel", this.wheelHandler, { capture: true, passive: false });
    },

    unlockPageScroll: function () {
        if (!this.scrollLock) return;

        const saved = this.scrollLock;
        const html = document.documentElement;
        const body = document.body;

        if (this.touchMoveHandler) {
            document.removeEventListener("touchmove", this.touchMoveHandler, true);
            this.touchMoveHandler = null;
        }
        if (this.wheelHandler) {
            document.removeEventListener("wheel", this.wheelHandler, true);
            this.wheelHandler = null;
        }

        html.style.overflow = saved.htmlOverflow;
        html.style.overscrollBehavior = saved.htmlOverscrollBehavior;
        body.style.position = saved.bodyPosition;
        body.style.top = saved.bodyTop;
        body.style.left = saved.bodyLeft;
        body.style.right = saved.bodyRight;
        body.style.width = saved.bodyWidth;
        body.style.overflow = saved.bodyOverflow;
        body.style.boxSizing = saved.bodyBoxSizing;
        body.style.paddingRight = saved.bodyPaddingRight;
        body.style.overscrollBehavior = saved.bodyOverscrollBehavior;

        this.scrollLock = null;
        window.scrollTo(saved.scrollX, saved.scrollY);
    },

    clear: function () {
        // Any in-flight highlight becomes stale immediately.
        this.requestId++;
        this.activeSelector = null;

        if (this.overlay) {
            this.overlay.remove();
            this.overlay = null;
        }

        document.querySelectorAll('[data-finansim-guide-overlay="true"]')
            .forEach(element => element.remove());

        this.unlockPageScroll();
    },

    highlight: async function (selector) {
        // Blazor may render more than once for the same step. Do not restart its animation.
        if (this.activeSelector === selector && this.overlay?.isConnected) return true;

        this.clear();
        const currentRequest = this.requestId;
        const isCurrentRequest = () => currentRequest === this.requestId;
        const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
        const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));

        let element = null;

        // Wait briefly for the destination page and target to exist.
        for (let i = 0; i < 40; i++) {
            if (!isCurrentRequest()) return false;
            element = document.querySelector(selector);
            if (element) break;
            await delay(125);
        }

        if (!isCurrentRequest()) return false;
        if (!element) {
            console.warn("Guide target not found:", selector);
            return false;
        }

      const rectBefore = element.getBoundingClientRect();

const isVisible =
    rectBefore.top >= 0 &&
    rectBefore.bottom <= window.innerHeight;

if (!isVisible) {
    element.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "nearest"
    });

    await new Promise(resolve => setTimeout(resolve, 250));
}  ;

        await delay(80);
        let previousRect = null;
        let stableFrames = 0;
        for (let i = 0; i < 60; i++) {
            if (!isCurrentRequest()) return false;
            await nextFrame();
            const currentRect = element.getBoundingClientRect();
            if (previousRect &&
                Math.abs(currentRect.top - previousRect.top) < 0.75 &&
                Math.abs(currentRect.bottom - previousRect.bottom) < 0.75 &&
                Math.abs(currentRect.left - previousRect.left) < 0.75 &&
                Math.abs(currentRect.right - previousRect.right) < 0.75) {
                stableFrames++;
            } else {
                stableFrames = 0;
            }
            previousRect = currentRect;
            if (stableFrames >= 5) break;
        }

        if (!isCurrentRequest()) return false;
        await delay(50);

        let rect = element.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;

        if (rect.bottom <= 0 || rect.top >= vh || rect.right <= 0 || rect.left >= vw) {
            element.scrollIntoView({
                behavior: "auto",
                block: "center",
                inline: "nearest"
            });
            await nextFrame();
            await nextFrame();
            if (!isCurrentRequest()) return false;
            rect = element.getBoundingClientRect();
        }

        const padding = 8;
        const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
        const left = clamp(rect.left - padding, 0, vw);
        const top = clamp(rect.top - padding, 0, vh);
        const right = clamp(rect.right + padding, 0, vw);
        const bottom = clamp(rect.bottom + padding, 0, vh);

        if (right <= left || bottom <= top) {
            console.warn("Guide target is outside the visible area:", selector, rect);
            return false;
        }
        if (!isCurrentRequest()) return false;

        const overlay = document.createElement("div");
        overlay.setAttribute("data-finansim-guide-overlay", "true");
        Object.assign(overlay.style, {
            position: "fixed",
            inset: "0",
            width: "100vw",
            height: "100vh",
            zIndex: "3001",
            pointerEvents: "none",
            overflow: "hidden"
        });

        function createPanel(x, y, width, height) {
            if (width <= 0 || height <= 0) return;
            const panel = document.createElement("div");
            Object.assign(panel.style, {
                position: "fixed",
                left: `${x}px`,
                top: `${y}px`,
                width: `${width}px`,
                height: `${height}px`,
                background: "rgba(5, 8, 12, 0.78)",
                pointerEvents: "none"
            });
            overlay.appendChild(panel);
        }

        // Four panels darken everything except the highlighted target.
        createPanel(0, 0, vw, top);
        createPanel(0, bottom, vw, vh - bottom);
        createPanel(0, top, left, bottom - top);
        createPanel(right, top, vw - right, bottom - top);

        const border = document.createElement("div");
        Object.assign(border.style, {
            position: "fixed",
            left: `${left}px`,
            top: `${top}px`,
            width: `${right - left}px`,
            height: `${bottom - top}px`,
            border: "2px solid #e8c264",
            borderRadius: "14px",
            boxSizing: "border-box",
            boxShadow: "0 0 12px rgba(232, 194, 100, 0.18)",
            pointerEvents: "none"
        });
        overlay.appendChild(border);

        if (!isCurrentRequest()) {
            overlay.remove();
            return false;
        }

        // Lock scrolling only after the target has been scrolled into position.
        this.lockPageScroll();
        document.body.appendChild(overlay);
        this.overlay = overlay;
        this.activeSelector = selector;
        return true;
    }
};
