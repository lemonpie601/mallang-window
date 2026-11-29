// ──────────────────────────────────────────────────────────────
// Marinara Desktop — message buttons folded behind one menu button.
// Each message's button row starts with a ☰ button and keeps the buttons
// you pinned. ☰ slides the others up from it one by one, each with its
// name. "꺼낼 버튼 고르기" at the end of that list switches to picking:
// tapping a button moves it between the row and the menu, and the choice
// is saved. Marinara's own buttons are only shown, hidden and moved with
// CSS (they stay where React put them); their clicks are their own.
// Inside the theme it works in the desktop layout only (html.mdos). The
// same file also runs on its own as the "메시지 버튼 접기" extension
// (shipped separately as a zip), which works in any layout. Both share one
// key, so only the one that started last runs.
// ──────────────────────────────────────────────────────────────
(() => {
  "use strict";
  const KEY = Symbol.for("marinara.desktop.msgtray.v1");
  if (typeof window[KEY] === "function") window[KEY]();
  // styles.js defines MDOS_LATE_CSS only in the theme's bundle.
  const SCOPE = typeof MDOS_LATE_CSS === "undefined" ? "html" : "html.mdos";

  const KO = /^ko/i.test(document.documentElement.lang || navigator.language || "");
  const T = KO
    ? { more: "버튼 더 보기", close: "닫기", edit: "꺼낼 버튼 고르기", done: "다 골랐어요" }
    : { more: "More buttons", close: "Close", edit: "Choose buttons to show", done: "Done" };
  const ROW = ".mari-message-actions";
  const OWN = "data-mdos-tray-own";
  const DEFAULT_PINNED = 3; // until you choose: the first three buttons stay out
  const STEP = 40; // px between menu items

  let pinned = null; // Set of button names; null = default
  let openRow = null;
  let editing = false;

  const HAMBURGER =
    '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path class="mdos-tray-l1" d="M4 7h16"/><path class="mdos-tray-l2" d="M4 12h16"/><path class="mdos-tray-l3" d="M4 17h16"/></svg>';
  const PIN =
    '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>';

  // Rules below carry :not(#mdos-tray) to outweigh the reading view's own button sizes.
  const style = document.createElement("style");
  style.setAttribute(OWN, "style");
  style.textContent = String.raw`
.mari-message-actions > [data-mdos-tray-own] { display: none !important; }
${SCOPE} .mari-message-actions > [data-mdos-tray-own] { display: inline-flex !important; }
${SCOPE} .mari-message-actions[data-mdos-tray] { position: relative; }
${SCOPE} .mari-message-actions[data-mdos-tray-open] { opacity: 1 !important; z-index: 40; }

/* Menu items: pills stacked up (or down) from the ☰ button. */
${SCOPE}:not(#mdos-tray) [data-mdos-tray] > [data-mdos-tuck] {
  position: absolute !important;
  z-index: 40;
  top: calc(var(--mdos-tray-y, 0px) - (var(--mdos-ti, 0) + 1) * ${STEP}px);
  left: var(--mdos-tray-x, 0px);
  width: auto !important;
  max-width: none !important;
  height: 34px !important;
  margin: 0 !important;
  padding: 0 14px 0 10px !important;
  gap: 8px;
  display: inline-flex !important;
  align-items: center;
  justify-content: flex-start !important;
  white-space: nowrap;
  border-radius: 999px !important;
  /* A see-through popover colour is laid over the page colour, so text never shows through. */
  background: linear-gradient(var(--mdos-tray-bg), var(--mdos-tray-bg)), var(--background, #fff) !important;
  color: var(--mdos-tray-fg) !important;
  box-shadow:
    0 6px 18px rgba(0, 0, 0, 0.18),
    0 0 0 1px color-mix(in srgb, var(--mdos-tray-fg) 14%, transparent) !important;
  /* !important: the receipt button forces itself visible. */
  opacity: 0 !important;
  visibility: hidden !important;
  pointer-events: none !important;
  transform: translateY(12px) scale(0.9);
  transform-origin: 0% 100%;
  transition:
    opacity 120ms ease,
    transform 160ms ease,
    background-color 120ms ease,
    visibility 0s linear 160ms !important;
}
${SCOPE}:not(#mdos-tray) [data-mdos-tray] {
  --mdos-tray-bg: var(--popover, var(--card, #fff));
  --mdos-tray-fg: var(--popover-foreground, var(--foreground, #222));
}
/* Reading view: a sheet a little lighter than the page, so it lifts off the text. */
${SCOPE}:not(#mdos-tray):is([data-mdos-rp="book"], [data-mdos-rp="night"]) .rpg-chat-area [data-mdos-tray] {
  --mdos-tray-bg: color-mix(in srgb, var(--mdos-paper, #f5efe0) 78%, #fff);
  --mdos-tray-fg: var(--mdos-ink, #3b3127);
}
${SCOPE}:not(#mdos-tray) [data-mdos-tray][data-mdos-tray-align="end"] > [data-mdos-tuck] {
  left: auto;
  right: var(--mdos-tray-r, 0px);
  transform-origin: 100% 100%;
}
${SCOPE}:not(#mdos-tray) [data-mdos-tray][data-mdos-tray-dir="down"] > [data-mdos-tuck] {
  top: calc(var(--mdos-tray-y, 0px) + var(--mdos-tray-h, 36px) + 4px + var(--mdos-ti, 0) * ${STEP}px);
  transform: translateY(-12px) scale(0.9);
  transform-origin: 0% 0%;
}
${SCOPE}:not(#mdos-tray) [data-mdos-tray][data-mdos-tray-dir="down"][data-mdos-tray-align="end"] > [data-mdos-tuck] {
  transform-origin: 100% 0%;
}
/* Open: one after another, nearest first, with a little spring. */
${SCOPE}:not(#mdos-tray) [data-mdos-tray][data-mdos-tray-open] > [data-mdos-tuck] {
  opacity: 1 !important;
  visibility: visible !important;
  pointer-events: auto !important;
  transform: none;
  transition:
    opacity 160ms ease calc(var(--mdos-ti, 0) * 28ms),
    transform 300ms cubic-bezier(0.2, 0.9, 0.3, 1.25) calc(var(--mdos-ti, 0) * 28ms),
    background-color 120ms ease,
    visibility 0s !important;
}
${SCOPE}:not(#mdos-tray) [data-mdos-tray] > [data-mdos-tuck]:hover {
  background:
    linear-gradient(color-mix(in srgb, var(--mdos-tray-fg) 8%, transparent), color-mix(in srgb, var(--mdos-tray-fg) 8%, transparent)),
    linear-gradient(var(--mdos-tray-bg), var(--mdos-tray-bg)), var(--background, #fff) !important;
}
${SCOPE}:not(#mdos-tray) [data-mdos-tray] > [data-mdos-tuck] svg {
  flex: none;
  width: 16px;
  height: 16px;
}
${SCOPE}:not(#mdos-tray) [data-mdos-tray] > [data-mdos-tuck]::after {
  content: attr(data-mdos-label);
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
}
${SCOPE}:not(#mdos-tray) [data-mdos-tray] > [data-mdos-tuck] > button {
  width: auto !important;
  height: auto !important;
  background: transparent !important;
}
@media (prefers-reduced-motion: reduce) {
  ${SCOPE}:not(#mdos-tray) [data-mdos-tray] > [data-mdos-tuck], ${SCOPE}:not(#mdos-tray) [data-mdos-tray][data-mdos-tray-open] > [data-mdos-tuck] { transition: none !important; transform: none !important; }
}
html.mdos-calm:not(#mdos-tray) [data-mdos-tray] > [data-mdos-tuck], html.mdos-calm:not(#mdos-tray) [data-mdos-tray][data-mdos-tray-open] > [data-mdos-tuck] { transition-duration: 0s !important; transition-delay: 0s !important; }

/* ☰ turns into ✕ while open. */
${SCOPE} .mdos-tray-btn svg path {
  transform-box: view-box;
  transform-origin: 12px 12px;
  transition: transform 220ms ease, opacity 160ms ease;
}
${SCOPE} .mdos-tray-btn[aria-expanded="true"] .mdos-tray-l1 { transform: rotate(45deg) translateY(5px); }
${SCOPE} .mdos-tray-btn[aria-expanded="true"] .mdos-tray-l2 { opacity: 0; transform: scaleX(0); }
${SCOPE} .mdos-tray-btn[aria-expanded="true"] .mdos-tray-l3 { transform: rotate(-45deg) translateY(-5px); }

/* Choosing: buttons take no clicks (the script reads the press by position),
   buttons in the row get a − badge, menu items a +. */
${SCOPE}:not(#mdos-tray) [data-mdos-tray][data-mdos-tray-open][data-mdos-tray-edit] > [data-mdos-act] {
  pointer-events: none !important;
  cursor: pointer;
}
${SCOPE} [data-mdos-tray-edit] > [data-mdos-act]:not([data-mdos-tuck]) {
  position: relative;
  border-radius: 10px !important;
  box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--primary, #4f8cff) 55%, transparent);
  animation: mdos-tray-wiggle 0.5s ease-in-out infinite alternate;
}
${SCOPE} [data-mdos-tray-edit] > [data-mdos-act]:not([data-mdos-tuck])::before {
  content: "−";
  position: absolute;
  top: -5px;
  right: -5px;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: #d13438;
  color: #fff;
  font: 700 12px/15px system-ui, sans-serif;
  text-align: center;
}
${SCOPE} [data-mdos-tray-edit] > [data-mdos-tuck][data-mdos-act]::before {
  content: "+";
  flex: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--primary, #4f8cff);
  color: #fff;
  font: 700 13px/16px system-ui, sans-serif;
  text-align: center;
}
${SCOPE}:not(#mdos-tray) [data-mdos-tray-edit] > .mdos-tray-edit {
  background: var(--primary, #4f8cff) !important;
  color: var(--primary-foreground, #fff) !important;
}
@keyframes mdos-tray-wiggle {
  from { rotate: -2deg; }
  to { rotate: 2deg; }
}
@media (prefers-reduced-motion: reduce) {
  ${SCOPE} [data-mdos-tray-edit] > [data-mdos-act] { animation: none !important; }
}
`;
  document.head.append(style);

  const setAttr = (el, name, value) => {
    if (value === null) {
      if (el.hasAttribute(name)) el.removeAttribute(name);
    } else if (el.getAttribute(name) !== value) el.setAttribute(name, value);
  };
  const setVar = (el, name, value) => {
    if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
  };

  // One action = a button, or a wrapper holding exactly one button. Groups
  // (swipe arrows and the like) stay in the row.
  const buttonOf = (el) => (el.matches("button") ? el : el.querySelectorAll("button").length === 1 ? el.querySelector("button") : null);
  const itemsOf = (row) =>
    [...row.children].filter((el) => {
      if (el.hasAttribute(OWN)) return false;
      const button = buttonOf(el);
      return !!button;
    });
  const nameOf = (el) => {
    const button = buttonOf(el);
    return ((button && (button.getAttribute("aria-label") || button.title || button.textContent)) || "").trim();
  };
  const isPinned = (name, index) => (pinned ? pinned.has(name) : index < DEFAULT_PINNED);

  function ownButton(row, kind, reference) {
    let el = row.querySelector(`:scope > [${OWN}="${kind}"]`);
    if (el) return el;
    el = document.createElement("button");
    el.type = "button";
    el.setAttribute(OWN, kind);
    if (kind === "toggle") {
      el.className = `${reference?.className || ""} mdos-tray-btn`;
      el.innerHTML = HAMBURGER;
      el.setAttribute("aria-expanded", "false");
    } else {
      el.className = `${reference?.className || ""} mdos-tray-edit`;
      el.innerHTML = PIN;
    }
    el.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (kind === "toggle") {
        if (openRow === row) close();
        else open(row);
      } else {
        editing = !editing;
        refreshAll();
        if (openRow) place(openRow);
      }
    });
    return el;
  }

  function apply(row) {
    const items = itemsOf(row);
    if (!items.length) {
      row.querySelectorAll(`:scope > [${OWN}]`).forEach((el) => el.remove());
      setAttr(row, "data-mdos-tray", null);
      return;
    }
    setAttr(row, "data-mdos-tray", "");
    const reference = buttonOf(items[0]);
    const edit = ownButton(row, "edit", reference);
    const toggle = ownButton(row, "toggle", reference);
    // While a reply streams, Marinara hides every button but "View thoughts"
    // (its class names that button); keep that one in the row meanwhile.
    const streaming = row.className.includes("data-message-thinking-action");
    // A reply started streaming into this message: an open menu folds.
    if (streaming && openRow === row) return close();
    let index = 0;
    items.forEach((el, position) => {
      const name = nameOf(el);
      setAttr(el, "data-mdos-act", "");
      const thinking = streaming && !!buttonOf(el)?.hasAttribute("data-message-thinking-action");
      if (thinking || isPinned(name, position)) {
        setAttr(el, "data-mdos-tuck", null);
        setAttr(el, "data-mdos-label", null);
        el.style.removeProperty("--mdos-ti");
      } else {
        setAttr(el, "data-mdos-tuck", "");
        setAttr(el, "data-mdos-label", name);
        setVar(el, "--mdos-ti", String(index++));
      }
    });
    setAttr(edit, "data-mdos-tuck", "");
    setAttr(edit, "data-mdos-label", editing ? T.done : T.edit);
    edit.setAttribute("aria-label", editing ? T.done : T.edit);
    setVar(edit, "--mdos-ti", String(index));
    setVar(row, "--mdos-tn", String(index + 1));
    setAttr(row, "data-mdos-tray-edit", editing && openRow === row ? "" : null);
    toggle.setAttribute("aria-label", openRow === row ? T.close : T.more);
    toggle.title = openRow === row ? T.close : T.more;
    // ☰ opens the row. The picking button is a menu item placed by CSS, so
    // where it sits in the row does not matter (other extensions add after it).
    if (row.firstElementChild !== toggle) row.prepend(toggle);
    if (edit.parentElement !== row) row.append(edit);
  }
  const refreshAll = () => document.querySelectorAll(ROW).forEach(apply);

  // Where the menu goes: from ☰, up if there is room above it, toward the
  // side of the row that has more room.
  function place(row) {
    const toggle = row.querySelector(`:scope > [${OWN}="toggle"]`);
    if (!toggle) return;
    const box = row.getBoundingClientRect();
    const b = toggle.getBoundingClientRect();
    setVar(row, "--mdos-tray-x", `${Math.round(b.left - box.left)}px`);
    setVar(row, "--mdos-tray-r", `${Math.round(box.right - b.right)}px`);
    setVar(row, "--mdos-tray-y", `${Math.round(b.top - box.top)}px`);
    setVar(row, "--mdos-tray-h", `${Math.round(b.height)}px`);
    const need = (Number(row.style.getPropertyValue("--mdos-tn")) || 1) * STEP + 8;
    let top = 0;
    for (let el = row.parentElement; el; el = el.parentElement) {
      const overflow = getComputedStyle(el).overflowY;
      if (overflow === "auto" || overflow === "scroll") {
        top = el.getBoundingClientRect().top;
        break;
      }
    }
    const above = b.top - top;
    const below = innerHeight - b.bottom;
    row.dataset.mdosTrayDir = above < need && below > above ? "down" : "up";
    row.dataset.mdosTrayAlign = b.left + b.width / 2 - box.left > box.width / 2 ? "end" : "start";
  }

  function open(row) {
    if (openRow && openRow !== row) close();
    openRow = row;
    apply(row);
    place(row);
    setAttr(row, "data-mdos-tray-open", "");
    row.querySelector(`:scope > [${OWN}="toggle"]`)?.setAttribute("aria-expanded", "true");
    apply(row);
  }
  function close() {
    const row = openRow;
    openRow = null;
    const wasEditing = editing;
    editing = false;
    if (!row) return;
    setAttr(row, "data-mdos-tray-open", null);
    row.querySelector(`:scope > [${OWN}="toggle"]`)?.setAttribute("aria-expanded", "false");
    if (wasEditing) refreshAll();
    else if (row.isConnected) apply(row);
  }

  function togglePin(item, row) {
    if (!pinned) pinned = new Set(itemsOf(row).filter((_, i) => i < DEFAULT_PINNED).map(nameOf));
    const name = nameOf(item);
    if (!name) return;
    if (pinned.has(name)) pinned.delete(name);
    else pinned.add(name);
    marinara.storage.patch({ msgTray: { pinned: [...pinned] } }).catch(() => {});
    refreshAll();
    if (openRow) place(openRow);
  }

  const disposers = [];
  const on = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts);
    disposers.push(() => target.removeEventListener(type, fn, opts));
  };
  // Choosing: a tap moves the button instead of running it. The buttons take
  // no pointer events while choosing (CSS), so no click ever reaches them,
  // not even other extensions' (a regenerate confirmation listens on window).
  // The press is matched to a button by position, and the click it makes is
  // swallowed.
  let swallowUntil = 0;
  const itemAt = (x, y) =>
    [...openRow.querySelectorAll(":scope > [data-mdos-act]")].find((el) => {
      const b = el.getBoundingClientRect();
      return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
    });
  on(
    window,
    "pointerdown",
    (event) => {
      if (!editing || !openRow) return;
      const item = itemAt(event.clientX, event.clientY);
      if (!item) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      swallowUntil = performance.now() + 800;
      togglePin(item, openRow);
    },
    true,
  );
  on(
    window,
    "keydown",
    (event) => {
      if (!editing || !openRow || (event.key !== "Enter" && event.key !== " ")) return;
      const item = document.activeElement?.closest?.("[data-mdos-act]");
      if (!item || item.parentElement !== openRow) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      togglePin(item, openRow);
    },
    true,
  );
  on(
    window,
    "click",
    (event) => {
      if (performance.now() > swallowUntil) return;
      swallowUntil = 0;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );
  // A button from the menu ran: fold the menu, unless it opened something of
  // its own. Armed on the press, not the click: another extension can swallow
  // the click (스와이프 가드 asks before regenerating), and the menu then stayed
  // open over the reply that followed.
  const foldAfter = (item) =>
    marinara.setTimeout(() => {
      if (!editing && openRow === item.parentElement && !buttonOf(item)?.matches('[aria-expanded="true"]')) close();
    }, 0);
  const menuItem = (target) => {
    if (editing || !openRow || !(target instanceof Element)) return null;
    const item = target.closest("[data-mdos-tuck][data-mdos-act]");
    return item && item.parentElement === openRow ? item : null;
  };
  on(
    window,
    "pointerdown",
    (event) => {
      const item = menuItem(event.target);
      if (item) window.addEventListener("pointerup", () => foldAfter(item), { capture: true, once: true });
    },
    true,
  );
  on(
    window,
    "keydown",
    (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const item = menuItem(document.activeElement);
      if (item) foldAfter(item);
    },
    true,
  );
  on(
    document,
    "pointerdown",
    (event) => {
      if (openRow && event.target instanceof Node && !openRow.contains(event.target)) close();
    },
    true,
  );
  on(document, "keydown", (event) => {
    if (openRow && event.key === "Escape") {
      const toggle = openRow.querySelector(`:scope > [${OWN}="toggle"]`);
      close();
      toggle?.focus();
    }
  });
  on(window, "resize", () => openRow && place(openRow));

  // Rows and their buttons come and go with React: batch the rows to look at.
  const pending = new Set();
  let frame = 0;
  let burst = 0;
  let burstAt = 0;
  const flush = () => {
    for (const row of pending) if (row.isConnected) apply(row);
    pending.clear();
    if (openRow && !openRow.isConnected) {
      openRow = null;
      editing = false;
    }
  };
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      const target = record.target;
      if (target instanceof Element && target.matches(ROW)) pending.add(target); // its children or its class (streaming)
      for (const node of record.addedNodes) {
        if (!(node instanceof Element) || node.hasAttribute(OWN)) continue;
        if (node.matches(ROW)) pending.add(node);
        else if (node.firstElementChild) node.querySelectorAll(ROW).forEach((row) => pending.add(row));
      }
    }
    // Now, not on the next frame: Marinara draws a streaming reply inside
    // animation frames, so waiting a frame showed a new row unfolded for one
    // frame (a flash). Mutation callbacks always run before the page paints.
    // A row that keeps changing in a burst (something else rearranging it)
    // falls back to once a frame.
    if (!pending.size) return;
    const now = performance.now();
    if (now - burstAt > 50) {
      burstAt = now;
      burst = 0;
    }
    if (++burst <= 30) flush();
    else if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        flush();
      });
  });

  function cleanup() {
    observer.disconnect();
    if (frame) cancelAnimationFrame(frame);
    disposers.forEach((dispose) => dispose());
    style.remove();
    document.querySelectorAll(`${ROW} > [${OWN}]`).forEach((el) => el.remove());
    document.querySelectorAll("[data-mdos-act]").forEach((el) => {
      ["data-mdos-act", "data-mdos-tuck", "data-mdos-label"].forEach((name) => el.removeAttribute(name));
      el.style.removeProperty("--mdos-ti");
    });
    document.querySelectorAll("[data-mdos-tray]").forEach((row) => {
      ["data-mdos-tray", "data-mdos-tray-open", "data-mdos-tray-edit", "data-mdos-tray-dir", "data-mdos-tray-align"].forEach((name) =>
        row.removeAttribute(name),
      );
    });
    if (window[KEY] === cleanup) delete window[KEY];
  }
  window[KEY] = cleanup;
  marinara.onCleanup(cleanup);

  marinara.storage
    .get()
    .then((saved) => {
      const list = saved?.msgTray?.pinned;
      if (Array.isArray(list)) pinned = new Set(list.filter((name) => typeof name === "string"));
    })
    .catch(() => {})
    .finally(() => {
      if (window[KEY] !== cleanup) return;
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
      refreshAll();
    });
})();
