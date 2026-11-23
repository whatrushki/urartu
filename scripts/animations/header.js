// =========================================================
// ФИКСИРОВАННАЯ ШАПКА, ДИНАМИЧЕСКИЙ ФОН И БУРГЕР-МЕНЮ
// =========================================================

function initSiteHeader() {
  const header = document.querySelector("#site-header");
  const burger = document.querySelector("#burger-toggle");
  const mobileMenu = document.querySelector("#mobile-menu");
  const menuLinks = document.querySelectorAll(".mobile-menu__link, .site-header__link");

  if (!header) return;

  // Секции сайта, на которых шапка становится тёмной со светлым текстом
  const darkSections = new Set([
    "history",
    "symbols",
    "dances",
    "costumes",
    "director",
    "ensemble",
    "developers"
  ]);

  const sections = Array.from(document.querySelectorAll("section[id]"));

  let isMenuOpen = false;

  const costumesSection = document.querySelector("#costumes");
  const directorSection = document.querySelector("#director");

  let isScrolled = null;
  let isHidden = null;
  let isDark = null;
  let ticking = false;

  let sectionData = [];
  let costumesTop = 0;
  let directorTop = 0;

  // Измеряем координаты секций один раз, обновляем при resize и ScrollTrigger refresh
  const measureSections = () => {
    const scrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop;
    sectionData = sections.map((sec) => {
      const rect = sec.getBoundingClientRect();
      return {
        id: sec.id,
        top: rect.top + scrollY,
        bottom: rect.bottom + scrollY
      };
    });

    if (costumesSection) {
      costumesTop = costumesSection.getBoundingClientRect().top + scrollY;
    }
    if (directorSection) {
      directorTop = directorSection.getBoundingClientRect().top + scrollY;
    }
  };

  // 1. Определение активной темы, видимости и состояния скролла (чистая арифметика, 0 reflow)
  const updateHeaderState = () => {
    const scrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop;

    // Стеклянный фон появляется при скролле дальше 30px
    const shouldScroll = scrollY > 30;
    if (isScrolled !== shouldScroll) {
      isScrolled = shouldScroll;
      header.classList.toggle("site-header--scrolled", shouldScroll);
    }

    // Скрытие шапки перед блоком костюмов и возвращение на блоке преподавателя
    if (costumesSection && directorSection && costumesTop > 0) {
      const inCostumesZone = (costumesTop - scrollY <= 120) && (directorTop - scrollY > 80);
      const shouldHide = inCostumesZone && !isMenuOpen;

      if (isHidden !== shouldHide) {
        isHidden = shouldHide;
        header.classList.toggle("site-header--hidden", shouldHide);
      }
    }

    // Определяем секцию под шапкой (на линии 55px от верха экрана)
    const currentY = scrollY + 55;
    let currentDark = false;

    for (let i = 0; i < sectionData.length; i++) {
      if (currentY >= sectionData[i].top && currentY < sectionData[i].bottom) {
        if (darkSections.has(sectionData[i].id)) {
          currentDark = true;
        }
        break;
      }
    }

    if (isDark !== currentDark) {
      isDark = currentDark;
      header.classList.toggle("site-header--dark-theme", currentDark);
    }
  };

  const onScroll = () => {
    if (!ticking) {
      requestAnimationFrame(() => {
        updateHeaderState();
        ticking = false;
      });
      ticking = true;
    }
  };

  // Первоначальный замер и калибровка
  measureSections();
  window.addEventListener("resize", measureSections, { passive: true });
  if (window.ScrollTrigger) {
    ScrollTrigger.addEventListener("refresh", measureSections);
  }
  setTimeout(measureSections, 400);

  // Слушатель скролла с синхронизацией по rAF
  window.addEventListener("scroll", onScroll, { passive: true });
  if (window.lenis) {
    window.lenis.on("scroll", onScroll);
  }
  updateHeaderState();

  // 2. Логика бургер-меню для мобилок
  if (burger && mobileMenu) {
    const preventTouch = (e) => {
      e.preventDefault();
    };

    const openMenu = () => {
      isMenuOpen = true;
      header.classList.add("menu-is-open");
      header.classList.remove("site-header--hidden");
      burger.classList.add("is-active");
      burger.setAttribute("aria-expanded", "true");
      mobileMenu.classList.add("is-open");
      mobileMenu.setAttribute("aria-hidden", "false");

      // Блокируем скролл страницы и оверскролл на мобильных устройствах
      document.body.classList.add("menu-is-open");
      document.documentElement.classList.add("menu-is-open");
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
      mobileMenu.addEventListener("touchmove", preventTouch, { passive: false });
      if (window.lenis) window.lenis.stop();
    };

    const closeMenu = () => {
      isMenuOpen = false;
      header.classList.remove("menu-is-open");
      burger.classList.remove("is-active");
      burger.setAttribute("aria-expanded", "false");
      mobileMenu.classList.remove("is-open");
      mobileMenu.setAttribute("aria-hidden", "true");

      // Разблокируем скролл страницы
      document.body.classList.remove("menu-is-open");
      document.documentElement.classList.remove("menu-is-open");
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
      mobileMenu.removeEventListener("touchmove", preventTouch);
      if (window.lenis) window.lenis.start();

      updateHeaderState();
    };

    burger.addEventListener("click", () => {
      if (isMenuOpen) {
        closeMenu();
      } else {
        openMenu();
      }
    });

    // Закрытие по Escape
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && isMenuOpen) {
        closeMenu();
      }
    });

    // Плавный скролл при клике на пункты меню
    menuLinks.forEach((link) => {
      link.addEventListener("click", (e) => {
        const href = link.getAttribute("href");
        if (href && href.startsWith("#") && href.length > 1) {
          const target = document.querySelector(href);
          if (target) {
            e.preventDefault();
            if (isMenuOpen) {
              closeMenu();
            }

            // Даем браузеру снять блокировку скролла перед началом анимации перехода
            requestAnimationFrame(() => {
              setTimeout(() => {
                if (window.lenis) {
                  window.lenis.scrollTo(target, { offset: -70 });
                } else {
                  const headerOffset = 70;
                  const elementPosition = target.getBoundingClientRect().top;
                  const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
                  window.scrollTo({
                    top: offsetPosition,
                    behavior: "smooth"
                  });
                }
              }, 40);
            });
          }
        }
      });
    });

    // Клик на затемненную область оверлея закрывает меню
    mobileMenu.addEventListener("click", (e) => {
      if (e.target === mobileMenu && isMenuOpen) {
        closeMenu();
      }
    });
  }

  // Клик на логотип плавно скроллит наверх
  const logoLink = document.querySelector(".site-header__logo-link");
  if (logoLink) {
    logoLink.addEventListener("click", (e) => {
      e.preventDefault();
      if (window.lenis) {
        window.lenis.scrollTo(0);
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }
}
