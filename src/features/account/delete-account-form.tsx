"use client";

import { useActionState, useId } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DELETE_ACCOUNT_IDLE, DELETE_CONFIRM_FIELD, DELETE_CONFIRM_WORD } from "./account-values";
import { deleteAccount } from "./actions";

/**
 * «Видалити акаунт»: works with JS off (the visitor types the confirmation word; a no-JS form is the only confirmation
 * there). The designer can put it in a dialog or keep it inline. The error from the action is announced (`role="alert"`).
 */
export const DeleteAccountForm = () => {
  const [state, action, pending] = useActionState(deleteAccount, DELETE_ACCOUNT_IDLE);
  const inputId = useId();

  return (
    <form action={action} className="flex max-w-prose flex-col items-start gap-3">
      <Label htmlFor={inputId}>Щоб видалити акаунт, введіть слово {DELETE_CONFIRM_WORD}</Label>
      <Input id={inputId} name={DELETE_CONFIRM_FIELD} autoComplete="off" required aria-invalid={state.status === "error" && state.reason === "confirm"} />
      <Button type="submit" variant="destructive" disabled={pending}>
        {pending ? "Видаляємо…" : "Видалити акаунт"}
      </Button>
      <p role="alert" className="text-sm text-destructive">
        {state.status === "error" ? state.message : ""}
      </p>
    </form>
  );
};
