"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui";

export function PrintButton() {
  return (
    <Button type="button" className="flex-1" onClick={() => window.print()}>
      <Download className="size-4" aria-hidden /> Save as PDF
    </Button>
  );
}
