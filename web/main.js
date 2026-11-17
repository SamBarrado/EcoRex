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
    {
      slug: "triceratops-umbra", name: "Tricera de las Lágrimas", latin: "Triceratops umbra", fractae: "Tristeza", color: "#4aa3ff",
      lore: {
        balance: "Cada lágrima que cae de su gorguera es un recuerdo que el mundo se niega a soltar.",
        exceso: "La gorguera de la Tricera de las Lágrimas ya no gotea: llora sin pausa, un duelo que se derrama sobre cada paso que da.",
        eco: "En su extremo, la Tricera de las Lágrimas se hunde en un duelo tan profundo que ya no puede sostenerse a sí misma: cede su forma entera a su propio dolor.",
      },
    },
    {
      slug: "ceratosaurus-pavonius", name: "Colmillo del Abismo", latin: "Ceratosaurus pavonius", fractae: "Miedo", color: "#9a5fd6",
      lore: {
        balance: "En las grietas más oscuras del Mundo Primario, donde ni la luz llega, el Colmillo del Abismo acecha: la encarnación viva del miedo que paraliza, del terror que hiela la sangre antes de que las fauces cierren.",
        exceso: "El Colmillo del Abismo ya no espera en las sombras: caza el terror mismo, y cada presa que toca queda paralizada mucho antes de que sus fauces lleguen.",
        eco: "En su extremo, el Colmillo del Abismo es devorado por su propio pánico hasta la disolución total: el instante final antes de desaparecer, cediendo ante el vacío que él mismo encarna.",
      },
    },
    {
      slug: "telmatosaurus-mirus", name: "Destello del Pantano", latin: "Telmatosaurus mirus", fractae: "Sorpresa", color: "#f39a2e",
      lore: {
        balance: "Nadie ve venir al Destello del Pantano; solo el reflejo dorado en el agua delata que el asombro ya está sobre ti.",
        exceso: "El brillo del Destello del Pantano se vuelve tan intenso que ilumina la ciénaga entera, un segundo de asombro puro antes de que todo vuelva a la oscuridad.",
        eco: "En su extremo, el Destello del Pantano queda atrapado en su propio asombro: congelado a mitad de un movimiento que nunca llegará a completarse.",
      },
    },
    {
      slug: "euoplocephalus-nauseabundus", name: "Coraza Pútrida", latin: "Euoplocephalus nauseabundus", fractae: "Asco", color: "#a7c43a",
      lore: {
        balance: "Donde el Asco se encarnó, ni la piedra escapa a la corrupción: el Euoplocephalus nauseabundus purifica por descomposición, convirtiendo la fortaleza en fastidio.",
        exceso: "La Coraza Pútrida ya no se limita a corromper lo que toca: su propio caparazón se pudre a la vista, y aun así avanza, indiferente a su propia ruina.",
        eco: "En su extremo, la Coraza Pútrida es corroída por su propio rechazo: se descompone en tiempo real, consumida por aquello que ella misma repudia.",
      },
    },
    {
      slug: "huayangosaurus-inquisitus", name: "Hustor de Umbra", latin: "Huayangosaurus inquisitus", fractae: "Curiosidad", color: "#b779e6",
      lore: {
        balance: "En los confines del olvido, donde la verdad aguarda sin ser nombrada, el Hustor camina—sus cristales lila cantan preguntas que las piedras nunca responderán.",
        exceso: "Los cristales del Hustor de Umbra brillan con una intensidad casi dolorosa, cada pregunta sin respuesta alimentando un hambre de saber que ya no puede saciar.",
        eco: "En su extremo, el Hustor de Umbra es disuelto por su propia obsesión de comprender: fragmentado en incontables piezas que siguen buscando respuestas por separado.",
      },
    },
  ];
  const PHASES = ["balance", "exceso", "eco"];
  const PHASE_LABEL = { balance: "Balance", exceso: "Exceso", eco: "Eco" };

  const viewer = document.getElementById("viewer");
  if (viewer) {
    const list = viewer.querySelector(".species");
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
      for (const b of list.querySelectorAll("button")) b.setAttribute("aria-pressed", b.dataset.slug === current.slug);
    }

    for (const s of SPECIES) {
      const li = document.createElement("li");
      li.innerHTML = `<button type="button" data-slug="${s.slug}" aria-pressed="false" style="--sp:${s.color}">
        <img src="assets/species/${s.slug}/balance.webp" alt="" width="1536" height="1024" loading="lazy">
        <span><span class="nm">${s.name}</span><span class="fr">${s.latin}<br>Fractae ${s.fractae}</span></span></button>`;
      li.firstElementChild.addEventListener("click", () => { stopAuto(); current = s; phase = "balance"; render(); });
      list.append(li);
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
