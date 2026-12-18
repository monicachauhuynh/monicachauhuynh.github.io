(() => {
  const rows = [...document.querySelectorAll("main > .accordion > details")];
  if (!rows.length) return;

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const make = (tag, cls) => Object.assign(document.createElement(tag), { className: cls });

  const root = document.documentElement;
  const backdrop = make("div", "sheet-backdrop");
  document.body.append(backdrop);

  const sheets = new Map(); 
  let active = null;        

  const labelOf = (details) => {
    const p = details.querySelector(":scope > summary p");
    return p ? p.textContent.trim() : "";
  };
  const hasNothingInside = (nodes) =>
    nodes.every((n) =>
      n.nodeType === Node.TEXT_NODE
        ? !n.textContent.trim()
        : n.nodeName === "P" && !n.textContent.trim()
    );

  async function closeSheet(instant = false) {
    if (!active) return;
    const { details, sheet } = active;
    active = null;
    backdrop.classList.remove("on");
    root.classList.remove("sheet-open");

    if (!instant && !reduce.matches) {
      const slide = sheet.animate(
        [
          { transform: sheet.style.transform || "translateY(0)" },
          { transform: "translateY(100%)" },
        ],
        { duration: 220, easing: "ease-in", fill: "forwards" }
      );
      try {
        await slide.finished;
      } catch (error) {
      }
      slide.cancel();
    }
    sheet.style.transform = "";
    details.open = false;
    if (!active) {
      root.style.overflow = "";
      details.querySelector(":scope > summary").focus({ preventScroll: true });
    }
  }

  function openSheet(details) {
    if (active) closeSheet(true);
    const sheet = sheets.get(details);
    const title = labelOf(details);
    sheet.querySelector(".sheet-title").textContent = title;
    sheet.setAttribute("aria-label", title);
    details.open = true;
    active = { details, sheet };
    backdrop.classList.add("on");
    root.classList.add("sheet-open");
    root.style.overflow = "hidden";

    if (!reduce.matches) {
      sheet.animate(
        [{ transform: "translateY(100%)" }, { transform: "translateY(0)" }],
        { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" }
      );
    }
    sheet.focus({ preventScroll: true });
  }

  function build(details) {
    const summary = details.querySelector(":scope > summary");
    const kids = [...details.childNodes].filter((n) => n !== summary);
    const empty = hasNothingInside(kids);

    summary.addEventListener("click", (e) => {
      if (e.target.closest("a")) return; 
      e.preventDefault();                
      if (empty) return;
      if (active && active.details === details) closeSheet();
      else openSheet(details);
    });

    if (empty) return;
    const sheet = make("div", "sheet");
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.tabIndex = -1;
    const bar = make("div", "sheet-bar");
    const title = make("span", "muted sheet-title");
    const close = make("button", "sheet-close");
    close.type = "button";
    close.textContent = "close";
    bar.append(title, close);
    const body = make("div", "sheet-body");
    body.append(...kids);
    sheet.append(bar, body);
    details.append(sheet);
    sheets.set(details, sheet);
    close.addEventListener("click", () => closeSheet());
    let drag = null;
    bar.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      drag = { startY: e.clientY, startT: performance.now(), dy: 0 };
      bar.setPointerCapture(e.pointerId);
    });
    bar.addEventListener("pointermove", (e) => {
      if (!drag) return;
      drag.dy = Math.max(0, e.clientY - drag.startY);
      sheet.style.transform = `translateY(${drag.dy}px)`;
    });
    const release = () => {
      if (!drag) return;
      const { dy, startT } = drag;
      drag = null;
      const speed = dy / Math.max(1, performance.now() - startT);
      if (dy > 90 || speed > 0.6) {
        closeSheet();
      } else if (dy > 0) {
        sheet.style.transform = "";
        if (!reduce.matches) {
          sheet.animate(
            [{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }],
            { duration: 180, easing: "ease-out" }
          );
        }
      }
    };
    bar.addEventListener("pointerup", release);
    bar.addEventListener("pointercancel", release);
  }
  rows.forEach(build);
  backdrop.addEventListener("click", () => closeSheet());
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeSheet();
  });
})();