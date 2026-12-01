import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, act, cleanup, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { PercibirRitual } from "./PercibirRitual";
import { ApiError, Species } from "../lib/api";
import { NavVisibilityProvider } from "../lib/NavVisibilityContext";
import { NotificationsProvider } from "../lib/NotificationsContext";
import { PlayerProvider } from "../lib/PlayerContext";
import { AchievementsProvider } from "../lib/AchievementsContext";
import Atmosphere from "./Atmosphere";
import { RARITY_GLOW } from "../lib/rarityGlow";
import * as onboardingContext from "../lib/OnboardingContext";

const species: Species[] = [
  {
    id: 1,
    scientific_name: "Testus dinus",
    common_name: "Test Dino",
    fractae_child_name: "Testa",
    fractae_id: 1,
    fractae_slug: "t",
    fractae_color: null,
  },
];

const discoverResult = {
  discoveryId: 1,
  discoveryCode: "ABC123",
  speciesId: 1,
  scientificName: "Testus dinus",
  commonName: "Test Dino",
  phase: "balance",
  rarityTier: { slug: "registrada", name: "Registrada" },
  imageUrl: "/img.png",
  lorePhrase: "A test dino's tale.",
  isNewSlot: true,
  discoveredAt: "2026-01-01",
  xp: { xpGained: 10, totalXp: 100, level: 2, leveledUp: false },
};

// The component only renders the pack/track once its stage has a measured
// size (see the `stageSize.width > 0` gate), and jsdom's layout engine always
// reports zero-sized rects, so every element gets a fixed non-zero rect here.
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    width: 300,
    height: 600,
    top: 0,
    left: 0,
    right: 300,
    bottom: 600,
    x: 0,
    y: 0,
    toJSON() {},
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  cleanup();
});

function renderRitual(props: Partial<React.ComponentProps<typeof PercibirRitual>> = {}) {
  return render(
    <MemoryRouter>
      <NavVisibilityProvider>
        <NotificationsProvider>
          <AchievementsProvider>
            <PercibirRitual species={species} discoverFn={vi.fn()} onUnauthorized={vi.fn()} {...props} />
          </AchievementsProvider>
        </NotificationsProvider>
      </NavVisibilityProvider>
    </MemoryRouter>
  );
}

// Taps closer together than this count as one, so each tap here also moves the clock on.
function tapPack() {
  fireEvent.click(screen.getByTestId("envelope-pack"));
  act(() => {
    vi.advanceTimersByTime(300);
  });
}

function tearOpen() {
  tapPack();
  tapPack();
  tapPack();
}

function litDots() {
  return document.querySelectorAll(".envelope-dot.is-on").length;
}

