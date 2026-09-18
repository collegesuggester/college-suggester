"use client";

import {
  type FormEvent,
  type RefObject,
  startTransition,
  useEffect,
  useRef,
} from "react";

/**
 * Submits a form to its action without React emptying it afterwards.
 *
 * React resets a `<form action={fn}>` once the action finishes — whether the
 * server accepted it or not. For a form the server can reject (a duplicate
 * email, a name that's too short) that throws away everything the person
 * typed, and on the enquiry form it costs leads.
 *
 * Use it as `onSubmit` and keep `action={formAction}` as well:
 *
 *   <form action={formAction} onSubmit={keepValuesOnSubmit(formAction)}>
 *
 * - With JavaScript, this sends the same FormData (including which button was
 *   pressed) inside a transition, so `pending` and useFormStatus work as
 *   before. Cancelling the native submit stops React running the action a
 *   second time and resetting the form.
 * - Before JavaScript loads, `action` still posts the form normally.
 */
export function keepValuesOnSubmit(dispatch: (formData: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(event.currentTarget, submitter ?? null);
    startTransition(() => dispatch(formData));
  };
}

/**
 * For forms that should be emptied after a *successful* save — a remark box,
 * "add another student" — but never after a rejected one. Pair it with
 * keepValuesOnSubmit:
 *
 *   const formRef = useRef<HTMLFormElement>(null);
 *   useResetAfterSuccess(formRef, state, (s) => s.status === "saved");
 *   <form ref={formRef} action={formAction} onSubmit={keepValuesOnSubmit(formAction)}>
 */
export function useResetAfterSuccess<State>(
  formRef: RefObject<HTMLFormElement | null>,
  state: State,
  succeeded: (state: State) => boolean,
) {
  const succeededRef = useRef(succeeded);

  useEffect(() => {
    succeededRef.current = succeeded;
  });

  // Runs once per result: every action returns a new state object.
  useEffect(() => {
    if (succeededRef.current(state)) formRef.current?.reset();
  }, [formRef, state]);
}
