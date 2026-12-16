import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { formatSharePercent, ShareBar, type ShareSegment } from "@/app/_elements/share-bar";

afterEach(cleanup);

const SEGMENTS: ShareSegment[] = [
  { id: "a", name: "Apples", percent: 70, color: "rgb(255, 0, 0)" },
  { id: "b", name: "Pears", percent: 29.5, color: "rgb(0, 255, 0)" },
  { id: "c", name: "Plums", percent: 0.5, color: "rgb(0, 0, 255)" },
];

describe("formatSharePercent", () => {
  it("rounds to one decimal and drops a trailing .0", () => {
    expect(formatSharePercent(84.04)).toBe("84");
    expect(formatSharePercent(11.94)).toBe("11.9");
    expect(formatSharePercent(0.2)).toBe("0.2");
    expect(formatSharePercent(100)).toBe("100");
  });

  it("shows a share that rounds to zero as under 0.1", () => {
    expect(formatSharePercent(0.04)).toBe("<0.1");
  });
});

describe("ShareBar", () => {
  it("labels the bar with every share", () => {
    render(<ShareBar label="Fruit" segments={SEGMENTS} dataAttr="fruit" testId="fruit-bar" />);
    expect(screen.getByRole("img")).toHaveAttribute(
      "aria-label",
      "Fruit: Apples 70%, Pears 29.5%, Plums 0.5%",
    );
    expect(screen.getByTestId("fruit-bar")).toBeInTheDocument();
  });

  it("draws a segment per share in its color, a sliver for a share under 1%", () => {
    render(<ShareBar label="Fruit" segments={SEGMENTS} dataAttr="fruit" testId="fruit-bar" />);
    const segments = Array.from(screen.getByRole("img").children) as HTMLElement[];
    expect(segments.map((s) => s.dataset.fruit)).toEqual(["a", "b", "c"]);
    expect(segments[0].style.flex).toBe("70 0 0px");
    expect(segments[2].style.flex).toBe("0 0 3px");
    expect(segments[1].style.backgroundColor).toBe("rgb(0, 255, 0)");
  });

  it("names each share in the legend, with a percent unless it is a sliver", () => {
    render(<ShareBar label="Fruit" segments={SEGMENTS} dataAttr="fruit" testId="fruit-bar" />);
    const items = screen.getAllByRole("listitem", { hidden: true }).map((li) => li.textContent);
    expect(items).toEqual(["Apples 70%", "Pears 29.5%", "Plums"]);
  });

  it("renders nothing without segments", () => {
    const { container } = render(
      <ShareBar label="Fruit" segments={[]} dataAttr="fruit" testId="fruit-bar" />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
