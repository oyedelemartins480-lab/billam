import type { Metadata } from "next";
import { CustomerView } from "@/components/invoice/customer-view";
import { sampleInvoice } from "@/lib/sample";

export const metadata: Metadata = {
  title: "Sample invoice",
  description: "See exactly what your customer sees when you send a Billam invoice.",
};

export default function SamplePage() {
  return <CustomerView invoice={sampleInvoice("clean")} publicId="sample" paystackEnabled demo />;
}
