"use client";

import { useState } from "react";

export function PasswordInput({
  name,
  placeholder,
  autoComplete,
  showStrength = false,
}: {
  name: string;
  placeholder?: string;
  autoComplete?: string;
  showStrength?: boolean;
}) {
  const [show, setShow] = useState(false);
  const [value, setValue] = useState("");

  let score = 0;
  if (value.length >= 8) score++;
  if (/[0-9]/.test(value)) score++;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score++;
  if (/[^A-Za-z0-9]/.test(value) || value.length >= 12) score++;
  const colors = ["#dc2626", "#f97316", "#eab308", "#16a34a"];
  const labels = ["Too short", "Weak", "Okay", "Good", "Strong"];

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex h-11 items-center rounded-lg border border-neutral-300 bg-white pl-3 pr-1 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
        <input
          name={name}
          type={show ? "text" : "password"}
          placeholder={placeholder}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none"
          required
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Hide password" : "Show password"}
          className="h-9 rounded-md px-2 text-[13px] font-medium text-neutral-600 hover:bg-neutral-100"
        >
          {show ? "Hide" : "Show"}
        </button>
      </div>
      {showStrength && (
        <>
          <div className="grid grid-cols-4 gap-1">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className="h-1 rounded-full"
                style={{ backgroundColor: i < score ? colors[score - 1] : "#e5e5e5" }}
              />
            ))}
          </div>
          <span className="text-xs font-normal text-neutral-500">
            {value ? `Password strength: ${labels[score]}` : "Use 8+ characters with a number and a capital letter."}
          </span>
        </>
      )}
    </div>
  );
}
