export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-[1300px] px-4 py-14" role="status" aria-label="Loading">
      <div className="skeleton mb-3 h-3 w-24" />
      <div className="skeleton mb-8 h-14 w-80 max-w-full" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="skeleton aspect-[2/3]" />
        ))}
      </div>
    </div>
  );
}