describe("PercibirRitual", () => {
  it("shows the sealed pack with a tap-to-open hint when idle", () => {
    renderRitual();

    expect(screen.getByTestId("envelope-pack")).toBeInTheDocument();
    expect(screen.getByText(/toca el sobre/i)).toBeInTheDocument();
  });

  it("cracks the pack and asks for another tap after the first one", () => {
    renderRitual();

    tapPack();

    expect(litDots()).toBe(1);
    expect(document.querySelectorAll(".envelope-crack.is-on")).toHaveLength(1);
    expect(screen.getByText("¡Toca otra vez!")).toBeInTheDocument();
  });

  it("does not open or spend anything before the third tap", () => {
    const discoverFn = vi.fn();
    renderRitual({ discoverFn });

    tapPack();
    tapPack();

    expect(litDots()).toBe(2);
    expect(screen.getByText("¡Una más!")).toBeInTheDocument();
    expect(discoverFn).not.toHaveBeenCalled();
  });

  it("calls discoverFn with the phase on the third tap", () => {
    const discoverFn = vi.fn().mockReturnValue(new Promise(() => {}));
    renderRitual({ discoverFn });

    tearOpen();

    expect(discoverFn).toHaveBeenCalledTimes(1);
    expect(discoverFn).toHaveBeenCalledWith({ phase: "balance" }, expect.anything());
    expect(screen.getByText("Percibiendo...")).toBeInTheDocument();
  });

  it("keeps the progress however long the player takes between taps", () => {
    const discoverFn = vi.fn().mockReturnValue(new Promise(() => {}));
    renderRitual({ discoverFn });

    tapPack();
    tapPack();
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    tapPack();

    expect(discoverFn).toHaveBeenCalledTimes(1);
  });

  it("counts taps that come too close together as one", () => {
    renderRitual();
    const pack = screen.getByTestId("envelope-pack");

    fireEvent.click(pack);
    fireEvent.click(pack);
    fireEvent.click(pack);

    expect(litDots()).toBe(1);
  });

  it("does not open a second card if the pack is tapped while opening", () => {
    const discoverFn = vi.fn().mockReturnValue(new Promise(() => {}));
    renderRitual({ discoverFn });

    tearOpen();
    tapPack();

    expect(discoverFn).toHaveBeenCalledTimes(1);
  });

  it("puts the pack away with its own button, clearing the cracks", () => {
    const discoverFn = vi.fn();
    renderRitual({ discoverFn });
    tapPack();
    tapPack();

    fireEvent.click(screen.getByRole("button", { name: "Guardar sobre" }));

    expect(litDots()).toBe(0);
    expect(screen.queryByRole("button", { name: "Guardar sobre" })).not.toBeInTheDocument();
    expect(screen.getByText(/toca el sobre para abrirlo/i)).toBeInTheDocument();
    expect(discoverFn).not.toHaveBeenCalled();
  });

  it("is a real button that tells screen readers how many taps are left", () => {
    renderRitual();
    expect(screen.getByRole("button", { name: "Abrir sobre: toca 3 veces" })).toBeEnabled();

    tapPack();

    expect(screen.getByRole("button", { name: "Abrir sobre: faltan 2 toques" })).toBeInTheDocument();
    tapPack();
    expect(screen.getByRole("button", { name: "Abrir sobre: falta 1 toque" })).toBeInTheDocument();
  });

  it("keeps the pack closed when there is no energy", () => {
    const discoverFn = vi.fn();
    renderRitual({ discoverFn, energyResetAt: Date.now() + 60_000 });

    tearOpen();

    expect(screen.getByTestId("envelope-pack")).toBeDisabled();
    expect(litDots()).toBe(0);
    expect(discoverFn).not.toHaveBeenCalled();
  });

  it("reveals the card once discoverFn resolves and the ritual animation finishes", async () => {
    vi.useFakeTimers();
    const discoverFn = vi.fn().mockResolvedValue(discoverResult);
    renderRitual({ discoverFn });
    tearOpen();

    await act(async () => {
      await vi.runAllTimersAsync();
    });

    expect(screen.getByText("Test Dino")).toBeInTheDocument();
  });

  it.each([
    ["balance", "¡Percibiste una Fractura!"],
    ["eco", "¡Percibiste un Eco!"],
  ])("titles the reveal by what dropped: %s -> %s", async (phase, title) => {
    vi.useFakeTimers();
    const discoverFn = vi.fn().mockResolvedValue({ ...discoverResult, phase });
    renderRitual({ discoverFn });
    tearOpen();

    // The title only lives for a moment after the reveal: step instead of draining every timer.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });

    expect(screen.getByText(title)).toBeInTheDocument();
  });

  it("flashes the living background in the card's rarity colour when it is revealed", async () => {
    vi.useFakeTimers();
    const discoverFn = vi.fn().mockResolvedValue({ ...discoverResult, rarityTier: { slug: "epica", name: "Épica" } });
    render(
      <MemoryRouter>
        <NavVisibilityProvider>
          <NotificationsProvider>
            <PlayerProvider>
              <Atmosphere />
              <PercibirRitual species={species} discoverFn={discoverFn} onUnauthorized={vi.fn()} />
            </PlayerProvider>
          </NotificationsProvider>
        </NavVisibilityProvider>
      </MemoryRouter>
    );
    expect(document.querySelector(".atm-hit")).toBeNull();
    tearOpen();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    const hit = document.querySelector(".atm-hit") as HTMLElement;
    expect(hit).not.toBeNull();
    expect(hit.style.getPropertyValue("--hit")).toBe(RARITY_GLOW.epica);
  });

  it("does not show the XP toast when the discovery grants 0 xp (a duplicate)", async () => {
    vi.useFakeTimers();
    const discoverFn = vi.fn().mockResolvedValue({
      ...discoverResult,
      isNewSlot: false,
      xp: { xpGained: 0, totalXp: 100, level: 2, leveledUp: false },
    });
    renderRitual({ discoverFn });
    tearOpen();

    await act(async () => {
      await vi.runAllTimersAsync();
    });

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows an error overlay with retry when discoverFn rejects", async () => {
    vi.useFakeTimers();
    const discoverFn = vi.fn().mockRejectedValue(new ApiError(500, "boom"));
    renderRitual({ discoverFn });
    tearOpen();

    await act(async () => {
      await vi.runAllTimersAsync();
    });

    expect(screen.getByText("boom")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Reintentar"));
    expect(screen.getByTestId("envelope-pack")).toBeInTheDocument();
  });

  it("resets to the sealed pack when a duplicate is confirmed via swipe-up", async () => {
    vi.useFakeTimers();
    const discoverFn = vi.fn().mockResolvedValue({ ...discoverResult, isNewSlot: false });
    renderRitual({ discoverFn });
    tearOpen();

    await act(async () => {
      await vi.runAllTimersAsync();
    });
    // The reveal mounts CardScene, whose motion loop re-schedules itself every
    // frame forever, so "run all timers" would never end: advance a fixed span
    // instead, long enough for the whole Barrido reveal (~1.7s).
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });

    expect(screen.getByRole("button", { name: "Añadir al EcoDex" })).toBeInTheDocument();

    const cardPerspective = screen.getByTestId("card-perspective");
    fireEvent.pointerDown(cardPerspective, { clientX: 0, clientY: 0, pointerId: 1, pointerType: "touch" });
    fireEvent.pointerMove(cardPerspective, { clientX: 0, clientY: -150, pointerId: 1, pointerType: "touch" });
    fireEvent.pointerUp(cardPerspective, { pointerId: 1, pointerType: "touch" });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    expect(screen.getByTestId("envelope-pack")).toBeInTheDocument();
    expect(litDots()).toBe(0);
  });

  it("defers the level-up screen until the reveal is dismissed via swipe-up (duplicate)", async () => {
    vi.useFakeTimers();
    const discoverFn = vi.fn().mockResolvedValue({
      ...discoverResult,
      isNewSlot: false,
      xp: { xpGained: 10, totalXp: 100, previousLevel: 1, level: 2, leveledUp: true },
    });
    renderRitual({ discoverFn });
    tearOpen();

    await act(async () => {
      await vi.runAllTimersAsync();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });

    // Card is revealed, but the level-up screen must not appear yet — it
    // would otherwise mount on top of the reveal at the same instant.
    expect(screen.getByText("Test Dino")).toBeInTheDocument();
    expect(screen.queryByText(/subiste de nivel/i)).not.toBeInTheDocument();

    const cardPerspective = screen.getByTestId("card-perspective");
    fireEvent.pointerDown(cardPerspective, { clientX: 0, clientY: 0, pointerId: 1, pointerType: "touch" });
    fireEvent.pointerMove(cardPerspective, { clientX: 0, clientY: -150, pointerId: 1, pointerType: "touch" });
    fireEvent.pointerUp(cardPerspective, { pointerId: 1, pointerType: "touch" });

    // onCommitUp fires after CardScene's own fly-away animation timer (360ms).
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    // Swiping up surfaces the level-up screen instead of resetting the pack.
    expect(screen.getByText(/subiste de nivel/i)).toBeInTheDocument();
    expect(screen.queryByTestId("envelope-pack")).not.toBeInTheDocument();

    // Dismissing it is what finally resets to the sealed pack.
    fireEvent.click(screen.getByText(/subiste de nivel/i));

    expect(screen.getByTestId("envelope-pack")).toBeInTheDocument();
    expect(screen.queryByText(/subiste de nivel/i)).not.toBeInTheDocument();
  });

  it("defers the level-up screen until the reveal is dismissed via swipe-up (new species)", async () => {
    vi.useFakeTimers();
    const discoverFn = vi.fn().mockResolvedValue({
      ...discoverResult,
      isNewSlot: true,
      xp: { xpGained: 60, totalXp: 100, previousLevel: 1, level: 2, leveledUp: true },
    });
    renderRitual({ discoverFn });
    tearOpen();

    await act(async () => {
      await vi.runAllTimersAsync();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });

    const cardPerspective = screen.getByTestId("card-perspective");
    fireEvent.pointerDown(cardPerspective, { clientX: 0, clientY: 0, pointerId: 1, pointerType: "touch" });
    fireEvent.pointerMove(cardPerspective, { clientX: 0, clientY: -150, pointerId: 1, pointerType: "touch" });
    fireEvent.pointerUp(cardPerspective, { pointerId: 1, pointerType: "touch" });

    // onCommitUp fires after CardScene's own fly-away animation timer (360ms).
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    // Level-up screen shows; the "new species" toast must not appear yet.
    expect(screen.getByText(/subiste de nivel/i)).toBeInTheDocument();
    expect(screen.queryByText(/nueva especie registrada/i)).not.toBeInTheDocument();

    // Dismissing it is what finally proceeds to the new-species medal.
    fireEvent.click(screen.getByText(/subiste de nivel/i));

    expect(screen.getByRole("dialog", { name: /nueva especie registrada/i })).toBeInTheDocument();
  });

  async function discoverAndSwipeAway(result: unknown) {
    vi.useFakeTimers();
    const check = vi.fn().mockResolvedValue(null);
    vi.spyOn(onboardingContext, "useOnboarding").mockReturnValue({ check, paid: 0 });
    renderRitual({ discoverFn: vi.fn().mockResolvedValue(result) });
    tearOpen();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(check).not.toHaveBeenCalled(); // never on top of the reveal

    const card = screen.getByTestId("card-perspective");
    fireEvent.pointerDown(card, { clientX: 0, clientY: 0, pointerId: 1, pointerType: "touch" });
    fireEvent.pointerMove(card, { clientX: 0, clientY: -150, pointerId: 1, pointerType: "touch" });
    fireEvent.pointerUp(card, { pointerId: 1, pointerType: "touch" });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    return check;
  }

  it("checks Primeros pasos once a repeated card is swiped away", async () => {
    const check = await discoverAndSwipeAway({ ...discoverResult, isNewSlot: false });
    expect(check).toHaveBeenCalledTimes(1);
  });

  it("leaves that check to the EcoDex when the card takes the player there", async () => {
    const check = await discoverAndSwipeAway({ ...discoverResult, isNewSlot: true });
    fireEvent.click(screen.getByRole("dialog", { name: "¡Nueva especie registrada!" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(check).not.toHaveBeenCalled();
  });
});
