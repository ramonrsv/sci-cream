import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, within } from "@testing-library/react";

import {
  Flavor,
  GelatoBase,
  IceCreamBase,
  IceCreamTier,
  Style,
  type Profile,
} from "@workspace/sci-cream";

import { DEFAULT_PROFILE_SETTING, type ProfileSetting } from "@/lib/sci-cream/profile";
import { ProfileEditor, RecipeProfile } from "./profile-editor";

afterEach(() => {
  cleanup();
});

/** The default setting, typed as ice cream's, so it spreads into a tier or base of its own */
const ICE_CREAM: Extract<ProfileSetting, { style: typeof Style.IceCream }> = {
  style: Style.IceCream,
  base: "auto",
  flavors: "auto",
};

const CUSTARD_CHOCOLATE: Profile = {
  style: Style.IceCream,
  base: IceCreamBase.Custard,
  flavors: [Flavor.Chocolate],
};

/** Render the editor with `setting` and `detected`, returning its setter's mock */
function renderWith(setting: ProfileSetting, detected: Profile = CUSTARD_CHOCOLATE) {
  const setSetting = vi.fn();
  render(<ProfileEditor settingState={[setting, setSetting]} detected={detected} />);
  return setSetting;
}

/** Choose `value` in the select named `name`, whose options are keyed by index */
function choose(name: string, label: string) {
  const select = screen.getByRole("combobox", { name });
  const option = within(select).getByRole("option", { name: label }) as HTMLOptionElement;
  fireEvent.change(select, { target: { value: option.value } });
}

// ---------------------------------------------------------------------------
// ProfileEditor
// ---------------------------------------------------------------------------

