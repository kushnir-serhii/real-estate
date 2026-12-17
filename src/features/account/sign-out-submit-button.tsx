"use client";

import { LoaderCircle } from "lucide-react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";

type SignOutSubmitButtonProps = { icon: React.ReactNode; children: React.ReactNode };

/** Submit button of a sign-out form. The label stays while pending, so the button keeps its width. */
export const SignOutSubmitButton = ({ icon, children }: SignOutSubmitButtonProps) => {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="outline" disabled={pending} aria-busy={pending} className="w-full sm:w-auto">
      {pending ? <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" /> : icon}
      {children}
    </Button>
  );
};
