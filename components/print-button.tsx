"use client";

import { Printer } from "lucide-react";
import { buttonClass } from "@/components/ui";

/** Opens the browser's print dialog. Choose "Save as PDF" there to get a PDF of the report. */
export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={buttonClass("outline")}>
      <Printer size={16} aria-hidden /> Print / PDF
    </button>
  );
}
