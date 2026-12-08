import React from 'react';

export function SkeletonEventGrid({ count = 6 }: { count?: number }) {
  return (
    <div
      className="skeleton grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      inert
      aria-hidden="true"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <article
          key={idx}
          className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#0d121a] p-5"
        >
          <div className="sk-block h-44 w-full" />
          <div className="mt-4 flex items-center justify-between gap-2">
            <span className="sk-block h-5 w-24" />
            <span className="sk-block h-5 w-20" />
          </div>
          <h2 className="sk-block mt-3 h-6 w-4/5" />
          <p className="sk-block mt-2 h-4 w-3/5" />
          <div className="mt-5 flex items-center justify-between border-t border-white/[0.06] pt-4">
            <span className="sk-block h-6 w-20" />
            <span className="sk-block h-9 w-28" />
          </div>
        </article>
      ))}
    </div>
  );
}
