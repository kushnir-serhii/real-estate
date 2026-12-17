"use client";

import { RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { PageHeader } from "@/components/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { ACCOUNT_ERROR } from "@/constants/inner-pages";

type AccountErrorProps = { error: Error & { digest?: string }; reset: () => void };

const AccountError = ({ reset }: AccountErrorProps) => {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  // Refetch the server data, then re-render the segment.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <PageHeader
      width="narrow"
      alert
      eyebrow={ACCOUNT_ERROR.eyebrow}
      title={ACCOUNT_ERROR.title}
      lead={ACCOUNT_ERROR.lead}
      className="pt-16 pb-24"
    >
      <Button type="button" variant="default" size="lg" onClick={retry} disabled={pending}>
        <RefreshCw className={pending ? "motion-safe:animate-spin" : undefined} aria-hidden="true" />
        {ACCOUNT_ERROR.retry}
      </Button>
      <Link href="/favorites" className={buttonVariants({ variant: "outline", size: "lg" })}>
        {ACCOUNT_ERROR.favorites}
      </Link>
    </PageHeader>
  );
};

export default AccountError;
