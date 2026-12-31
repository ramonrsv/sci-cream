import "@testing-library/jest-dom/vitest";

import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

import { TabBar, tabPanelProps, type TabItem } from "./tabs";

type Part = "rows" | "chart" | "notes";

const TABS: TabItem<Part>[] = [
  { value: "rows", label: "Rows" },
  { value: "chart", label: "Chart" },
  { value: "notes", label: "Notes" },
];

/** A bar over the panel it picks, as its callers lay one out. */
function Parts({
  tabs = TABS,
  onChange,
}: {
  tabs?: TabItem<Part>[];
  onChange?: (v: Part) => void;
}) {
  const [part, setPart] = useState<Part>("rows");
  return (
    <>
      <TabBar
        id="parts"
        value={part}
        onChange={(value) => {
          setPart(value);
          onChange?.(value);
        }}
        tabs={tabs}
        ariaLabel="Parts"
      />
      {tabs.map(({ value }) => (
        <div key={value} {...tabPanelProps("parts", value)} hidden={value !== part}>
          The {value}
        </div>
      ))}
    </>
  );
}

const tab = (name: string | RegExp) => screen.getByRole("tab", { name });

describe("TabBar", () => {
  afterEach(cleanup);

  it("is a named list of tabs, in order, with the current one selected", () => {
    render(<Parts />);
    const list = screen.getByRole("tablist", { name: "Parts" });
    expect(within(list).getAllByRole("tab")).toHaveLength(3);
    expect(tab("Rows")).toHaveAttribute("aria-selected", "true");
    expect(tab("Chart")).toHaveAttribute("aria-selected", "false");
  });

  it("labels a tab with its value when it has no label", () => {
    render(<Parts tabs={[{ value: "rows" }, { value: "chart", label: "Chart" }]} />);
    expect(tab("rows")).toBeInTheDocument();
    expect(tab("Chart")).toBeInTheDocument();
  });

  it("ties each tab to its panel, which it names", () => {
    render(<Parts />);
    fireEvent.click(tab("Chart"));
    const panel = screen.getByRole("tabpanel", { name: "Chart" });
    expect(panel).toHaveTextContent("The chart");
    expect(tab("Chart")).toHaveAttribute("aria-controls", panel.id);
    expect(tab("Notes")).toHaveAttribute("aria-controls", tabPanelProps("parts", "notes").id);
  });

  it("picks a tab with a tap and with the arrow keys, skipping a disabled one", () => {
    const onChange = vi.fn();
    const tabs = TABS.map((item) => ({ ...item, disabled: item.value === "chart" }));
    render(<Parts tabs={tabs} onChange={onChange} />);

    expect(tab("Chart")).toBeDisabled();
    fireEvent.click(tab("Chart"));
    expect(onChange).not.toHaveBeenCalled();

    tab("Rows").focus();
    fireEvent.keyDown(tab("Rows"), { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith("notes");
    expect(tab("Notes")).toHaveFocus();

    fireEvent.click(tab("Rows"));
    expect(onChange).toHaveBeenLastCalledWith("rows");
  });

  it("marks a tab with unsaved edits, and says so in its name", () => {
    render(<Parts tabs={TABS.map((item) => ({ ...item, unsaved: item.value === "notes" }))} />);
    expect(tab(/^Notes\s*Unsaved changes$/)).toBeInTheDocument();
    expect(tab("Rows")).toBeInTheDocument();
  });

  describe("scrolling", () => {
    const scrollIntoView = vi.fn();

    /** Lay out the bar at the top of the screen and every panel's top at `panelTop`. */
    function layOut(panelTop: number) {
      Element.prototype.scrollIntoView = scrollIntoView;
      vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
        this: Element,
      ) {
        const isPanel = this.getAttribute("role") === "tabpanel";
        return new DOMRect(0, isPanel ? panelTop : 0, 390, 44);
      });
    }

    afterEach(() => {
      vi.restoreAllMocks();
      scrollIntoView.mockClear();
      Reflect.deleteProperty(Element.prototype, "scrollIntoView");
    });

    it("starts a picked part at its top when it would open scrolled past it", () => {
      layOut(-300);
      render(<Parts />);
      expect(scrollIntoView).not.toHaveBeenCalled();

      fireEvent.click(tab("Chart"));
      expect(scrollIntoView).toHaveBeenCalledOnce();
      expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByRole("tabpanel"));
    });

    it("stays put when the picked part's top is in view", () => {
      layOut(60);
      render(<Parts />);
      fireEvent.click(tab("Chart"));
      expect(scrollIntoView).not.toHaveBeenCalled();
    });
  });
});
