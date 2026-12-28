"use client";

import { useState } from "react";

/** A password field with a "Show" toggle so the owner can see what they typed. */
export function PasswordInput({
  name,
  autoComplete,
  minLength,
  testId,
}: {
  name: string;
  autoComplete: "current-password" | "new-password";
  minLength?: number;
  testId?: string;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="flex gap-2">
      <input
        name={name}
        type={shown ? "text" : "password"}
        required
        autoComplete={autoComplete}
        minLength={minLength}
        className="ts-input flex-1"
        data-testid={testId}
      />
      <button type="button" onClick={() => setShown((s) => !s)} className="ts-btn text-sm" aria-pressed={shown}>
        {shown ? "Hide" : "Show"}
      </button>
    </div>
  );
}
