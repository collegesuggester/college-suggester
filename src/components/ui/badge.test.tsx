import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Badge } from "./badge";

describe("Badge", () => {
  it("renders its text", () => {
    render(<Badge tone="green">Admissions Open</Badge>);
    expect(screen.getByText("Admissions Open")).toBeInTheDocument();
  });

  it("uses the tone's colours", () => {
    render(<Badge tone="amber">Closing Soon</Badge>);
    expect(screen.getByText("Closing Soon")).toHaveClass(
      "bg-amber-100",
      "text-amber-800",
    );
  });

  it("defaults to the gray tone", () => {
    render(<Badge>Closed</Badge>);
    expect(screen.getByText("Closed")).toHaveClass("bg-gray-100");
  });

  it("can show a decorative dot that screen readers skip", () => {
    const { container } = render(
      <Badge tone="blue" dot>
        New
      </Badge>,
    );
    const dot = container.querySelector('[aria-hidden="true"]');
    expect(dot).not.toBeNull();
    expect(screen.getByText("New")).toBeInTheDocument();
  });
});
