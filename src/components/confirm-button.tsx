"use client";

import { useRef, useState } from "react";

// A button that asks "are you sure?" in a dialog before a destructive action.
export function ConfirmButton({
  label,
  title,
  message,
  onConfirm,
}: {
  label: string;
  title: string;
  message: string;
  onConfirm: () => Promise<void>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isWorking, setIsWorking] = useState(false);

  async function confirm() {
    setIsWorking(true);
    await onConfirm();
    setIsWorking(false);
    dialogRef.current?.close();
  }

  return (
    <>
      <button type="button" className="btn-danger" onClick={() => dialogRef.current?.showModal()}>
        {label}
      </button>
      <dialog ref={dialogRef} className="m-auto w-full max-w-sm rounded-lg p-5 backdrop:bg-black/30">
        <h2 className="font-semibold">{title}</h2>
        <p className="mt-2 text-sm text-gray-600">{message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn" onClick={() => dialogRef.current?.close()}>
            Cancel
          </button>
          <button type="button" className="btn-danger" disabled={isWorking} onClick={confirm}>
            {isWorking ? "Working..." : label}
          </button>
        </div>
      </dialog>
    </>
  );
}
