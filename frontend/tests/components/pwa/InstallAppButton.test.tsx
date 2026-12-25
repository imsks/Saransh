import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@jest/globals";

import InstallAppButton from "@/components/pwa/InstallAppButton";
import PwaSetup from "@/components/pwa/PwaSetup";
import HeroSection from "@/components/marketing/HeroSection";
import GuestDeck from "@/components/stories/GuestDeck";
import { readerEndCard } from "@/components/stories/ReaderEndCards";
import { track } from "@/lib/analytics";
import type { BeforeInstallPromptEvent } from "@/lib/pwa";

jest.mock("next-auth/react", () => ({ signIn: jest.fn() }));
jest.mock("@/lib/analytics", () => ({ track: jest.fn() }));

function holdOffer() {
  const event = new Event("beforeinstallprompt") as BeforeInstallPromptEvent;
  Object.assign(event, {
    prompt: jest.fn(() => Promise.resolve()),
    userChoice: Promise.resolve({ outcome: "accepted" }),
  });
  window.__saranshInstall = event;
  return event;
}

afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
  jest.clearAllMocks();
  delete window.__saranshInstall;
});

const install = () => screen.queryByRole("button", { name: "Install the app" });

describe("InstallAppButton", () => {
  it("renders nothing where the app cannot be installed", () => {
    const { container } = render(<InstallAppButton location="hero" />);
    expect(container.innerHTML).toBe("");
  });

  it("asks the browser to install, counts the click and then steps aside", async () => {
    const event = holdOffer();
    render(<InstallAppButton location="day_done" />);

    await act(async () => {
      fireEvent.click(install()!);
    });

    expect(track).toHaveBeenCalledWith("install_clicked", { location: "day_done" });
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(install()).toBeNull();
  });

  it("tells iPhone readers how to add Saransh to the Home Screen", () => {
    jest.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)");
    render(<InstallAppButton location="hero" />);

    expect(screen.getByText("Get the app: tap Share, then Add to Home Screen.")).toBeTruthy();
    expect(install()).toBeNull();
  });
});

describe("where the install is offered", () => {
  it("is on the landing page's Start reading card", () => {
    holdOffer();
    render(<HeroSection />);
    expect(install()).toBeTruthy();
  });

  it("is on the end card once a reader has read every story today", () => {
    holdOffer();
    render(
      readerEndCard(
        { status: "day_done", edition: 4, position: 11, editionSize: 10, readToday: 50, opensAt: null, stories: [] },
        () => undefined,
      ),
    );
    expect(screen.getByRole("heading", { name: "That's all for today" })).toBeTruthy();
    expect(install()).toBeTruthy();
  });

  it("is on the Guest's end card", () => {
    holdOffer();
    window.matchMedia = ((query: string) => ({ matches: query.includes("reduce") })) as typeof window.matchMedia;
    render(<GuestDeck stories={[]} shownCount={6} />);
    expect(screen.getByText("You've read today's 6 free stories.")).toBeTruthy();
    expect(install()).toBeTruthy();
    delete (window as Partial<Window>).matchMedia;
  });

  it("is not on an end card that is only a pause", () => {
    holdOffer();
    render(
      readerEndCard(
        { status: "caught_up", edition: 1, position: 3, editionSize: 15, readToday: 2, opensAt: null, stories: [] },
        () => undefined,
      ),
    );
    expect(install()).toBeNull();
  });
});

describe("PwaSetup", () => {
  it("counts an install however it was started, until unmounted", () => {
    const { unmount } = render(<PwaSetup />);
    window.dispatchEvent(new Event("appinstalled"));
    expect(track).toHaveBeenCalledWith("app_installed");

    unmount();
    window.dispatchEvent(new Event("appinstalled"));
    expect(track).toHaveBeenCalledTimes(1);
  });
});