describe("ProfileEditor", () => {
  it("shows the tier and base only for the styles that take them", () => {
    const has = (name: string) => screen.queryByRole("combobox", { name }) !== null;

    renderWith(DEFAULT_PROFILE_SETTING);
    expect([has("Tier"), has("Base")]).toEqual([true, true]);
    cleanup();

    renderWith({ style: Style.Gelato, base: "auto", flavors: "auto" });
    expect([has("Tier"), has("Base")]).toEqual([false, true]);
    cleanup();

    renderWith({ style: Style.FrozenYogurt, flavors: "auto" });
    expect([has("Tier"), has("Base")]).toEqual([true, false]);
    cleanup();

    renderWith({ style: Style.Sorbet, flavors: "auto" });
    expect([has("Tier"), has("Base")]).toEqual([false, false]);
  });

  it("resets the tier and base on a style change, keeping the flavors", () => {
    const setting: ProfileSetting = {
      style: Style.IceCream,
      tier: IceCreamTier.Premium,
      base: IceCreamBase.Custard,
      flavors: [Flavor.Nut],
    };
    const setSetting = renderWith(setting);
    choose("Style", "Gelato");
    expect(setSetting).toHaveBeenCalledWith({
      style: Style.Gelato,
      base: "auto",
      flavors: [Flavor.Nut],
    });
  });

  it("sets a tier, and Any clears it", () => {
    let setSetting = renderWith(DEFAULT_PROFILE_SETTING);
    choose("Tier", "Super-Premium");
    expect(setSetting).toHaveBeenCalledWith({ ...ICE_CREAM, tier: IceCreamTier.SuperPremium });
    cleanup();

    const premium: ProfileSetting = { ...ICE_CREAM, tier: IceCreamTier.Premium };
    setSetting = renderWith(premium);
    choose("Tier", "Any");
    expect(setSetting).toHaveBeenCalledWith({ ...ICE_CREAM, tier: undefined });
  });

  it("leads the bases with auto, and sets a chosen base", () => {
    const setSetting = renderWith(DEFAULT_PROFILE_SETTING);
    const base = screen.getByRole("combobox", { name: "Base" });
    expect(within(base).getAllByRole("option")[0]).toHaveTextContent(/^Auto$/);

    choose("Base", "Egg-Free");
    expect(setSetting).toHaveBeenCalledWith({ ...ICE_CREAM, base: IceCreamBase.EggFree });
  });

  it("names the detected base beside the select, muted in auto", () => {
    renderWith(DEFAULT_PROFILE_SETTING);
    const detected = screen.getByTestId("profile-base-detected");
    expect(detected).toHaveTextContent("Detected: Custard");
    expect(detected).toHaveClass("text-secondary");
    expect(detected).not.toHaveClass("issue-text-warning");
  });

  it("mutes the detected base beside a chosen base it agrees with", () => {
    renderWith({ ...ICE_CREAM, base: IceCreamBase.Custard });
    const detected = screen.getByTestId("profile-base-detected");
    expect(detected).toHaveTextContent("Detected: Custard");
    expect(detected).toHaveClass("text-secondary");
  });

  it("marks the detected base beside a chosen base it disagrees with", () => {
    renderWith({ ...ICE_CREAM, base: IceCreamBase.Normal });
    let detected = screen.getByTestId("profile-base-detected");
    expect(detected).toHaveTextContent("Detected: Custard");
    expect(detected).toHaveClass("issue-text-warning");
    cleanup();

    const gelato: ProfileSetting = { style: Style.Gelato, base: GelatoBase.White, flavors: "auto" };
    renderWith(gelato, { style: Style.Gelato, base: GelatoBase.Yellow, flavors: [] });
    detected = screen.getByTestId("profile-base-detected");
    expect(detected).toHaveTextContent("Detected: Yellow");
    expect(detected).toHaveClass("issue-text-warning");
  });

  it("presses the detected flavors in auto, and a click starts the set from them", () => {
    const setSetting = renderWith(DEFAULT_PROFILE_SETTING);
    expect(screen.getByTestId("profile-flavor-Chocolate")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("profile-flavor-Nut")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("profile-flavors-auto")).toBeDisabled();

    fireEvent.click(screen.getByTestId("profile-flavor-Nut"));
    expect(setSetting).toHaveBeenCalledWith({
      ...ICE_CREAM,
      flavors: [Flavor.Chocolate, Flavor.Nut],
    });
  });

  it("presses the chosen flavors, dashing those detection disagrees with", () => {
    const setting: ProfileSetting = { ...ICE_CREAM, flavors: [Flavor.Nut] };
    renderWith(setting);
    const chip = (flavor: Flavor) => screen.getByTestId(`profile-flavor-${flavor}`);

    expect(chip(Flavor.Nut)).toHaveAttribute("aria-pressed", "true");
    expect(chip(Flavor.Chocolate)).toHaveAttribute("aria-pressed", "false");
    expect(chip(Flavor.Nut)).toHaveClass("border-dashed");
    expect(chip(Flavor.Chocolate)).toHaveClass("border-dashed");
    expect(chip(Flavor.Alcohol)).not.toHaveClass("border-dashed");
  });

  it("returns the flavors to auto", () => {
    const setting: ProfileSetting = { ...ICE_CREAM, flavors: [Flavor.Nut] };
    const setSetting = renderWith(setting);
    fireEvent.click(screen.getByTestId("profile-flavors-auto"));
    expect(setSetting).toHaveBeenCalledWith(DEFAULT_PROFILE_SETTING);
  });
});

describe("RecipeProfile", () => {
  it("shows a recipe's style, base, and a chip per flavor, with nothing to change", () => {
    render(<RecipeProfile profile={CUSTARD_CHOCOLATE} />);

    expect(screen.getByTestId("profile-facts-style")).toHaveTextContent("Ice Cream");
    expect(screen.getByTestId("profile-facts-base")).toHaveTextContent("Custard");
    expect(screen.getByTestId(`profile-facts-flavor-${Flavor.Chocolate}`)).toHaveTextContent(
      "Chocolate",
    );
    expect(screen.queryByTestId(`profile-facts-flavor-${Flavor.Nut}`)).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("shows a tier where the profile has one, and None for no flavors", () => {
    render(
      <RecipeProfile
        profile={{
          style: Style.IceCream,
          tier: IceCreamTier.Premium,
          base: IceCreamBase.Normal,
          flavors: [],
        }}
      />,
    );

    expect(screen.getByText("Premium")).toBeVisible();
    expect(screen.getByText("None")).toBeVisible();
  });

  it("shows no base for a style that takes none", () => {
    render(<RecipeProfile profile={{ style: Style.Sorbet, flavors: [] }} />);

    expect(screen.getByTestId("profile-facts-style")).toHaveTextContent("Sorbet");
    expect(screen.queryByTestId("profile-facts-base")).not.toBeInTheDocument();
  });
});
