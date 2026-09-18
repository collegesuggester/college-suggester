import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef } from "react";
import { describe, expect, it, vi } from "vitest";

import {
  keepValuesOnSubmit,
  useResetAfterSuccess,
} from "./keep-values-on-submit";

function Form({ dispatch }: { dispatch: (formData: FormData) => void }) {
  return (
    <form onSubmit={keepValuesOnSubmit(dispatch)}>
      <input aria-label="Name" name="name" defaultValue="" />
      <button type="submit" name="decision" value="approve">
        Approve
      </button>
    </form>
  );
}

describe("keepValuesOnSubmit", () => {
  it("sends what was typed, and which button was pressed", async () => {
    const dispatch = vi.fn();
    render(<Form dispatch={dispatch} />);

    await userEvent.type(screen.getByLabelText("Name"), "Riya");
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));

    expect(dispatch).toHaveBeenCalledTimes(1);
    const formData = dispatch.mock.calls[0]?.[0] as FormData;
    expect(formData.get("name")).toBe("Riya");
    expect(formData.get("decision")).toBe("approve");
  });

  it("leaves the form as it was", async () => {
    render(<Form dispatch={vi.fn()} />);

    await userEvent.type(screen.getByLabelText("Name"), "Riya");
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));

    expect(screen.getByLabelText("Name")).toHaveValue("Riya");
  });
});

type Result = { status: "idle" | "saved" | "error" };

function Remark({ state }: { state: Result }) {
  const formRef = useRef<HTMLFormElement>(null);
  useResetAfterSuccess(formRef, state, (result) => result.status === "saved");
  return (
    <form ref={formRef}>
      <textarea aria-label="Remark" name="remark" defaultValue="" />
    </form>
  );
}

describe("useResetAfterSuccess", () => {
  it("keeps the remark when the save was refused", async () => {
    const { rerender } = render(<Remark state={{ status: "idle" }} />);
    await userEvent.type(screen.getByLabelText("Remark"), "Called twice");

    rerender(<Remark state={{ status: "error" }} />);
    expect(screen.getByLabelText("Remark")).toHaveValue("Called twice");
  });

  it("clears the remark once it has been saved", async () => {
    const { rerender } = render(<Remark state={{ status: "idle" }} />);
    await userEvent.type(screen.getByLabelText("Remark"), "Called twice");

    rerender(<Remark state={{ status: "saved" }} />);
    expect(screen.getByLabelText("Remark")).toHaveValue("");
  });

  it("clears only once per save, not on every later render", async () => {
    const saved = { status: "saved" } as const;
    const { rerender } = render(<Remark state={saved} />);
    await userEvent.type(screen.getByLabelText("Remark"), "Next remark");

    // The same result again (a re-render for another reason).
    rerender(<Remark state={saved} />);
    expect(screen.getByLabelText("Remark")).toHaveValue("Next remark");
  });
});
