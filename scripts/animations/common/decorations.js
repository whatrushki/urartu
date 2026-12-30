function initDecorations() {
    const decorations = gsap.utils.toArray(".decoration");

    decorations.forEach((el) => {
        const base = gsap.getProperty(el, "rotation") || 0;
        const swing = gsap.utils.random(4, 8);

        const tween = gsap.fromTo(el,
            { rotation: base - swing },
            {
                rotation: base + swing,
                duration: gsap.utils.random(2.5, 3.5),
                delay: gsap.utils.random(0, 1),
                ease: "sine.inOut",
                repeat: -1,
                yoyo: true,
                paused: true
            }
        );

        const pinnedSection = el.closest("#costumes");
        if (pinnedSection) {
            ScrollTrigger.create({
                trigger: pinnedSection,
                start: "top bottom",
                end: () => {
                    const wrapper = pinnedSection.querySelector(".costumes__list");
                    const track = pinnedSection.querySelector(".costumes__track");
                    const slides = track ? track.querySelectorAll(".costume").length : 7;
                    const dist = wrapper ? (slides - 1) * wrapper.clientWidth : 12000;
                    return `+=${dist + pinnedSection.offsetHeight + window.innerHeight * 2}`;
                },
                onEnter: () => tween.play(),
                onLeave: () => tween.pause(),
                onEnterBack: () => tween.resume(),
                onLeaveBack: () => tween.pause()
            });
        } else {
            ScrollTrigger.create({
                trigger: el,
                onEnter: () => tween.play(),
                onLeave: () => tween.pause(),
                onEnterBack: () => tween.resume(),
                onLeaveBack: () => tween.pause()
            });
        }
    });
}
