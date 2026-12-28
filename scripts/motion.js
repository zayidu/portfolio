// Scroll animations. Each piece of a section animates in whenever it enters the
// screen: up from below when scrolling down, down from above when scrolling up.
// Only opacity, transform and clip-path are animated, so the layout never moves.
(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  if (!('IntersectionObserver' in window) || !Element.prototype.animate || reducedMotion.matches) {
    return;
  }

  const EASING = 'cubic-bezier(0.16, 1, 0.3, 1)';
  const STAGGER = 80;
  const MAX_STAGGERED = 5;
  const INTERRUPTIONS = ['wheel', 'touchstart', 'keydown'];

  const TARGETS = {
    // Handwritten headings are "written" from left to right
    write: 'main > section h2, footer h2',
    // Text rises softly
    rise: [
      'header .column-wide > h2',
      'header .column-wide > p',
      'main > section > .content-wrap > p',
      '.summary > p',
      '.summary > ul > li',
      '.job-details',
      '.job-summary > :not(ul)',
      '.job-summary > ul > li',
      '.certification-item',
      'section.certification-item-b2 > *',
      '.project-item h3',
      '.project-item p',
      '.project-item .btn',
      '.education-item',
      '.contact-info',
    ].join(),
    // Pictures are uncovered from the bottom up (never rescaled, so they stay sharp)
    unveil: '.profile-img, .project-item img:not(.project-title-logo), img.delf-b2-content-img',
    // The blue and red bands open from the outer edges
    flag: '.flag',
  };

  const HIDDEN = {
    write: {
      below: { clipPath: 'inset(-20% 100% -20% -5%)' },
      above: { transform: 'translateY(-18px)' },
    },
    rise: {
      below: { transform: 'translateY(18px)' },
      above: { transform: 'translateY(-18px)' },
    },
    unveil: {
      below: { clipPath: 'inset(22% 0 0 0)' },
      above: { clipPath: 'inset(0 0 22% 0)' },
    },
  };

  const SHOWN = {
    write: { clipPath: 'inset(-20% -5% -20% -5%)' },
    rise: {},
    unveil: { clipPath: 'inset(0 0 0 0)' },
  };

  const DURATION = { write: 1300, rise: 1100, unveil: 1300, flag: 1500 };

  const kinds = new Map();
  const running = new Map();

  const play = (element, kind, side, delay) => {
    const timing = { duration: DURATION[kind], delay, easing: EASING, fill: 'backwards' };

    if (kind === 'flag') {
      return [
        ['::before', 'left'],
        ['::after', 'right'],
      ].map(([pseudoElement, transformOrigin]) =>
        element.animate(
          [
            { transform: 'scaleX(0)', transformOrigin },
            { transform: 'scaleX(1)', transformOrigin },
          ],
          { ...timing, pseudoElement }
        )
      );
    }

    const from = HIDDEN[kind][side];
    const to = 'transform' in from ? { transform: 'none' } : SHOWN[kind];

    return [element.animate([{ opacity: 0, ...from }, { opacity: 1, ...to }], timing)];
  };

  // Entering counts from a little inside the screen, past the menu bar. The margins
  // are larger than the 18px movement, so an animation can never push its element
  // back out.
  const TOP_MARGIN = 45;
  const BOTTOM_MARGIN = 40;

  // Set while a menu click (or "back to top") is scrolling the page to a section
  let jump = null;

  const isWaiting = (element) => element.hasAttribute('data-reveal');

  const isOffScreen = ({ top, bottom }) => bottom <= 0 || top >= window.innerHeight;

  const bringIn = (elements, side) => {
    elements.forEach((element, order) => {
      try {
        if (!reducedMotion.matches) {
          const delay = Math.min(order, MAX_STAGGERED) * STAGGER;

          running.set(element, play(element, kinds.get(element), side, delay));
        }
      } finally {
        // Whatever happens above, the content ends up visible
        element.removeAttribute('data-reveal');
      }
    });
  };

  // Get elements ready to animate in again, but never one that can be seen
  const rearm = (elements) => {
    elements
      .filter((element) => !isWaiting(element) && isOffScreen(element.getBoundingClientRect()))
      .forEach((element) => {
        (running.get(element) || []).forEach((animation) => animation.cancel());
        running.delete(element);
        element.dataset.reveal = kinds.get(element);
      });
  };

  const entering = new IntersectionObserver(
    (entries) => {
      if (jump) {
        return;
      }

      const middle = window.innerHeight / 2;
      const arrivals = entries
        .filter(({ isIntersecting, target }) => isIntersecting && isWaiting(target))
        .map(({ target, boundingClientRect: { top, bottom } }) => ({
          target,
          top,
          above: (top + bottom) / 2 < middle,
        }))
        .sort((a, b) => a.top - b.top);
      const pick = (above) => arrivals.filter((item) => item.above === above).map(({ target }) => target);

      bringIn(pick(true).reverse(), 'above');
      bringIn(pick(false), 'below');
    },
    { rootMargin: `-${TOP_MARGIN}px 0px -${BOTTOM_MARGIN}px 0px` }
  );

  const leaving = new IntersectionObserver((entries) => {
    if (!jump) {
      rearm(entries.filter(({ isIntersecting }) => !isIntersecting).map(({ target }) => target));
    }
  });

  // Menu clicks and "back to top". Sections passed on the way stay still and visible;
  // the chosen section waits, then animates from top to bottom on arrival.
  const land = () => {
    const { section, interrupt } = jump;

    jump = null;
    INTERRUPTIONS.forEach((type) => window.removeEventListener(type, interrupt));

    const all = [...kinds.keys()];
    const visible = all
      .filter((element) => isWaiting(element) && section.contains(element))
      .map((element) => [element, element.getBoundingClientRect()])
      .filter(([, { top, bottom }]) => bottom > TOP_MARGIN && top < window.innerHeight - BOTTOM_MARGIN)
      .sort(([, a], [, b]) => a.top - b.top)
      .map(([element]) => element);

    bringIn(visible, 'below');
    rearm(all);
  };

  const startJump = (section) => {
    if (jump) {
      land();
    }

    const nav = document.querySelector('nav');
    const furthest = document.documentElement.scrollHeight - window.innerHeight;
    const wanted = section.getBoundingClientRect().top + window.scrollY - (nav ? nav.offsetHeight : 0);
    const destination = Math.max(0, Math.min(wanted, furthest));

    if (Math.abs(destination - window.scrollY) < 2) {
      return;
    }

    const current = { section, interrupt: () => jump === current && land() };
    let lastY = window.scrollY;
    let lastMove = performance.now();

    jump = current;
    INTERRUPTIONS.forEach((type) => window.addEventListener(type, current.interrupt, { passive: true }));

    kinds.forEach((kind, element) => {
      if (!section.contains(element)) {
        element.removeAttribute('data-reveal');
      }
    });
    rearm([...kinds.keys()].filter((element) => section.contains(element)));

    const follow = (now) => {
      if (jump !== current) {
        return;
      }

      if (Math.abs(window.scrollY - lastY) >= 1) {
        lastY = window.scrollY;
        lastMove = now;
      }

      // Arrived, or the scroll stopped somewhere else
      if (Math.abs(destination - window.scrollY) < 40 || now - lastMove > 250) {
        land();
        return;
      }

      requestAnimationFrame(follow);
    };

    requestAnimationFrame(follow);
  };

  Object.keys(TARGETS).forEach((kind) => {
    document.querySelectorAll(TARGETS[kind]).forEach((element) => {
      kinds.set(element, kind);
      leaving.observe(element);
      entering.observe(element);
    });
  });

  document.querySelectorAll('#nav a[href^="#"]').forEach((link) => {
    const section = document.getElementById(link.hash.slice(1));

    if (section) {
      link.addEventListener('click', () => startJump(section));
    }
  });

  const backToTop = document.querySelector('[data-back-to-top]');
  const intro = document.getElementById('about');

  if (backToTop && intro) {
    backToTop.addEventListener('click', () => startJump(intro));
  }
})();
