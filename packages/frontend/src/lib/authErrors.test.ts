import { afterEach, describe, expect, it, vi } from "vitest";
import { authErrorMessage } from "@frontend/lib/authErrors.ts";

const authError = (code: string) => Object.assign(new Error(code), { code });

describe("authErrorMessage for Google sign-in", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows nothing when the person closes the Google window", () => {
    expect(
      authErrorMessage(authError("auth/popup-closed-by-user"), "google"),
    ).toBeNull();
  });

  it("asks to allow pop-ups when the browser blocks the window", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(
      authErrorMessage(authError("auth/popup-blocked"), "google"),
    ).toMatchObject({ title: "Your browser blocked the Google window" });
  });

  it("points to the administrator when Google sign-in isn't configured", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const code of [
      "auth/operation-not-allowed",
      "auth/unauthorized-domain",
    ]) {
      expect(authErrorMessage(authError(code), "google")).toMatchObject({
        title: "Google sign-in isn’t set up for this site",
        canRetry: false,
      });
    }
    expect(error).toHaveBeenCalledWith(
      "Google sign-in failed",
      "auth/unauthorized-domain",
    );
  });

  it("falls back to the generic Google message", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(
      authErrorMessage(authError("auth/internal-error"), "google"),
    ).toMatchObject({ title: "Google sign-in didn’t work", canRetry: true });
  });
});
