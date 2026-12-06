// Shown instantly while a page's data loads.
export default function Loading() {
  const block = "animate-pulse rounded-xl bg-neutral-100";
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading">
      <div className="flex flex-col gap-2">
        <div className={`${block} h-7 w-48`} />
        <div className={`${block} h-4 w-72`} />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`${block} h-28`} />
        ))}
      </div>
      <div className="flex flex-wrap gap-4">
        <div className={`${block} h-72 flex-[2_1_480px]`} />
        <div className={`${block} h-72 flex-[1_1_300px]`} />
      </div>
      <div className={`${block} h-64`} />
    </div>
  );
}
