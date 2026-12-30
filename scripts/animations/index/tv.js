const TV_CHANNELS = [
    "Изучение, сохранение и популяризация этнических армянских танцев. Мы знакомим с традиционной хореографией, её историческими особенностями и культурным значением, обеспечивая преемственность национальных танцевальных традиций.",
    "Объединяет традиционную армянскую хореографию и современные постановочные решения. Мы работаем над созданием оригинальных номеров, уделяя внимание композиции, пластике, артистизму и художественной выразительности каждого выступления.",
    "Наш ансамбль предлагает танцевальное сопровождение мероприятий различного масштаба и формата. Мы готовим выступления на заказ, подбираем репертуар и разрабатываем индивидуальные постановки, учитывая пожелания организаторов и особенности каждого события."
];

function createTvController(rootSection) {
    const tvRoot = rootSection?.querySelector(".tv");
    const carpet = tvRoot?.querySelector(".tv__carpet");
    const device = tvRoot?.querySelector(".tv__device");
    const screen = tvRoot?.querySelector(".tv__screen");
    const videos = tvRoot ? Array.from(tvRoot.querySelectorAll(".tv__video")) : [];
    const noiseEl = tvRoot?.querySelector(".tv__noise");
    const knob = tvRoot?.querySelector(".tv__knob");
    const hand = tvRoot?.querySelector(".tv__hand");
    const caption = tvRoot?.querySelector(".tv__caption");
    const textEl = tvRoot?.querySelector(".tv__text");

    if (!tvRoot || !carpet || !device || !screen || !videos.length || !noiseEl || !knob || !hand || !caption || !textEl) {
        return null;
    }

    const KNOB_STEP_DEG = 14;
    const CARPET_ANGLE = 69;
    let currentChannel = 0;
    let warmedUp = false;

    videos.forEach((v) => {
        v.pause();
        v.currentTime = 0;
    });

    const warmup = () => {
        if (warmedUp) return;
        warmedUp = true;
        if (videos[0]) {
            videos[0].preload = "auto";
            if (videos[0].readyState === 0) {
                videos[0].load();
            }
        }
        tvRoot.querySelectorAll("img").forEach((img) => {
            img.decode?.().catch(() => {});
        });
    };

    const setChannelImmediate = (idx) => {
        currentChannel = Math.max(0, Math.min(TV_CHANNELS.length - 1, idx));
        videos.forEach((v, i) => {
            gsap.set(v, { opacity: i === currentChannel ? 1 : 0 });
            if (i === currentChannel) {
                v.preload = "auto";
                v.play().catch(() => {});
            } else {
                v.pause();
            }
        });
        textEl.textContent = TV_CHANNELS[currentChannel];
        gsap.set(knob, { rotation: currentChannel * KNOB_STEP_DEG });
    };

    const getPullbackTransform = () => {
        const prevTransform = device.style.transform;
        device.style.transform = "none";
        const rect = screen.getBoundingClientRect();
        device.style.transform = prevTransform;

        const vw = window.innerWidth;
        const vh = window.innerHeight;
        // Запас 1.14x гарантирует, что на старте рамка телевизора полностью за пределами экрана
        const scale = Math.max(vw / rect.width, vh / rect.height) * 1.14;
        const screenCenterX = rect.left + rect.width / 2;
        const screenCenterY = rect.top + rect.height / 2;

        return {
            x: vw / 2 - screenCenterX,
            y: vh / 2 - screenCenterY,
            scale
        };
    };

    // Переход 2-е полноэкранное видео -> видео уже в экране телевизора и отдаляется в комнату
    const enterFromHero = ({ secondaryVideo, heroDescription, onComplete }) => {
        warmup();
        currentChannel = 0;
        textEl.textContent = TV_CHANNELS[0];
        gsap.set(knob, { rotation: 0 });
        hand.classList.remove("tv__hand--active");
        gsap.set(hand, { x: "65vw", y: "50vh", rotation: 0 });
        gsap.set(noiseEl, { opacity: 0 });

        videos.forEach((v, i) => {
            gsap.set(v, { opacity: i === 0 ? 1 : 0 });
            if (i === 0) {
                v.currentTime = 0;
                v.play().catch(() => {});
            } else {
                v.pause();
                v.currentTime = 0;
            }
        });

        // Включаем display: flex до замера, но на первом невидимом кадре (opacity: 0)
        tvRoot.classList.add("tv--active");
        tvRoot.setAttribute("aria-hidden", "false");
        const activeStart = getPullbackTransform();

        gsap.set(tvRoot, { opacity: 0, backgroundColor: "#FFF7E8" });
        gsap.set(device, { x: activeStart.x, y: activeStart.y, scale: activeStart.scale, force3D: true });
        gsap.set(carpet, { y: "-85vh", rotation: CARPET_ANGLE, force3D: true });
        gsap.set(caption, { opacity: 0, y: 24 });

        const enterTl = gsap.timeline({
            paused: true,
            onComplete: () => {
                // Подгружаем следующий канал заранее только когда телевизор уже открыт
                if (videos[1]) videos[1].preload = "auto";
                onComplete?.();
            }
        });

        if (heroDescription) {
            enterTl.to(heroDescription, {
                opacity: 0,
                y: 16,
                duration: 0.2,
                ease: "power1.out"
            }, 0);
        }

        // 1. Сначала только видео мягко переключается в цветной канал пока экран ещё на весь viewport (рамка за кадром)
        enterTl.to(tvRoot, {
            opacity: 1,
            duration: 0.2,
            ease: "none"
        }, 0)

        // 2. Затем экран уже внутри телевизора плавно отдаляется в комнату
        .to(device, {
            x: 0,
            y: 0,
            scale: 1,
            force3D: true,
            duration: 1.55,
            ease: "sine.inOut"
        }, 0.1)
        .to(carpet, {
            y: 0,
            rotation: CARPET_ANGLE,
            force3D: true,
            duration: 1.35,
            ease: "power2.out"
        }, 0.45)
        .to(caption, {
            opacity: 1,
            y: 0,
            duration: 0.65,
            ease: "sine.out"
        }, 1.05);

        if (secondaryVideo) {
            enterTl.add(() => secondaryVideo.pause(), 0.25);
        }

        // Запускаем таймлайн со следующего кадра, чтобы браузер уже завершил раскладку .tv без скачка
        requestAnimationFrame(() => enterTl.play());
    };

    // Обратный переход Телевизор (Канал 1) -> 2-е полноэкранное видео
    const exitToHero = ({ secondaryVideo, heroDescription, onComplete }) => {
        if (secondaryVideo) {
            secondaryVideo.play().catch(() => {});
        }
        const target = getPullbackTransform();

        const exitTl = gsap.timeline({
            onComplete: () => {
                videos.forEach((v) => v.pause());
                tvRoot.classList.remove("tv--active");
                tvRoot.setAttribute("aria-hidden", "true");
                gsap.set(tvRoot, { opacity: 0 });
                gsap.set(device, { clearProps: "x,y,scale" });
                onComplete?.();
            }
        });

        exitTl.to(caption, {
            opacity: 0,
            y: 18,
            duration: 0.38,
            ease: "sine.in"
        }, 0)
        .to(carpet, {
            y: "-85vh",
            rotation: CARPET_ANGLE,
            force3D: true,
            duration: 1.1,
            ease: "power2.in"
        }, 0)
        .to(device, {
            x: target.x,
            y: target.y,
            scale: target.scale,
            force3D: true,
            duration: 1.45,
            ease: "sine.inOut"
        }, 0.05)
        .to(tvRoot, {
            opacity: 0,
            duration: 0.24,
            ease: "none"
        }, 1.35);

        if (heroDescription) {
            exitTl.to(heroDescription, {
                opacity: 1,
                y: 0,
                duration: 0.4,
                ease: "power1.out"
            }, 1.3);
        }
    };

    // Переключение канала: плавный выход руки -> поворот ручки на 14deg -> помехи + смена видео и текста
    const switchChannel = (nextIdx, onComplete) => {
        const clamped = Math.max(0, Math.min(TV_CHANNELS.length - 1, nextIdx));
        if (clamped === currentChannel) {
            onComplete?.();
            return;
        }

        const prevIdx = currentChannel;
        const fromDeg = prevIdx * KNOB_STEP_DEG;
        const toDeg = clamped * KNOB_STEP_DEG;
        currentChannel = clamped;

        const nextVideo = videos[clamped];
        const prevVideo = videos[prevIdx];
        nextVideo.preload = "auto";
        nextVideo.currentTime = 0;
        nextVideo.play().catch(() => {});
        if (videos[clamped + 1]) videos[clamped + 1].preload = "auto";

        hand.classList.add("tv__hand--active");

        const switchTl = gsap.timeline({
            onComplete: () => {
                noiseEl.classList.remove("tv__noise--flicker");
                hand.classList.remove("tv__hand--active");
                prevVideo.pause();
                onComplete?.();
            }
        });

        // 1. Рука плавно тянется к ручке из-за края экрана (без opacity)
        switchTl.fromTo(hand,
            { x: "65vw", y: "50vh", rotation: fromDeg },
            {
                x: 0,
                y: 0,
                rotation: fromDeg,
                duration: 0.65,
                ease: "sine.out"
            },
            0
        )

        // 2. Плавный поворот ручки вместе с рукой на 14 градусов
        .to([knob, hand], {
            rotation: toDeg,
            duration: 0.36,
            ease: "sine.inOut"
        }, 0.58)

        // 3. В момент поворота: ч/б экран помех
        .add(() => {
            noiseEl.classList.add("tv__noise--flicker");
        }, 0.68)
        .to(noiseEl, {
            opacity: 0.9,
            duration: 0.14,
            ease: "sine.out"
        }, 0.68)

        // 4. Под помехами переключаем видео и плавно меняем текст канала
        .set(prevVideo, { opacity: 0 }, 0.86)
        .set(nextVideo, { opacity: 1 }, 0.86)
        .to(caption, {
            opacity: 0,
            y: 10,
            duration: 0.3,
            ease: "sine.inOut",
            onComplete: () => {
                textEl.textContent = TV_CHANNELS[clamped];
            }
        }, 0.54)
        .to(caption, {
            opacity: 1,
            y: 0,
            duration: 0.48,
            ease: "sine.out"
        }, 0.88)

        // 5. Помехи плавно затухают, рука плавно убирается обратно за край экрана
        .to(noiseEl, {
            opacity: 0,
            duration: 0.34,
            ease: "sine.out"
        }, 0.92)
        .to(hand, {
            x: "65vw",
            y: "50vh",
            duration: 0.65,
            ease: "sine.inOut"
        }, 0.96);
    };

    const setImmediateAtEnd = (channelIdx = TV_CHANNELS.length - 1) => {
        tvRoot.classList.add("tv--active");
        tvRoot.setAttribute("aria-hidden", "false");
        gsap.set(tvRoot, { opacity: 1, backgroundColor: "#FFF7E8" });
        gsap.set(device, { x: 0, y: 0, scale: 1 });
        gsap.set(carpet, { y: 0, rotation: CARPET_ANGLE });
        gsap.set(caption, { opacity: 1, y: 0 });
        hand.classList.remove("tv__hand--active");
        gsap.set(hand, { x: "65vw", y: "50vh" });
        gsap.set(noiseEl, { opacity: 0 });
        setChannelImmediate(channelIdx);
    };

    const handleVisibility = (isHidden) => {
        if (isHidden) {
            videos.forEach((v) => v.pause());
        } else if (tvRoot.classList.contains("tv--active")) {
            videos[currentChannel]?.play().catch(() => {});
        }
    };

    return {
        warmup,
        enterFromHero,
        exitToHero,
        switchChannel,
        setImmediateAtEnd,
        handleVisibility,
        getCurrentChannel: () => currentChannel,
        cleanup: () => {}
    };
}
