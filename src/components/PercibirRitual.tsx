import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CardScene } from "./card/CardScene";
import { PackCracks } from "./PackCracks";
import { XpToast } from "./XpToast";
import { LevelUpScreen } from "./LevelUpScreen";
import { streakRewardNote } from "../lib/streak";
import { ApiError, DiscoverResult, Species } from "../lib/api";
import { useNavVisibility } from "../lib/NavVisibilityContext";
import { useNotifications } from "../lib/NotificationsContext";
import { usePlayer } from "../lib/PlayerContext";
import { useAchievements } from "../lib/AchievementsContext";
import { useOnboarding } from "../lib/OnboardingContext";
import { achievementsFromResult } from "../lib/achievements";
import { formatEnergyCountdown } from "../lib/energy";
import { RARITY_GLOW } from "../lib/rarityGlow";

const PHASE = "balance";
// Opening the pack takes taps anywhere on it, not a gesture: a six-year-old
// couldn't manage the old left-to-right swipe along the seam.
const TAPS_TO_OPEN = 3;
// Taps closer than this count as one, so every crack gets seen.
const MIN_TAP_GAP_MS = 250;
const TAP_SFX_VOLUME = 0.35;
const RITUAL_ANIM_MS = 1800;
const REVEAL_TITLE_VISIBLE_MS = 2000;
const MAX_SOUND_MS = 3000;
const SFX_TEAR = "/sounds/sfx-tear.mp3";
const SFX_WHOOSH = "/sounds/sfx-whoosh.mp3";

// sobre.png is a 1024x1536 pack.
// Sized to match CardScene's fixed 300px design width (see CardScene.tsx
// CARD_NATURAL_WIDTH) so the pack and the revealed card read as the same
// physical object at the same screen size, minus the .page's 1rem side gutters.
const PACK_ASPECT = 1536 / 1024;
const PACK_MAX_WIDTH = 300;
const PACK_SIDE_GUTTER_PX = 32;
const PEEK_SCALE = 1.55;
const PEEK_TRANSLATE_RATIO = 0.05;

