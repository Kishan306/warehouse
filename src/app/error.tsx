"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="card mx-auto mt-10 max-w-md text-center">
      <p className="font-medium">Something went wrong while loading this page.</p>
      <button type="button" className="btn mt-4" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
