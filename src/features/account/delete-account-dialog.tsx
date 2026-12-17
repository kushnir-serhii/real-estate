"use client";

import { CircleAlert, LoaderCircle, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ACCOUNT_PAGE } from "@/constants/inner-pages";
import { DELETE_ACCOUNT_IDLE, DELETE_CONFIRM_FIELD, DELETE_CONFIRM_WORD } from "./account-values";
import type { DeleteAccountState } from "./account-values";
import { deleteAccount } from "./actions";

/** «Видалити акаунт» with a confirm dialog. Errors stay in the dialog; success redirects home (the action does it). */
export const DeleteAccountDialog = () => {
  const [open, setOpen] = useState(false);
  const [dismissedError, setDismissedError] = useState<DeleteAccountState | null>(null);
  const [state, action, pending] = useActionState(deleteAccount, DELETE_ACCOUNT_IDLE);
  const error = state.status === "error" && state !== dismissedError ? state.message : null;

  const onOpenChange = (next: boolean) => {
    if (pending) return;
    if (!next) setDismissedError(state);
    setOpen(next);
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="destructive" className="w-full sm:w-auto">
          <Trash2 aria-hidden="true" />
          Видалити акаунт
        </Button>
      </AlertDialogTrigger>

      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto data-[size=default]:max-w-md data-[size=default]:sm:max-w-md">
        <form action={action} className="flex flex-col gap-4">
          <input type="hidden" name={DELETE_CONFIRM_FIELD} value={DELETE_CONFIRM_WORD} />
          <AlertDialogHeader className="place-items-start text-left">
            <AlertDialogTitle className="text-2xl leading-tight font-semibold">Видалити акаунт?</AlertDialogTitle>
            <AlertDialogDescription className="text-left text-base">
              {ACCOUNT_PAGE.deleteText} Відновити не вийде.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {error && (
            <p role="alert" className="flex items-start gap-1.5 text-sm font-medium wrap-anywhere text-destructive">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {error}
            </p>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Скасувати</AlertDialogCancel>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? (
                <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 aria-hidden="true" />
              )}
              {pending ? "Видаляємо…" : "Так, видалити"}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
};