function vibrate(pattern: number | number[]) {
  // Vibration API has no support in iOS Safari (native or installed PWA) —
  // this is a no-op there by design, only Android/Chrome will feel it.
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(pattern);
  }
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function speciesSoundUrl(scientificName: string) {
  const slug = scientificName.toLowerCase().replace(/\s+/g, "-");
  return `/sounds/${slug}.mp3`;
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function safePlay(audio: HTMLAudioElement) {
  try {
    return audio.play() ?? Promise.resolve();
  } catch {
    return Promise.resolve();
  }
}

function playOnce(url: string, volume = 1) {
  const audio = new Audio(url);
  audio.volume = volume;
  safePlay(audio).catch(() => {});
}

type RitualPhase = "sealed" | "opening" | "revealed";

export interface PercibirRitualProps {
  species: Species[];
  discoverFn: (body: { phase: string }, signal?: AbortSignal) => Promise<DiscoverResult>;
  onUnauthorized: () => void;
  /** When set, energy is depleted (0 remaining) and the pack can't be opened until this timestamp. */
  energyResetAt?: number | null;
}

export function PercibirRitual({ species, discoverFn, onUnauthorized, energyResetAt }: PercibirRitualProps) {
  const energyDepleted = energyResetAt != null;
  const navigate = useNavigate();
  const { hideNav, showNav, pulseTab } = useNavVisibility();
  const { refetch: refetchNotifications } = useNotifications();
  const { refresh: refreshPlayer, pulse: pulseAtmosphere } = usePlayer();
  const { announce } = useAchievements();
  const { check: checkOnboarding } = useOnboarding();
  const [showRevealTitle, setShowRevealTitle] = useState(false);
  const [phase, setPhase] = useState<RitualPhase>("sealed");
  const [taps, setTaps] = useState(0);
  const peeking = taps > 0;
  const [result, setResult] = useState<
    (DiscoverResult & { fractaeChildName?: string; fractaeIconUrl?: string }) | null
  >(null);
  const [showXpToast, setShowXpToast] = useState(false);
  const [levelUpInfo, setLevelUpInfo] = useState<{ previousLevel: number; level: number; energyGained: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });

  // Mirrors `taps` so that two events in the same frame can't both count.
  const tapsRef = useRef(0);
  const lastTapAtRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const speciesAudioRef = useRef<HTMLAudioElement | null>(null);
  const soundTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Full-bleed immersive screen: prevent iOS Safari's rubber-band scroll
    // (and the dynamic toolbar exposing extra layout viewport) from making
    // the fixed pack overlay feel scrollable.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      showNav();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase !== "revealed") return;
    setShowRevealTitle(true);
    const timeout = setTimeout(() => setShowRevealTitle(false), REVEAL_TITLE_VISIBLE_MS);
    return () => clearTimeout(timeout);
  }, [phase]);

  useLayoutEffect(() => {
    function measure() {
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setStageSize({ width: rect.width, height: rect.height });
    }
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("orientationchange", measure);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("orientationchange", measure);
    };
  }, []);

  const packWidth = Math.min(PACK_MAX_WIDTH, stageSize.width - PACK_SIDE_GUTTER_PX);
  const packHeight = packWidth * PACK_ASPECT;
  const packTop = (stageSize.height - packHeight) / 2;
  const peekTranslate = stageSize.height * PEEK_TRANSLATE_RATIO;

  function stopSpeciesSound() {
    if (soundTimeoutRef.current !== null) {
      clearTimeout(soundTimeoutRef.current);
      soundTimeoutRef.current = null;
    }
    if (speciesAudioRef.current) {
      speciesAudioRef.current.pause();
      speciesAudioRef.current.currentTime = 0;
      speciesAudioRef.current = null;
    }
  }

  function updateTaps(next: number) {
    tapsRef.current = next;
    setTaps(next);
  }

  function commitOpen() {
    setError(null);
    setPhase("opening");
    playOnce(SFX_TEAR);
    playOnce(SFX_WHOOSH);

    const controller = new AbortController();
    abortRef.current = controller;

    Promise.all([discoverFn({ phase: PHASE }, controller.signal), delay(RITUAL_ANIM_MS)])
      .then(([data]) => {
        const matchedSpecies = species.find((s) => s.id === data.speciesId);
        setResult({
          ...data,
          fractaeChildName: matchedSpecies?.fractae_child_name,
          fractaeIconUrl: matchedSpecies ? `/icons/fractae/${matchedSpecies.fractae_slug}.png` : undefined,
        });
        setPhase("revealed");
        setShowXpToast(true);
        refetchNotifications();
        // Level/XP/energy changed: re-sync the shared snapshot (level ring,
        // living background) and flash the background in the card's rarity colour.
        refreshPlayer();
        pulseAtmosphere(RARITY_GLOW[data.rarityTier.slug]);
        // Level-up is deliberately NOT shown here: it would mount on top of
        // the card reveal the instant it appears, competing for attention.
        // It's deferred until the user finishes with the reveal (swipe up,
        // see handleCommitUp) so the two never show at once.
        const audio = new Audio(speciesSoundUrl(data.scientificName));
        speciesAudioRef.current = audio;
        safePlay(audio).catch(() => {});
        soundTimeoutRef.current = setTimeout(stopSpeciesSound, MAX_SOUND_MS);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setPhase("sealed");
        updateTaps(0);
        showNav();
        if (err instanceof ApiError && err.status === 401) {
          onUnauthorized();
          return;
        }
        setError(
          err instanceof ApiError
            ? err.message
            : "No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo."
        );
      });
  }

  function handleTapPack() {
    if (phase !== "sealed" || !species.length || energyDepleted || tapsRef.current >= TAPS_TO_OPEN) return;
    const now = Date.now();
    if (tapsRef.current > 0 && now - lastTapAtRef.current < MIN_TAP_GAP_MS) return;
    lastTapAtRef.current = now;

    const next = tapsRef.current + 1;
    updateTaps(next);
    if (next === 1) hideNav();
    if (next < TAPS_TO_OPEN) {
      vibrate(25);
      playOnce(SFX_TEAR, TAP_SFX_VOLUME);
      return;
    }
    // Nothing is spent until this last tap.
    vibrate([20, 30, 40]);
    commitOpen();
  }

  function handlePutAway() {
    vibrate(10);
    updateTaps(0);
    showNav();
  }

  function handleReset() {
    stopSpeciesSound();
    setResult(null);
    setShowXpToast(false);
    setLevelUpInfo(null);
    setError(null);
    setPhase("sealed");
    updateTaps(0);
    showNav();
  }

  function proceedAfterCommit() {
    if (!result) return;
    const current = result;
    const finish = () => {
      if (current.isNewSlot) {
        navigate("/coleccion", {
          state: { justUnlockedKey: `${current.speciesId}_${current.phase}` },
        });
      } else {
        pulseTab("/coleccion");
        handleReset();
        // The card may have completed the last of the first steps. (Going to the
        // EcoDex above, that screen asks once the new card has been seen.)
        void checkOnboarding();
      }
    };
    // Achievements (medals for a new species / Eco / completed species, banners
    // for missions, bonus and streak) show over the screen. With a medal we move
    // on once it is dismissed; with only banners we move on straight away.
    const achievements = achievementsFromResult(current);
    const pending = announce(achievements);
    if (achievements.some((a) => a.kind === "medal")) {
      pending.then(finish);
    } else {
      finish();
    }
  }

  function handleCommitUp() {
    if (!result) return;
    // First swipe-up: if this discovery leveled the player up, show that
    // now instead of proceeding — never at the same time as the reveal.
    // Dismissing the level-up screen (below) runs the deferred proceed step.
    if (result.xp.leveledUp && !levelUpInfo) {
      setLevelUpInfo({
        previousLevel: result.xp.previousLevel,
        level: result.xp.level,
        energyGained: result.energyGained?.levelUp ?? 0,
      });
      return;
    }
    proceedAfterCommit();
  }

  function handleRetry() {
    setError(null);
    setPhase("sealed");
    updateTaps(0);
  }

  const tapsLeft = TAPS_TO_OPEN - taps;
  const packLabel =
    taps === 0
      ? `Abrir sobre: toca ${TAPS_TO_OPEN} veces`
      : phase === "opening"
        ? "Abriendo el sobre"
        : `Abrir sobre: ${tapsLeft === 1 ? "falta 1 toque" : `faltan ${tapsLeft} toques`}`;
  const hint = !species.length
    ? "Cargando..."
    : energyDepleted && phase !== "opening"
      ? `Sin energía · +1 en ${formatEnergyCountdown(energyResetAt!)}`
      : taps === 0
        ? "Toca el sobre para abrirlo"
        : phase === "opening"
          ? "Percibiendo..."
          : tapsLeft === 1
            ? "¡Una más!"
            : "¡Toca otra vez!";
  // Alternating class names restart the shake on every tap.
  const packState = phase === "opening" ? " is-opening" : taps > 0 ? ` is-hit-${taps}` : "";

  return (
    <div className="percibir-ritual">
      {showXpToast && result && result.xp.xpGained > 0 && (
        <XpToast xpGained={result.xp.xpGained} note={streakRewardNote(result)} onDone={() => setShowXpToast(false)} />
      )}
      {levelUpInfo && (
        <LevelUpScreen
          previousLevel={levelUpInfo.previousLevel}
          level={levelUpInfo.level}
          energyGained={levelUpInfo.energyGained}
          onClose={() => {
            setLevelUpInfo(null);
            proceedAfterCommit();
          }}
        />
      )}
      {error && (
        <div className="percibir-overlay">
          <p className="error">{error}</p>
          <button onClick={handleRetry}>Reintentar</button>
        </div>
      )}

      {!error && phase === "revealed" && result && (
        <div className="percibir-overlay">
          {showRevealTitle && <strong className="reveal-title-fade">
              {result?.phase === "eco" ? "¡Percibiste un Eco!" : "¡Percibiste una Fractura!"}
            </strong>}
          <CardScene
            imageUrl={result.imageUrl}
            commonName={result.commonName}
            scientificName={result.scientificName}
            rarityTier={result.rarityTier}
            fractaeChildName={result.fractaeChildName}
            fractaeIconUrl={result.fractaeIconUrl}
            lorePhrase={result.lorePhrase ?? undefined}
            glowColor={RARITY_GLOW[result.rarityTier.slug] ?? RARITY_GLOW.registrada}
            phase={result.phase}
            allowSpin={false}
            onCommitUp={handleCommitUp}
          />
        </div>
      )}

      {!error && phase !== "revealed" && (
        <div className="envelope-stage" ref={stageRef}>
          {stageSize.width > 0 && (
            <>
              <button
                type="button"
                className="envelope-pack"
                data-testid="envelope-pack"
                aria-label={packLabel}
                disabled={!species.length || energyDepleted}
                onClick={handleTapPack}
                style={{
                  width: packWidth,
                  height: packHeight,
                  top: packTop,
                  marginLeft: -packWidth / 2,
                  transform: peeking
                    ? `translateY(${peekTranslate}px) scale(${PEEK_SCALE})`
                    : "translateY(0) scale(1)",
                }}
              >
                <span className={`envelope-pack-body${packState}`}>
                  <img src="/cards/sobre.webp" alt="" className="envelope-pack-img" draggable={false} />
                  <PackCracks taps={taps} />
                </span>
              </button>

              <p className="envelope-hint envelope-hint-top" aria-live="polite">
                {hint}
              </p>

              {peeking && phase === "sealed" && (
                <div className="envelope-footer">
                  <div className="envelope-dots" aria-hidden="true">
                    {Array.from({ length: TAPS_TO_OPEN }, (_, i) => (
                      <span key={i} className={`envelope-dot${i < taps ? " is-on" : ""}`} />
                    ))}
                  </div>
                  <button type="button" className="btn-secondary envelope-put-away" onClick={handlePutAway}>
                    Guardar sobre
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
