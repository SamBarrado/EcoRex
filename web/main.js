// Ecorex — web pública. Sin dependencias.
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Visor de fases ---------- */
  const PHASE_GLOSS = {
    balance: "Balance es la forma estable: la criatura en reposo, serena pero imponente. Es la que encuentras al percibir.",
    exceso: "Exceso es la emoción desbordada. Se consigue fusionando cinco cartas Balance de la misma especie en el Altar de Fusión.",
    eco: "Eco es el punto de ruptura: la emoción llevada a su extremo. Se desbloquea más adelante en el juego.",
  };

  // Frases de lore y datos tal cual están en el juego.
  const SPECIES = [
    {
      slug: "tyrannosaurus-imperator", name: "Rex de Fuego", latin: "Tyrannosaurus imperator", fractae: "Furia", color: "#ee5a2a",
      lore: {
        balance: "Donde pisa el Rex de Fuego, la tierra misma arde de una rabia que nunca se apaga.",
        exceso: "Ya no camina: arrasa. Cada zancada del Rex de Fuego resquebraja el suelo, y las grietas que deja tras de sí siguen ardiendo mucho después de que se ha ido.",
        eco: "En su extremo, el Rex de Fuego ya no contiene su propia rabia: arde desde dentro hasta que su cuerpo, incapaz de sostener tanto fuego, comienza a fracturarse.",
      },
    },
  ];
  const PHASES = ["balance", "exceso", "eco"];
  const PHASE_LABEL = { balance: "Balance", exceso: "Exceso", eco: "Eco" };

  const viewer = document.getElementById("viewer");
  if (viewer) {
    const tabs = [...viewer.querySelectorAll('[role="tab"]')];
    const shots = {
      balance: viewer.querySelector(".shot-balance"),
      exceso: viewer.querySelector(".shot-exceso"),
      eco: viewer.querySelector(".shot-eco"),
    };
    const gloss = viewer.querySelector(".phase-gloss");
    const lore = viewer.querySelector(".phase-lore");
    let current = SPECIES[0];
    let phase = "balance";
    let timer = null;

    const stopAuto = () => { if (timer) { clearInterval(timer); timer = null; } };

    function render() {
      viewer.dataset.phase = phase;
      viewer.dataset.species = current.slug;
      viewer.style.setProperty("--accent", current.color);
      for (const p of PHASES) {
        shots[p].src = `assets/species/${current.slug}/${p}.webp`;
        shots[p].alt = p === phase ? `${current.name}, fase ${PHASE_LABEL[p]}` : "";
      }
      for (const t of tabs) {
        const on = t.dataset.phase === phase;
        t.setAttribute("aria-selected", on);
        t.tabIndex = on ? 0 : -1;
      }
      gloss.textContent = PHASE_GLOSS[phase];
      lore.textContent = `«${current.lore[phase]}»`;
    }

    tabs.forEach((t, i) => {
      t.addEventListener("click", () => { stopAuto(); phase = t.dataset.phase; render(); });
      t.addEventListener("keydown", (e) => {
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const n = tabs[(i + d + tabs.length) % tabs.length];
        stopAuto(); phase = n.dataset.phase; render(); n.focus();
      });
    });

    render();

    // Recorre las fases solo mientras el visor está en pantalla y nadie lo ha tocado.
    if (!reduceMotion && "IntersectionObserver" in window) {
      let userTouched = false;
      viewer.addEventListener("pointerdown", () => { userTouched = true; stopAuto(); }, { once: true });
      new IntersectionObserver(([e]) => {
        if (userTouched) return;
        if (e.isIntersecting && !timer) {
          timer = setInterval(() => { phase = PHASES[(PHASES.indexOf(phase) + 1) % 3]; render(); }, 4200);
        } else if (!e.isIntersecting) stopAuto();
      }, { threshold: 0.5 }).observe(viewer);
    }
  }

  /* ---------- Pasos de «Cómo se juega» ---------- */
  const steps = [...document.querySelectorAll(".step")];
  const stage = document.querySelector(".stage");
  if (steps.length && stage && "IntersectionObserver" in window) {
    const phoneImgs = [...stage.querySelectorAll(".phone img")];
    const emblem = stage.querySelector(".emblem");
    const show = (key) => {
      steps.forEach((s) => s.classList.toggle("is-active", s.dataset.stage === key));
      phoneImgs.forEach((img) => img.classList.toggle("is-on", img.dataset.stage === key));
      const onEmblem = emblem && emblem.dataset.stage === key;
      emblem?.classList.toggle("is-on", !!onEmblem);
      stage.classList.toggle("on-emblem", !!onEmblem);
    };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) show(e.target.dataset.stage);
    }, { rootMargin: "-45% 0px -45% 0px" });
    steps.forEach((s) => io.observe(s));
  }
})();
