import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup, act } from "@testing-library/react";
import App, { router } from "./App";

describe("App scroll position", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // The window is the scroll container and survives route changes: leaving Inicio
  // scrolled down to the Fusion card opened the altar with its top cut off.
  it("opens a new screen at the top, not where the previous one was scrolled", async () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);
    render(<App />);
    await act(() => router.navigate("/inicio"));
    scrollTo.mockClear();

    await act(() => router.navigate("/fusion"));

    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });
});
