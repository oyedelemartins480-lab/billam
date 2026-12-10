import { FileQuestion } from "lucide-react";
import { LinkButton, Logo } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="flex max-w-sm flex-col items-center text-center">
        <Logo />
        <div className="mt-10 grid size-14 place-items-center rounded-full bg-primary-soft text-primary">
          <FileQuestion className="size-7" aria-hidden />
        </div>
        <h1 className="mt-4 text-2xl font-bold">We can&apos;t find that page</h1>
        <p className="mt-2 text-muted">
          If someone sent you an invoice link, check it was copied in full. Invoice links end in 12 letters and numbers.
        </p>
        <LinkButton href="/" variant="secondary" className="mt-6">
          Go to Billam
        </LinkButton>
      </div>
    </main>
  );
}
