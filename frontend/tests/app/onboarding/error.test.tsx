import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@jest/globals";

import OnboardingError from "@/app/onboarding/error";

const mockRefresh = jest.fn();

jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));
jest.mock("@/components/layout", () => ({
  PageShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

afterEach(() => {
  cleanup();
  jest.clearAllMocks();
});

describe("OnboardingError", () => {
  it("explains the failure and reloads the setup on Try again", () => {
    const reset = jest.fn();
    render(<OnboardingError reset={reset} />);

    expect(screen.getByRole("alert").textContent).toContain("Couldn't load your setup");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
