function initHero() {
    const section = document.querySelector("#hero");
    const videoWrapper = section?.querySelector(".hero__video-wrapper");
    const primaryVideo = section?.querySelector(".hero__video--primary");
    const secondaryVideo = section?.querySelector(".hero__video--secondary");
    const soffits = section?.querySelector(".hero__soffits");
    const leftCurtain = section?.querySelector(".hero__curtain--left");
    const rightCurtain = section?.querySelector(".hero__curtain--right");
    const audience = section?.querySelector(".hero__audience");
    const logo = section?.querySelector(".hero__logo");
    const description = section?.querySelector(".hero__description");
    if (!section || !videoWrapper || !primaryVideo || !secondaryVideo || !soffits || !leftCurtain || !rightCurtain || !audience || !logo || !description) return;

    if (typeof section._heroCleanup === "function") {
        section._heroCleanup();
    }

    const tvController = typeof createTvController === "function" ? createTvController(section) : null;

    const curtainScale = 1.5;
    const getLeftCurtainExit = () => -(leftCurtain.offsetWidth * curtainScale + window.innerWidth * 0.05);
    const getRightCurtainExit = () => rightCurtain.offsetWidth * curtainScale + window.innerWidth * 0.05;
    const getStartHeight = () => Math.max(0, section.clientHeight - audience.offsetHeight + 4);
    const getAudienceDrop = () => audience.offsetHeight + 2;

    // Таймлайн шага 0 -> 1 (Занавес/сцена -> Полноэкранное 2-е видео + описание)
    const tl = gsap.timeline({ paused: true });

    tl.to(logo, {
        opacity: 0,
        scale: 0.94,
        duration: 0.28,
        ease: "power1.out"
    }, 0)
    .to(audience, {
        y: getAudienceDrop,
        duration: 0.78,
        ease: "none"
    }, 0)
    .to(soffits, {
        yPercent: -120,
        duration: 0.65,
        ease: "none"
    }, 0)
    .fromTo(videoWrapper,
        { height: getStartHeight },
        {
            height: () => section.clientHeight,
            duration: 0.76,
            ease: "none"
        },
        0
    )
    .fromTo([primaryVideo, secondaryVideo],
        { scale: 1 },
        {
            scale: 1.14,
            duration: 0.95,
            ease: "none"
        },
        0
    )
    .to(leftCurtain, {
        x: getLeftCurtainExit,
        scale: curtainScale,
        duration: 1,
        ease: "none"
    }, 0)
    .to(rightCurtain, {
        x: getRightCurtainExit,
        scale: curtainScale,
        duration: 1,
        ease: "none"
    }, 0)
    .to(secondaryVideo, {
        opacity: 1,
        duration: 0.42,
        ease: "none"
    }, 0.42)
    .fromTo(description,
        { opacity: 0, y: 24 },
        {
            opacity: 1,
            y: 0,
            duration: 0.35,
            ease: "power1.out"
        },
        0.62
    );

    // Шаги наверху:
    // 0: сцена с занавесом и лого
    // 1: 2-е полноэкранное видео + текст
    // 2: телевизор, канал 1 (Этника)
    // 3: телевизор, канал 2 (Сценические)
    // 4: телевизор, канал 3 (Заказы) -> после него разрешается скролл к #filials
    const MAX_STEP = tvController ? 4 : 1;
    let step = (window.scrollY || window.pageYOffset || 0) > 10 ? MAX_STEP : 0;
    let isAnimating = false;
    let shieldUntil = 0;
    let shieldMaxUntil = 0;
    let shieldDir = 0;
    let lastWheelTime = 0;
    let touchStartY = 0;
    let lastScrollY = window.scrollY || window.pageYOffset || 0;

    if (step === MAX_STEP && tvController) {
        tl.progress(1);
        primaryVideo.pause();
        secondaryVideo.pause();
        tvController.setImmediateAtEnd(2);
    } else if (step === 1) {
        tl.progress(1);
        primaryVideo.pause();
        secondaryVideo.play().catch(() => {});
        tvController?.warmup?.();
    } else {
        secondaryVideo.pause();
        secondaryVideo.currentTime = 0;
        window.lenis?.stop();
    }

    const lockScrollAtTop = () => {
        window.lenis?.scrollTo(0, { immediate: true, force: true });
        window.lenis?.stop();
        window.scrollTo(0, 0);
    };

    const finishTransition = (targetStep, dir, unlockScroll = false) => {
        step = targetStep;
        isAnimating = false;
        const now = performance.now();
        shieldDir = dir;
        shieldUntil = now + 260;
        shieldMaxUntil = now + 520;
        lastWheelTime = now;

        if (unlockScroll) {
            window.lenis?.scrollTo(0, { immediate: true, force: true });
            window.lenis?.start();
            ScrollTrigger.refresh();
        }
    };

    const goToStep = (nextStep) => {
        if (isAnimating || nextStep === step || nextStep < 0 || nextStep > MAX_STEP) return;
        const dir = nextStep > step ? 1 : -1;
        isAnimating = true;
        shieldDir = dir;
        lockScrollAtTop();

        // Шаг 0 -> 1: занавес открывается на 2-е полноэкранное видео
        if (step === 0 && nextStep === 1) {
            secondaryVideo.currentTime = 0;
            secondaryVideo.play().catch(() => {});
            tl.invalidate();
            tl.tweenTo(tl.duration(), {
                duration: 1.8,
                ease: "sine.inOut",
                onComplete: () => {
                    primaryVideo.pause();
                    tvController?.warmup?.();
                    finishTransition(1, 1, !tvController);
                }
            });
            return;
        }

        // Шаг 1 -> 0: возврат занавеса и зрителей на исходную сцену
        if (step === 1 && nextStep === 0) {
            primaryVideo.play().catch(() => {});
            tl.tweenTo(0, {
                duration: 1.8,
                ease: "sine.inOut",
                onComplete: () => {
                    secondaryVideo.pause();
                    secondaryVideo.currentTime = 0;
                    gsap.set(videoWrapper, { clearProps: "height" });
                    finishTransition(0, -1, false);
                }
            });
            return;
        }

        // Шаг 1 -> 2: видео отдаляется в телевизор + съезжает ковёр + 1-й канал (Этника)
        if (step === 1 && nextStep === 2 && tvController) {
            tvController.enterFromHero({
                secondaryVideo,
                heroDescription: description,
                onComplete: () => finishTransition(2, 1, false)
            });
            return;
        }

        // Шаг 2 -> 1: телевизор приближается обратно к полноэкранному 2-му видео
        if (step === 2 && nextStep === 1 && tvController) {
            tvController.exitToHero({
                secondaryVideo,
                heroDescription: description,
                onComplete: () => finishTransition(1, -1, false)
            });
            return;
        }

        // Переключения каналов внутри телевизора: шаги 2 <-> 3 <-> 4 (каналы 0 <-> 1 <-> 2)
        if (tvController) {
            const targetChannel = nextStep - 2;
            tvController.switchChannel(targetChannel, () => {
                finishTransition(nextStep, dir, nextStep === MAX_STEP);
            });
        }
    };

    const blockEvent = (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
    };

    const isShieldActive = (dir, now, isWheel) => {
        if (isAnimating) return true;
        if (shieldDir === 0 || dir !== shieldDir) return false;
        if (now < shieldUntil) return true;
        if (isWheel && now < shieldMaxUntil && now - lastWheelTime < 120) return true;
        shieldDir = 0;
        return false;
    };

    const handleGesture = (dir, e, isWheel = false) => {
        const y = window.scrollY || window.pageYOffset || 0;
        const now = performance.now();

        if (isShieldActive(dir, now, isWheel)) {
            if (isWheel) lastWheelTime = now;
            blockEvent(e);
            return true;
        }

        // Движение вперёд по шагам 0 -> 1 -> 2 -> 3 -> 4 (строго по одному шагу)
        if (dir > 0 && step < MAX_STEP && y <= 10) {
            blockEvent(e);
            goToStep(step + 1);
            return true;
        }

        // Движение назад в самом верху по шагам 4 -> 3 -> 2 -> 1 -> 0
        if (dir < 0 && step > 0 && y <= 15) {
            blockEvent(e);
            goToStep(step - 1);
            return true;
        }

        return false;
    };

    const onWheel = (e) => {
        const absDelta = Math.abs(e.deltaY);
        const now = performance.now();
        const dir = e.deltaY > 0 ? 1 : -1;

        if (absDelta < 2) {
            if (isShieldActive(dir, now, true)) {
                lastWheelTime = now;
                blockEvent(e);
            }
            return;
        }

        handleGesture(dir, e, true);
    };

    const onTouchStart = (e) => {
        if (e.touches && e.touches.length) {
            touchStartY = e.touches[0].clientY;
        }
    };

    const onTouchMove = (e) => {
        if (isAnimating) {
            blockEvent(e);
            return;
        }
        if (!e.touches || !e.touches.length) return;
        const deltaY = touchStartY - e.touches[0].clientY;
        if (Math.abs(deltaY) < 10) return;
        handleGesture(deltaY > 0 ? 1 : -1, e, false);
    };

    const onKeyDown = (e) => {
        if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === " ") {
            handleGesture(1, e, false);
        } else if (e.key === "ArrowUp" || e.key === "PageUp") {
            handleGesture(-1, e, false);
        }
    };

    const onScroll = () => {
        const y = window.scrollY || window.pageYOffset || 0;

        if (step < MAX_STEP && y > 4 && y <= 80) {
            goToStep(step + 1);
            return;
        }

        // При возврате с #filials до самого верха автоматически переходим на шаг назад (с 4 -> 3)
        if (step === MAX_STEP && y <= 3 && lastScrollY > 3) {
            goToStep(MAX_STEP - 1);
        } else if (step < MAX_STEP && y > 80) {
            tl.progress(1);
            primaryVideo.pause();
            secondaryVideo.pause();
            if (tvController) {
                tvController.setImmediateAtEnd(2);
            }
            step = MAX_STEP;
            window.lenis?.start();
        }

        lastScrollY = y;
    };

    const onResize = () => {
        if (step === 0) {
            gsap.set(videoWrapper, { clearProps: "height" });
        } else {
            gsap.set(videoWrapper, { height: section.clientHeight });
        }
    };

    const onVisibilityChange = () => {
        if (document.hidden) {
            primaryVideo.pause();
            secondaryVideo.pause();
        } else {
            // Принудительно освежаем композитинг слоёв при пробуждении вкладки после сна GPU
            requestAnimationFrame(() => {
                section.style.outline = "1px solid transparent";
                requestAnimationFrame(() => {
                    section.style.outline = "";
                });
            });

            if (step === 0) {
                primaryVideo.play().catch(() => {});
            } else if (step === 1) {
                secondaryVideo.play().catch(() => {});
            }
        }
        tvController?.handleVisibility(document.hidden);
    };

    window.addEventListener("wheel", onWheel, { passive: false, capture: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true, capture: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false, capture: true });
    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);

    section._heroCleanup = () => {
        window.removeEventListener("wheel", onWheel, { capture: true });
        window.removeEventListener("touchstart", onTouchStart, { capture: true });
        window.removeEventListener("touchmove", onTouchMove, { passive: false, capture: true });
        window.removeEventListener("keydown", onKeyDown, { capture: true });
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onResize);
        document.removeEventListener("visibilitychange", onVisibilityChange);
        tvController?.cleanup();
    };
}
