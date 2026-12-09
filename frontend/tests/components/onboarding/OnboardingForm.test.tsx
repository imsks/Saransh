import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@jest/globals";

import { submitOnboarding } from "@/app/onboarding/actions";
import OnboardingForm from "@/components/onboarding/OnboardingForm";
import { POPULAR_STATES } from "@/constants/onboarding";
import { track } from "@/lib/analytics";
import { reloadTo } from "@/lib/navigation";
import type { OnboardingField } from "@/lib/server-api";

const mockUpdate = jest.fn();
let mockStatus: "authenticated" | "loading" | "unauthenticated" = "authenticated";

jest.mock("next-auth/react", () => ({
  signIn: jest.fn(),
  useSession: () => ({ update: mockUpdate, status: mockStatus }),
}));
jest.mock("@/app/onboarding/actions", () => ({ submitOnboarding: jest.fn() }));
jest.mock("@/lib/analytics", () => ({ track: jest.fn() }));
jest.mock("@/lib/navigation", () => ({ reloadTo: jest.fn() }));

const mockedSubmit = submitOnboarding as jest.MockedFunction<typeof submitOnboarding>;
const ALL: OnboardingField[] = ["name", "state", "topics"];
const ONBOARDED = { user: { id: "google-1", onboarded: true } };

function fillName(value = "Priya Sharma") {
  fireEvent.change(screen.getByLabelText(/Name/), { target: { value } });
}

afterEach(() => {
  cleanup();
  jest.clearAllMocks();
  mockStatus = "authenticated";
});

