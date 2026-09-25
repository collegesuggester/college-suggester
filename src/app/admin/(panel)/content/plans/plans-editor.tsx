"use client";

import { useActionState, useState } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  movePlan,
  type PlanState,
  savePlan,
  setPlanVisible,
} from "@/lib/content/plan-actions";

import { Field, inputClasses } from "../../form-parts";

export type AdminPlan = {
  id: string;
  tier: string;
  name: string;
  tagline: string;
  priceRupees: number;
  features: string;
  termsText: string;
  includesDedicatedMentor: boolean;
  isMostPopular: boolean;
  visible: boolean;
};

function Message({ state }: { state: PlanState }) {
  if (state.status === "error") {
    return (
      <p role="alert" className="text-sm text-red-700">
        {state.message}
      </p>
    );
  }
  if (state.status === "saved") {
    return (
      <p role="status" className="text-sm text-green-800">
        {state.message}
      </p>
    );
  }
  return null;
}

function PlanForm({ plan, onDone }: { plan: AdminPlan; onDone: () => void }) {
  const [state, formAction, pending] = useActionState<PlanState, FormData>(
    savePlan,
    { status: "idle" },
  );
  const errors = state.status === "error" ? (state.errors ?? {}) : {};
  const prefix = `plan-${plan.id}`;

  return (
    <form
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="grid gap-3 sm:grid-cols-2"
    >
      <input type="hidden" name="id" value={plan.id} />
      <Field
        name="name"
        idPrefix={prefix}
        label="Name"
        error={errors.name}
        defaultValue={plan.name}
        input={(props) => (
          <input type="text" className={inputClasses} {...props} />
        )}
      />
      <Field
        name="priceRupees"
        idPrefix={prefix}
        label="Price (₹)"
        hint="Whole rupees, for example 4,999."
        error={errors.priceRupees}
        defaultValue={String(plan.priceRupees)}
        input={(props) => (
          <input
            type="text"
            inputMode="numeric"
            className={inputClasses}
            {...props}
          />
        )}
      />
      <Field
        name="tagline"
        idPrefix={prefix}
        label="Tagline"
        hint="Optional. One short line."
        error={errors.tagline}
        defaultValue={plan.tagline}
        wide
        input={(props) => (
          <input type="text" className={inputClasses} {...props} />
        )}
      />
      <Field
        name="features"
        idPrefix={prefix}
        label="What it includes"
        hint="One feature per line."
        error={errors.features}
        defaultValue={plan.features}
        wide
        input={(props) => (
          <textarea
            rows={6}
            className={`${inputClasses} h-auto py-2`}
            {...props}
          />
        )}
      />
      <Field
        name="termsText"
        idPrefix={prefix}
        label="Plan terms"
        hint="Optional. Shown with the plan."
        error={errors.termsText}
        defaultValue={plan.termsText}
        wide
        input={(props) => (
          <textarea
            rows={3}
            className={`${inputClasses} h-auto py-2`}
            {...props}
          />
        )}
      />
      <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-gray-700">
        <input
          type="checkbox"
          name="includesDedicatedMentor"
          defaultChecked={plan.includesDedicatedMentor}
          className="size-5"
        />
        Includes a dedicated mentor
      </label>
      <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-gray-700">
        <input
          type="checkbox"
          name="isMostPopular"
          defaultChecked={plan.isMostPopular}
          className="size-5"
        />
        Most popular (only one plan has this)
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" loading={pending}>
          Save plan
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Close
        </Button>
        <Message state={state} />
      </div>
    </form>
  );
}

function PlanRow({
  plan,
  first,
  last,
}: {
  plan: AdminPlan;
  first: boolean;
  last: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [visibleState, visibleAction, toggling] = useActionState<
    PlanState,
    FormData
  >(setPlanVisible, { status: "idle" });
  const [moveState, moveAction, moving] = useActionState<PlanState, FormData>(
    movePlan,
    { status: "idle" },
  );

  return (
    <li className="rounded-lg border border-gray-200 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium text-ink">
            {plan.name} · ₹{plan.priceRupees.toLocaleString("en-IN")}{" "}
            {plan.visible ? (
              <Badge tone="green">Shown</Badge>
            ) : (
              <Badge tone="gray">Hidden</Badge>
            )}{" "}
            {plan.isMostPopular && <Badge tone="solid">Most popular</Badge>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <form action={moveAction} className="flex gap-1">
            <input type="hidden" name="id" value={plan.id} />
            <Button
              type="submit"
              name="direction"
              value="up"
              variant="ghost"
              size="sm"
              disabled={first || moving}
              aria-label={`Move “${plan.name}” up`}
            >
              ↑
            </Button>
            <Button
              type="submit"
              name="direction"
              value="down"
              variant="ghost"
              size="sm"
              disabled={last || moving}
              aria-label={`Move “${plan.name}” down`}
            >
              ↓
            </Button>
          </form>
          <form action={visibleAction}>
            <input type="hidden" name="id" value={plan.id} />
            <input
              type="hidden"
              name="visible"
              value={plan.visible ? "false" : "true"}
            />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              loading={toggling}
            >
              {plan.visible ? "Hide" : "Show"}
            </Button>
          </form>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={editing}
            onClick={() => setEditing((open) => !open)}
          >
            {editing ? "Close" : "Edit"}
          </Button>
        </div>
      </div>
      <Message state={visibleState} />
      <Message state={moveState} />
      {editing && (
        <div className="mt-3 border-t border-gray-100 pt-3">
          <PlanForm plan={plan} onDone={() => setEditing(false)} />
        </div>
      )}
    </li>
  );
}

export function PlansEditor({ plans }: { plans: AdminPlan[] }) {
  return (
    <ul className="grid gap-2">
      {plans.map((plan, index) => (
        <PlanRow
          key={plan.id}
          plan={plan}
          first={index === 0}
          last={index === plans.length - 1}
        />
      ))}
    </ul>
  );
}
