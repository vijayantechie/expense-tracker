import { Card, PageHeader } from "@/components/ui";

export function ComingSoon({ title, subtitle, phase, items }: { title: string; subtitle: string; phase: number; items: string[] }) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={title} subtitle={subtitle} />
      <Card className="flex flex-col gap-3 p-6">
        <span className="w-fit rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">Coming in phase {phase}</span>
        <p className="text-sm text-neutral-600">This screen is designed and will be built next. It will include:</p>
        <ul className="list-disc space-y-1 pl-5 text-sm text-neutral-700">
          {items.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
