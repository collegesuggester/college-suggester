import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button, buttonVariants } from "./button";

describe("Button", () => {
  it("renders its label as an accessible button", () => {
    render(<Button>View Details</Button>);
    expect(
      screen.getByRole("button", { name: "View Details" }),
    ).toBeInTheDocument();
  });

  it('defaults to type="button" so it never submits a form by accident', () => {
    render(<Button>Compare Now</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "button");
  });

  it("uses the primary style and 44px size by default", () => {
    render(<Button>Primary</Button>);
    const button = screen.getByRole("button");
    expect(button).toHaveClass("bg-primary-700", "min-h-11");
  });

  it("applies the green CTA style", () => {
    render(<Button variant="cta">Get Free Counselling</Button>);
    expect(screen.getByRole("button")).toHaveClass("bg-green-700");
  });

  it("shows the WhatsApp logo on the whatsapp variant", () => {
    const { container } = render(
      <Button variant="whatsapp">WhatsApp Now</Button>,
    );
    expect(container.querySelector("svg")).not.toBeNull();
    expect(
      screen.getByRole("button", { name: "WhatsApp Now" }),
    ).toBeInTheDocument();
  });

  it("while loading: disabled, marked busy, spinner shown, label still readable", async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Submit
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Submit" });

    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(screen.getByTestId("button-spinner")).toBeInTheDocument();

    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("calls onClick when enabled", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Apply</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("merges custom classes, letting them override", () => {
    render(<Button className="px-10">Wide</Button>);
    const button = screen.getByRole("button");
    expect(button).toHaveClass("px-10");
    expect(button).not.toHaveClass("px-[18px]");
  });

  it("exposes buttonVariants for links styled as buttons", () => {
    expect(
      buttonVariants({ variant: "outline", size: "lg", block: true }),
    ).toContain("border-primary-700");
  });

  it("never gives a bordered style a competing transparent border", () => {
    // Two border colours on one element: whichever the stylesheet lists last
    // wins, which hid the outline button's border on links.
    for (const variant of ["outline", "glass"] as const) {
      expect(buttonVariants({ variant })).not.toContain("border-transparent");
    }
  });
});
