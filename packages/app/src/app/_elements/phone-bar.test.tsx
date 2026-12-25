import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";

import { PhoneEntryBar } from "@/app/_elements/phone-bar";

describe("PhoneEntryBar", () => {
  afterEach(cleanup);

  it("names the list it goes back to, and the next entry beside its arrow", () => {
    const onBack = vi.fn();
    const previous = { name: "Alpha", onOpen: vi.fn() };
    const next = { name: "Gamma", onOpen: vi.fn() };
    render(<PhoneEntryBar listLabel="Recipes" onBack={onBack} previous={previous} next={next} />);

    const nextButton = screen.getByRole("button", { name: "Next: Gamma" });
    expect(nextButton).toHaveTextContent("Gamma");
    expect(screen.queryByText("Alpha")).not.toBeInTheDocument();

    fireEvent.click(nextButton);
    expect(next.onOpen).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Previous: Alpha" }));
    expect(previous.onOpen).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Back to Recipes" }));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("keeps both arrows, disabled, where the list ends", () => {
    render(<PhoneEntryBar listLabel="Recipes" onBack={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });
});
