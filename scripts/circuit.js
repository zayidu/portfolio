// Circuit design: header, scroll light and small animations.
// Shared by the English and French pages. All text lives in the HTML.
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const behavior = calm ? "auto" : "smooth";

  // Opening: true while the name types itself and the rest of the page waits
  const intro = root.classList.contains("intro") && scrollY < 20 && performance.now() < 2500;
  let reveal = () => {};
  const shown = intro ? new Promise((resolve) => (reveal = resolve)) : Promise.resolve();

  if (!intro) root.classList.remove("intro");

  const header = $("#hd");
  const nav = $("nav", header);
  const links = $$("a", nav);
  const targets = links.map((link) => $(link.hash));
  const ink = $(".ink", nav);
  const title = $(".A h1");
  const flow = $(".A .flow");
  const bulb = $(".A .bulb");
  const sections = $$(".A section");

  /* Menu: the light runs to the current section ---------------------------- */
  let current = -1;
  let jumpUntil = 0;
  let landedAt = null; // page position where a menu click ended
  let browsedAt = null; // page position when the reader swiped the menu by hand

  const middle = (link) => link.offsetLeft + link.offsetWidth / 2;

  const mark = (index, force) => {
    if (index === current && !force) return;
    current = index;
    browsedAt = null;

    links.forEach((link, i) => {
      link.classList.toggle("on", i === index);
      link.classList.toggle("past", i < index);
      if (i === index) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });

    const start = middle(links[0]);

    ink.style.left = `${start}px`;
    ink.style.transform = `scaleX(${middle(links[index]) - start})`;
    nav.scrollTo({ left: middle(links[index]) - nav.clientWidth / 2, behavior });
  };

  const goTo = (index) => {
    const top = index ? targets[index].getBoundingClientRect().top + scrollY - header.offsetHeight - 14 : 0;

    jumpUntil = Date.now() + 1500;
    landedAt = null;
    scrollTo({ top, behavior });
    history.replaceState(null, "", index ? links[index].hash : location.pathname + location.search);
    mark(index, true);
  };

  links.forEach((link, index) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      goTo(index);
    });
  });

  // The menu can be swiped on its own. It comes back to the current section once the page scrolls
  let drag = null;

  nav.addEventListener("pointerdown", (event) => {
    browsedAt = scrollY;
    // Fingers and trackpads scroll by themselves, a mouse needs help
    drag = event.pointerType === "mouse" && event.button === 0 ? { x: event.clientX, left: nav.scrollLeft, moved: false } : null;
  });
  nav.addEventListener("pointermove", (event) => {
    if (!drag || !(event.buttons & 1)) return;

    const distance = event.clientX - drag.x;

    if (!drag.moved && Math.abs(distance) < 6) return;
    if (!drag.moved) nav.setPointerCapture(event.pointerId);
    drag.moved = true;
    nav.scrollTo({ left: drag.left - distance, behavior: "instant" });
  });
  nav.addEventListener("dragstart", (event) => event.preventDefault());
  // Letting go after a drag is not a click
  nav.addEventListener(
    "click",
    (event) => {
      if (drag?.moved) {
        event.preventDefault();
        event.stopPropagation();
      }
      drag = null;
    },
    true,
  );
  nav.addEventListener(
    "wheel",
    (event) => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) browsedAt = scrollY;
    },
    { passive: true },
  );

  $(".nm", header).addEventListener("click", (event) => {
    event.preventDefault();
    goTo(0);
    // Keyboard only: after a tap or a mouse click it would leave a frame around the first item
    if (event.currentTarget.matches(":focus-visible")) links[0].focus({ preventScroll: true });
  });

  // The other language opens at the same section
  $("#lang").addEventListener("click", (event) => {
    const link = event.currentTarget;

    link.href = link.getAttribute("href").split("#")[0] + (current > 0 ? links[current].hash : "");
  });

  /* Scroll: the current follows the reader, down to the bulb ----------------- */
  const update = () => {
    const headerBottom = header.getBoundingClientRect().bottom;
    const atEnd = innerHeight + scrollY >= root.scrollHeight - 6;

    header.classList.toggle("up", scrollY > 12);
    header.classList.toggle("nmd", title.getBoundingClientRect().bottom < headerBottom + 8);

    const top = flow.getBoundingClientRect().top;
    const length = bulb.getBoundingClientRect().top - top;
    const progress = calm || atEnd ? 1 : Math.max(0, Math.min(1, (innerHeight * 0.68 - top) / length));

    flow.style.height = `${length}px`;
    flow.style.transform = `scaleY(${progress})`;
    bulb.classList.toggle("lit", progress > 0.99);
    sections.forEach((section) => {
      const heading = $("h2", section);

      if (heading) section.classList.toggle("hot", heading.getBoundingClientRect().top < top + length * progress);
    });

    // The section being read: its short wire carries the current (see .now)
    const reading = sections.filter((section) => section.getBoundingClientRect().top < headerBottom + 104).pop();

    sections.forEach((section) => section.classList.toggle("now", section === reading));

    if (Date.now() < jumpUntil) return;
    // Near the page end the clicked section cannot reach the top: its mark stays anyway
    if (landedAt !== null && Math.abs(scrollY - landedAt) < 8) return;
    landedAt = null;

    if (scrollY < 20) mark(0);
    else if (atEnd) mark(links.length - 1);
    else mark(targets.reduce((last, target, i) => (target.getBoundingClientRect().top < headerBottom + 104 ? i : last), 0));

    if (browsedAt !== null && Math.abs(scrollY - browsedAt) > 24) mark(current, true);
  };

  let frame = 0;
  const schedule = () => {
    frame =
      frame ||
      requestAnimationFrame(() => {
        frame = 0;
        update();
      });
  };

  addEventListener("scroll", schedule, { passive: true });
  // A menu click keeps its own mark until the reader scrolls again
  addEventListener("scrollend", () => {
    if (Date.now() < jumpUntil) landedAt = scrollY;
    jumpUntil = 0;
  });
  // Section titles stick right below the header, whatever its height
  new ResizeObserver(() => root.style.setProperty("--hh", `${header.offsetHeight}px`)).observe(header);
  // Also covers opened jobs, older projects, loaded fonts and rotated phones
  new ResizeObserver(() => {
    schedule();
    if (current >= 0) mark(current, true);
  }).observe($(".A .in"));

  /* Pieces rise softly whenever they enter the screen ------------------------ */
  if (!calm) {
    let lastY = scrollY;
    const rise = new IntersectionObserver(
      (entries) => {
        const from = scrollY < lastY ? -22 : 22;

        lastY = scrollY;
        entries
          .filter((entry) => entry.isIntersecting && !entry.target.getAnimations().some((a) => a.playState === "running"))
          .forEach(({ target }, i) => {
            target.animate(
              [
                { opacity: 0, transform: `translateY(${from}px)` },
                { opacity: 1, transform: "none" },
              ],
              { duration: 850, delay: Math.min(i * 70, 600), easing: "cubic-bezier(.2,.75,.25,1)", fill: "backwards" },
            );
          });
      },
      { rootMargin: "0px 0px -4% 0px" },
    );

    if (!intro) rise.observe($(".A h1"));
    shown.then(() =>
      $$(".A .plug,.A .chip,.A .job,.A .tp li,.A .cable,.A .pj>li,.A #flow,.A .ci li,.A .ct").forEach((el) => rise.observe(el)),
    );
  }

  /* Power on: chips, certifications, French wires and education line --------- */
  const powerOn = (el) => {
    if (calm) {
      el.classList.add("on");
      return;
    }

    const share = Math.min(0.35, 200 / el.offsetHeight);

    new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) el.classList.remove("on");
        else if (entry.intersectionRatio >= share - 0.01) el.classList.add("on");
      },
      { threshold: [0, share] },
    ).observe(el);
  };

  shown.then(() => $$(".A .ci,.A .chip,.A .tp li,.A .cable").forEach(powerOn));

  /* How I connect SAP and React: loops while on screen ----------------------- */
  const card = $("#flow");
  const line = $(".run", card);
  const steps = $$(".rail button", card);
  const codes = $$(".cs pre", card);
  const last = steps.length - 1;
  let step = 0;
  let timer;
  let visible = false;
  let hovered = false;
  let readUntil = 0;

  const show = (index) => {
    step = index;
    steps.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(i === index));
      button.classList.toggle("past", i <= index);
    });
    codes.forEach((code, i) => code.classList.toggle("on", i === index));
    line.style.transform = `scaleX(${index / last})`;
    $(".ex", card).textContent = steps[index].dataset.text;
  };

  const stop = () => {
    clearTimeout(timer);
    line.classList.remove("z");
  };

  const play = (delay) => {
    stop();
    if (!calm && visible && !hovered) timer = setTimeout(next, delay);
  };

  const next = () => {
    if (step < last) {
      show(step + 1);
      play(step < last ? 2300 : 3400);
      return;
    }

    // Fade the line out, rewind it unseen, start again
    line.classList.add("z");
    timer = setTimeout(() => {
      show(0);
      void line.offsetWidth;
      play(2300);
    }, 500);
  };

  steps.forEach((button, index) => {
    button.addEventListener("click", () => {
      show(index);
      readUntil = Date.now() + 8000;
      play(8000);
    });
  });
  card.addEventListener("pointerdown", () => play(8000));
  card.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse") return;
    hovered = true;
    stop();
  });
  card.addEventListener("pointerleave", () => {
    if (!hovered) return;
    hovered = false;
    play(Math.max(1200, readUntil - Date.now()));
  });
  show(calm ? last : 0);
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      play(1600);
    },
    { threshold: 0.3 },
  ).observe($(".fs", card));

  /* Copy email --------------------------------------------------------------- */
  const toast = $("#ts");
  let toastTimer;

  $("#cp").addEventListener("click", async ({ currentTarget: { dataset } }) => {
    let message = dataset.done;

    try {
      await navigator.clipboard.writeText(dataset.copy);
    } catch (error) {
      message = dataset.copy;
    }

    toast.textContent = message;
    toast.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("on"), 2600);
  });

  update();

  /* Name: types itself when the page opens at the top ------------------------- */
  // The text stays in the page: letters not typed yet are only painted transparent
  // It starts on one line in the middle of the screen, then glides to its place
  if (intro) {
    const cursor = $(".cur", title);
    const surname = $(".nw", title);
    const texts = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    const letters = [];

    while (texts.nextNode()) {
      const node = texts.currentNode;

      [...node.data].forEach((letter, i) => {
        if (letter.trim()) letters.push([node, i]);
      });
    }

    const last = letters.at(-1);
    const untyped = new Range();
    const box = ([node, i]) => {
      const range = new Range();

      range.setStart(node, i);
      range.setEnd(node, i + 1);
      return range.getBoundingClientRect();
    };
    const secondWord = letters.findIndex(([node]) => node === last[0]);
    let scale = 1;

    // Transforms only: the layout below never moves
    const centre = () => {
      title.style.transform = surname.style.transform = cursor.style.translate = "";

      const home = title.getBoundingClientRect();
      const first = box(letters[0]);
      const before = box(letters[secondWord - 1]);
      const after = box(letters[secondWord]);
      const wrapped = after.top - before.top > 5;
      const dx = wrapped ? before.right + parseFloat(getComputedStyle(title).fontSize) * 0.2 - after.left : 0;
      const dy = wrapped ? before.top - after.top : 0;
      const right = cursor.getBoundingClientRect().right + dx;

      scale = Math.min(1.15, (root.clientWidth - 40) / (right - first.left));

      const x = root.clientWidth / 2 - home.left - scale * ((first.left + right) / 2 - home.left);
      const y = innerHeight * 0.46 - home.top - scale * ((first.top + first.bottom) / 2 - home.top);

      title.style.transformOrigin = "0 0";
      title.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
      if (wrapped) surname.style.transform = `translate(${dx}px, ${dy}px)`;
    };

    const land = () => {
      [title, surname].forEach((el) => {
        const { transform } = el.style;

        el.style.transform = "";
        if (!transform) return;

        // On phones the surname first tucks under the first name, then both rise together
        const path =
          el === surname
            ? [
                { transform, easing: "ease-in" },
                { transform: transform.replace(/, .*/, ", 0px)"), offset: 0.2, easing: "ease-out" },
                { transform: "none", offset: 0.5 },
                { transform: "none" },
              ]
            : [{ transform }, { transform: "none" }];

        el.animate(path, { duration: 700, easing: el === surname ? "linear" : "cubic-bezier(.65,0,.2,1)" }).onfinish = () =>
          (el.style.transformOrigin = "");
      });
      cursor.style.translate = cursor.style.animation = "";
      setTimeout(() => {
        root.classList.replace("intro", "shown");
        setTimeout(() => root.classList.remove("shown"), 1400);
        reveal();
      }, 310);
    };

    const type = (count) => {
      centre();
      title.style.opacity = "";

      if (count === letters.length) {
        CSS.highlights.delete("untyped");
        setTimeout(land, 140);
        return;
      }

      const from = box(letters[Math.max(count - 1, 0)]);
      const end = box(last);

      untyped.setStart(...letters[count]);
      untyped.setEnd(last[0], last[1] + 1);
      cursor.style.translate = `${((count ? from.right : from.left) - end.right) / scale}px`;

      // An even rhythm looks robotic: vary it a little, and breathe between the two words
      const pause = count ? 32 + Math.random() * 28 + (count === secondWord ? 65 : 0) : 170;

      setTimeout(type, pause, count + 1);
    };

    title.style.opacity = 0;
    cursor.style.animation = "none";
    CSS.highlights.set("untyped", new Highlight(untyped));
    // Measured with the real font, but never waits long for it
    Promise.race([document.fonts.load("400 70px Caveat", "Zayidu Ansari"), new Promise((resolve) => setTimeout(resolve, 500))])
      .catch(() => {})
      .then(() => type(0));
  }

  /* Footer: keeps the copyright year current */
  $("#yr").textContent = new Date().getFullYear();
})();
