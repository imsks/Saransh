import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "@jest/globals";
import { signIn, signOut, useSession } from "next-auth/react";

import AccountButton from "@/components/auth/AccountButton";
import SignInButton from "@/components/auth/SignInButton";
import AuthProvider from "@/components/providers/AuthProvider";
import { forgetUser, identify, track } from "@/lib/analytics";

jest.mock("next-auth/react", () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
  signIn: jest.fn(),
  signOut: jest.fn(),
  useSession: jest.fn(),
}));
jest.mock("@/lib/analytics", () => ({ track: jest.fn(), forgetUser: jest.fn(), identify: jest.fn() }));

const mockedSession = useSession as jest.MockedFunction<typeof useSession>;

afterEach(() => {
  cleanup();
  jest.clearAllMocks();
});

describe("SignInButton", () => {
  it("records where the click came from, then starts Google sign-in", () => {
    render(<SignInButton location="hero" className="btn" />);

    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));

    expect(track).toHaveBeenCalledWith("sign_in_clicked", { location: "hero" });
    expect(signIn).toHaveBeenCalledWith("google", { callbackUrl: "/read" });
  });

  it("shows the loading state until the redirect and ignores a second tap", () => {
    render(<SignInButton location="hero" className="btn" />);
    const button = screen.getByRole("button", { name: "Continue with Google" });

    fireEvent.click(button);
    fireEvent.click(button);

    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.querySelector("[data-spinner]")).not.toBeNull();
    expect(signIn).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledTimes(1);
  });
});

describe("SignInButton coming back from Google", () => {
  const tap = () => {
    const button = screen.getByRole("button", { name: "Continue with Google" });
    fireEvent.click(button);
    return button;
  };

  it("shows the label again when the page is restored from the back/forward cache", () => {
    render(<SignInButton location="guest_end" className="btn" />);
    const button = tap();
    expect(button.getAttribute("aria-busy")).toBe("true");

    act(() => {
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    });

    expect(button.getAttribute("aria-busy")).toBe("false");
    expect(button.querySelector("[data-spinner]")).toBeNull();
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBe(button);
  });

  it("keeps the spinner on an ordinary page show", () => {
    render(<SignInButton location="guest_end" className="btn" />);
    const button = tap();

    act(() => {
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: false }));
    });

    expect(button.getAttribute("aria-busy")).toBe("true");
  });

  it("shows the label again when the page becomes visible after Google's page is closed", () => {
    render(<SignInButton location="deck_header" className="btn" label="Sign in" />);
    const button = screen.getByRole("button", { name: "Sign in" });
    fireEvent.click(button);
    expect(button.getAttribute("aria-busy")).toBe("true");

    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(button.getAttribute("aria-busy")).toBe("false");
  });

  it("signs in once for a double tap, and again after coming back", () => {
    render(<SignInButton location="navbar" className="btn" />);
    const button = tap();
    fireEvent.click(button);
    expect(signIn).toHaveBeenCalledTimes(1);

    act(() => {
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    });
    fireEvent.click(button);

    expect(signIn).toHaveBeenCalledTimes(2);
  });
});

describe("AccountButton", () => {
  it("renders nothing while the session loads", () => {
    mockedSession.mockReturnValue({ data: null, status: "loading", update: jest.fn() } as never);
    const { container } = render(<AccountButton />);

    expect(container.firstChild).toBeNull();
  });

  it("treats an expired session as signed out", () => {
    mockedSession.mockReturnValue({
      data: { expired: true, user: { id: "" }, expires: "" },
      status: "authenticated",
      update: jest.fn(),
    } as never);
    render(<AccountButton />);

    expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  });

  it("offers the small primary Sign in button in the header, which never turns red", () => {
    mockedSession.mockReturnValue({ data: null, status: "unauthenticated", update: jest.fn() } as never);
    render(<AccountButton />);

    const classes = screen.getByRole("button", { name: "Sign in" }).className.split(" ");
    expect(classes).toEqual(expect.arrayContaining(["min-h-11", "text-[15px]", "font-semibold", "bg-ink", "enabled:hover:opacity-[0.92]"]));
    expect(classes.join(" ")).not.toMatch(/hover:bg-red/);
  });

  it("offers sign-in to a Visitor", () => {
    mockedSession.mockReturnValue({ data: null, status: "unauthenticated", update: jest.fn() } as never);
    render(<AccountButton />);

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(track).toHaveBeenCalledWith("sign_in_clicked", { location: "navbar" });
  });

  it("shows who is signed in and signs out without leaving their analytics ID", () => {
    mockedSession.mockReturnValue({
      data: { user: { id: "google-1", name: "Priya Sharma", isNewUser: false }, expires: "" },
      status: "authenticated",
      update: jest.fn(),
    } as never);
    render(<AccountButton />);

    expect(screen.getByLabelText("Priya Sharma")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(forgetUser).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledWith({ callbackUrl: "/" });
  });

  it("labels the avatar with the email when Google sends no name", () => {
    mockedSession.mockReturnValue({
      data: {
        user: { id: "google-1", email: "p@example.com", image: "https://example.com/p.png" },
        expires: "",
      },
      status: "authenticated",
      update: jest.fn(),
    } as never);
    render(<AccountButton />);

    expect(screen.getByRole("img", { name: "p@example.com" })).toBeTruthy();
  });
});

describe("AuthProvider", () => {
  it("signs out an expired session and forgets the analytics ID, without identifying it", () => {
    mockedSession.mockReturnValue({
      data: { expired: true, user: { id: "", isNewUser: false }, expires: "" },
      status: "authenticated",
      update: jest.fn(),
    } as never);
    render(<AuthProvider>content</AuthProvider>);

    expect(signOut).toHaveBeenCalledWith({ redirect: false });
    expect(forgetUser).toHaveBeenCalledTimes(1);
    expect(identify).not.toHaveBeenCalled();
  });

  it("identifies a live session and leaves it signed in", () => {
    mockedSession.mockReturnValue({
      data: { user: { id: "google-1", isNewUser: false }, expires: "" },
      status: "authenticated",
      update: jest.fn(),
    } as never);
    render(<AuthProvider>content</AuthProvider>);

    expect(identify).toHaveBeenCalledWith("google-1", false);
    expect(signOut).not.toHaveBeenCalled();
  });
});