describe("OnboardingForm", () => {
  it("asks every missing question, with popular states first", () => {
    render(<OnboardingForm missingFields={ALL} />);

    expect(screen.getByLabelText(/Name/)).toHaveProperty("value", "");
    expect(screen.getByRole("radiogroup", { name: "State" })).toBeTruthy();
    expect(screen.getByLabelText("Civic")).toBeTruthy();
    expect(screen.getAllByRole("radio").slice(0, 8).map((radio) => radio.getAttribute("value"))).toEqual(
      POPULAR_STATES,
    );
  });

  it("filters states by search", () => {
    render(<OnboardingForm missingFields={ALL} />);

    expect(screen.getAllByRole("radio").every((radio) => !radio.matches(":checked"))).toBe(true);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Kera" } });

    expect(screen.getByRole("radio", { name: "Kerala" })).toBeTruthy();
    expect(screen.queryByRole("radio", { name: "Bihar" })).toBeNull();
  });

  it("asks a Rajniti User only for Saransh topics and submits only those", async () => {
    mockedSubmit.mockResolvedValueOnce({});
    mockUpdate.mockResolvedValueOnce(ONBOARDED);
    render(<OnboardingForm missingFields={["topics"]} />);

    expect(screen.queryByLabelText(/Name/)).toBeNull();
    expect(screen.queryByRole("radiogroup", { name: "State" })).toBeNull();
    fireEvent.click(screen.getByLabelText("Civic"));
    fireEvent.click(screen.getByRole("button", { name: "Read today's edition" }));

    await waitFor(() => expect(reloadTo).toHaveBeenCalledWith("/read"));
    expect(mockedSubmit).toHaveBeenCalledWith({ topics: ["civic"] });
  });

  it("requires a name when it is missing", () => {
    render(<OnboardingForm missingFields={ALL} />);
    const form = document.querySelector("form");

    expect(form).not.toBeNull();
    if (form) fireEvent.submit(form);

    expect(screen.getByRole("alert").textContent).toBe("Name is required.");
    expect(mockedSubmit).not.toHaveBeenCalled();
  });

  it("requires a state before saving", () => {
    render(<OnboardingForm missingFields={ALL} />);
    fillName();
    const form = document.querySelector("form");

    expect(form).not.toBeNull();
    if (form) fireEvent.submit(form);

    expect(screen.getByRole("alert").textContent).toBe("State is required.");
    expect(mockedSubmit).not.toHaveBeenCalled();
  });

  it("blocks selection of a fourth topic", () => {
    render(<OnboardingForm missingFields={ALL} />);

    fireEvent.click(screen.getByLabelText("Civic"));
    fireEvent.click(screen.getByLabelText("Politics"));
    fireEvent.click(screen.getByLabelText("Education"));
    fireEvent.click(screen.getByLabelText("Crime"));

    expect(screen.getByRole("alert").textContent).toBe("Choose up to 3 topics.");
    expect(screen.getByLabelText("Crime")).toHaveProperty("checked", false);
  });

  it("submits preferences, records privacy-safe completion properties, refreshes and opens stories", async () => {
    mockedSubmit.mockResolvedValueOnce({});
    mockUpdate.mockResolvedValueOnce(ONBOARDED);
    render(<OnboardingForm missingFields={ALL} />);

    fillName();
    fireEvent.click(screen.getByRole("radio", { name: "Bihar" }));
    fireEvent.click(screen.getByLabelText("Civic"));
    fireEvent.click(screen.getByLabelText("Education"));
    fireEvent.click(screen.getByRole("button", { name: "Read today's edition" }));

    await waitFor(() => expect(reloadTo).toHaveBeenCalledWith("/read"));
    expect(mockedSubmit).toHaveBeenCalledWith({
      name: "Priya Sharma",
      state: "Bihar",
      topics: ["civic", "education"],
    });
    expect(track).toHaveBeenCalledWith("onboarding_completed", {
      name_asked: true,
      state_asked: true,
      topic_count: 2,
    });
    expect(mockUpdate).toHaveBeenCalledWith({});
  });

  it("keeps answers available when the API rejects the save", async () => {
    mockedSubmit.mockResolvedValueOnce({ error: "state is required" });
    render(<OnboardingForm missingFields={ALL} />);
    fillName();
    fireEvent.click(screen.getByRole("radio", { name: "Bihar" }));
    fireEvent.click(screen.getByLabelText("Politics"));
    fireEvent.click(screen.getByRole("button", { name: "Read today's edition" }));

    expect((await screen.findByRole("alert")).textContent).toBe("state is required");
    expect(screen.getByLabelText(/Name/)).toHaveProperty("value", "Priya Sharma");
    expect(screen.getByRole("radio", { name: "Bihar" })).toHaveProperty("checked", true);
    expect(screen.getByLabelText("Politics")).toHaveProperty("checked", true);
    expect(reloadTo).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
  });

  it("shows a retryable error and clears saving when the save rejects", async () => {
    mockedSubmit.mockRejectedValueOnce(new Error("network unavailable"));
    render(<OnboardingForm missingFields={ALL} />);
    fillName();
    fireEvent.click(screen.getByRole("radio", { name: "Bihar" }));

    fireEvent.click(screen.getByRole("button", { name: "Read today's edition" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Something went wrong. Please try again.",
    );
    expect(screen.getByRole("button", { name: "Read today's edition" })).toHaveProperty(
      "disabled",
      false,
    );
    expect(screen.getByLabelText(/Name/)).toHaveProperty("value", "Priya Sharma");
  });

  it("shows the loading state while saving and ignores a second tap", async () => {
    let finish: (value: { error?: string }) => void = () => {};
    mockedSubmit.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    mockUpdate.mockResolvedValueOnce(ONBOARDED);
    render(<OnboardingForm missingFields={["topics"]} />);
    const submit = screen.getByRole("button", { name: "Read today's edition" });

    fireEvent.click(submit);
    await waitFor(() => expect(submit.getAttribute("aria-busy")).toBe("true"));
    fireEvent.click(submit);
    expect(mockedSubmit).toHaveBeenCalledTimes(1);

    finish({});
    await waitFor(() => expect(reloadTo).toHaveBeenCalledWith("/read"));
  });

  it("uses the red action button for Read today's edition", () => {
    render(<OnboardingForm missingFields={["topics"]} />);

    expect(screen.getByRole("button", { name: "Read today's edition" }).className).toContain("hover:bg-red");
  });

  it("keeps chips the same weight when selected and presses them to 0.96", () => {
    render(<OnboardingForm missingFields={["topics"]} />);
    const chip = screen.getByLabelText("Civic").closest("label")!;

    expect(chip.className).toContain("font-medium");
    expect(chip.className).toContain("text-[14px]");
    expect(chip.className).not.toMatch(/has-\[:checked\]:font-/);
    expect(chip.className).toContain("motion-safe:active:scale-[0.96]");
  });

  it("waits for an authenticated session before allowing submission", async () => {
    mockStatus = "loading";
    mockedSubmit.mockResolvedValueOnce({});
    mockUpdate.mockResolvedValueOnce(ONBOARDED);
    const { rerender } = render(<OnboardingForm missingFields={["topics"]} />);
    const submit = screen.getByRole("button", { name: "Read today's edition" });

    expect(submit).toHaveProperty("disabled", true);
    expect(mockedSubmit).not.toHaveBeenCalled();

    mockStatus = "authenticated";
    rerender(<OnboardingForm missingFields={["topics"]} />);
    expect(submit).toHaveProperty("disabled", false);
    fireEvent.click(submit);

    await waitFor(() => expect(reloadTo).toHaveBeenCalledWith("/read"));
    expect(mockUpdate).toHaveBeenCalledWith({});
  });

  it("shows the coming-soon topics as labels that can't be clicked or submitted", () => {
    render(<OnboardingForm missingFields={["topics"]} />);
    const soon = screen.getByRole("list", { name: "Coming soon" });
    const pills = Array.from(soon.querySelectorAll("li"));

    expect(pills.map((pill) => pill.textContent)).toEqual(["EntertainmentSoon", "SportsSoon"]);
    expect(soon.querySelector("input, button, a")).toBeNull();
    expect(screen.queryByLabelText(/Entertainment/)).toBeNull();
    expect(pills[0].className).toContain("cursor-not-allowed");
  });

  it("opens /read with a full page load once the refreshed session is onboarded", async () => {
    mockedSubmit.mockResolvedValueOnce({});
    mockUpdate.mockResolvedValueOnce(ONBOARDED);
    render(<OnboardingForm missingFields={["topics"]} />);

    fireEvent.click(screen.getByRole("button", { name: "Read today's edition" }));

    await waitFor(() => expect(reloadTo).toHaveBeenCalledWith("/read"));
    expect(screen.getByRole("button", { name: "Read today's edition" }).getAttribute("aria-busy")).toBe(
      "true",
    );
  });

  it("stays put when the refreshed session still is not onboarded, and retries only the refresh", async () => {
    mockedSubmit.mockResolvedValueOnce({});
    mockUpdate.mockResolvedValueOnce({ user: { id: "google-1", onboarded: false } });
    render(<OnboardingForm missingFields={["topics"]} />);
    const submit = screen.getByRole("button", { name: "Read today's edition" });

    fireEvent.click(submit);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Your edition was saved, but your session could not be refreshed. Please try again.",
    );
    expect(reloadTo).not.toHaveBeenCalled();
    expect(submit.getAttribute("aria-busy")).toBe("false");

    mockUpdate.mockResolvedValueOnce(ONBOARDED);
    fireEvent.click(submit);

    await waitFor(() => expect(reloadTo).toHaveBeenCalledWith("/read"));
    expect(mockedSubmit).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledTimes(1);
  });

  it("only refreshes the session and opens /read when nothing is left to ask", async () => {
    mockUpdate.mockResolvedValueOnce(ONBOARDED);
    render(<OnboardingForm missingFields={[]} />);

    expect(screen.queryByRole("group")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Read today's edition" }));

    await waitFor(() => expect(reloadTo).toHaveBeenCalledWith("/read"));
    expect(mockedSubmit).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
    expect(mockUpdate).toHaveBeenCalledWith({});
  });

  it("offers Sign in again, not a dead button, when the browser session is gone", () => {
    mockStatus = "unauthenticated";
    render(<OnboardingForm missingFields={ALL} />);

    expect(screen.getByRole("alert").textContent).toBe("Please sign in again.");
    expect(screen.queryByRole("button", { name: "Read today's edition" })).toBeNull();
    expect(screen.getByRole("button", { name: "Sign in again" })).toHaveProperty("disabled", false);

    fillName();
    fireEvent.submit(document.querySelector("form")!);

    expect(screen.getByRole("alert").textContent).toBe("Please sign in again.");
    expect(mockedSubmit).not.toHaveBeenCalled();
  });

  it("says when no state matches the search", () => {
    render(<OnboardingForm missingFields={ALL} />);

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: " Atlantis " } });

    expect(screen.queryAllByRole("radio")).toHaveLength(0);
    expect(screen.getByRole("status").textContent).toBe("No state matches \u201cAtlantis\u201d.");
  });

  it("picks the only matching state on Enter and never submits from the search", () => {
    render(<OnboardingForm missingFields={ALL} />);
    const search = screen.getByRole("searchbox");

    fireEvent.change(search, { target: { value: "Pradesh" } });
    expect(fireEvent.keyDown(search, { key: "Enter" })).toBe(false);
    expect(screen.getAllByRole("radio").some((radio) => radio.matches(":checked"))).toBe(false);

    fireEvent.change(search, { target: { value: "kera" } });
    fireEvent.keyDown(search, { key: "a" });
    fireEvent.keyDown(search, { key: "Enter" });

    expect(screen.getByRole("radio", { name: "Kerala" })).toHaveProperty("checked", true);
    expect(search).toHaveProperty("value", "");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(mockedSubmit).not.toHaveBeenCalled();
  });
});
