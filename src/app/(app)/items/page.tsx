import type { Metadata } from "next";
import { Package } from "lucide-react";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { ItemForm, ItemRow } from "@/components/catalog-forms";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import type { Item } from "@/lib/types";

export const metadata: Metadata = { title: "Items" };

export default async function ItemsPage() {
  await requireBusiness();
  const supabase = await createClient();
  const { data } = await supabase.from("items").select("*").order("name");
  const items = (data ?? []) as Item[];

  return (
    <div>
      <PageHeader title="Items" subtitle="Products and services you bill often. Pick them on any invoice and the price fills in." />
      <Card className="mb-6 p-5">
        <ItemForm />
      </Card>
      {items.length === 0 ? (
        <EmptyState icon={<Package className="size-6" aria-hidden />} title="No saved items" body="Save what you sell most so every invoice takes seconds." />
      ) : (
        <Card>
          <ul className="divide-y divide-border">
            {items.map((i) => (
              <ItemRow key={i.id} item={i} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
