"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { MoreHorizontal, Plus } from "lucide-react";
import { deleteCategory, saveCategory } from "@/actions/categories";
import { CATEGORY_COLORS, ICON_NAMES } from "@/lib/category-options";
import { CATEGORY_ICONS, CategoryIcon } from "@/components/category-icon";
import { Modal } from "@/components/modal";
import { Button, Field, Input, buttonClass, cn } from "@/components/ui";

export type CategoryValue = {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE";
  icon: string;
  color: string;
  budget: number | null;
};

export function CategoryDialog({
  initial,
  defaultType = "EXPENSE",
  trigger,
}: {
  initial?: CategoryValue;
  defaultType?: "INCOME" | "EXPENSE";
  trigger: "button" | "card" | "edit";
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(initial?.name ?? "");
  const [type, setType] = useState(initial?.type ?? defaultType);
  const [icon, setIcon] = useState(initial?.icon ?? "circle-ellipsis");
  const [color, setColor] = useState(initial?.color ?? CATEGORY_COLORS[0].value);
  const [state, action, pending] = useActionState(saveCategory, undefined);
  const [delState, delAction, deleting] = useActionState(deleteCategory, undefined);

  useEffect(() => {
    if (state?.ok || delState?.ok) setOpen(false);
  }, [state, delState]);

  function show() {
    setName(initial?.name ?? "");
    setType(initial?.type ?? defaultType);
    setIcon(initial?.icon ?? "circle-ellipsis");
    setColor(initial?.color ?? CATEGORY_COLORS[0].value);
    setOpen(true);
  }

  const err = (k: string) => (state && !state.ok ? state.fieldErrors?.[k]?.[0] : undefined);
  const isEdit = Boolean(initial);
  const error = (state && !state.ok && state.error) || (delState && !delState.ok && delState.error) || undefined;

  return (
    <>
      {trigger === "button" && (
        <button type="button" onClick={show} className={buttonClass("primary")}>
          <Plus size={16} aria-hidden /> New category
        </button>
      )}
      {trigger === "card" && (
        <button
          type="button"
          onClick={show}
          className="flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed border-neutral-300 bg-neutral-50 font-medium text-neutral-600 hover:bg-neutral-100"
        >
          <Plus size={22} aria-hidden /> Add category
        </button>
      )}
      {trigger === "edit" && (
        <button
          type="button"
          onClick={show}
          aria-label={`Edit ${initial?.name}`}
          className="flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100"
        >
          <MoreHorizontal size={18} aria-hidden />
        </button>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={isEdit ? "Edit category" : "New category"}
        subtitle="Pick a name, an icon and a colour."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(() => action(fd));
          }}
          className="flex flex-col gap-4"
        >
          {initial && <input type="hidden" name="id" value={initial.id} />}
          <input type="hidden" name="icon" value={icon} />
          <input type="hidden" name="color" value={color} />
          <input type="hidden" name="type" value={type} />

          <div className="flex items-center gap-3 rounded-xl bg-neutral-50 p-3">
            <CategoryIcon icon={icon} color={color} size={44} />
            <div>
              <div className="font-semibold">{name || "Category name"}</div>
              <div className="text-xs text-neutral-500">Preview</div>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Name" error={err("name")}>
              <Input name="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Gym & fitness" maxLength={40} />
            </Field>
            <Field label="Type" hint={isEdit ? "Type can't change after creating" : undefined}>
              <div className="grid h-11 grid-cols-2 rounded-lg bg-neutral-100 p-1">
                {(["EXPENSE", "INCOME"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    disabled={isEdit}
                    aria-pressed={type === t}
                    onClick={() => setType(t)}
                    className={cn("rounded-md text-sm font-medium", type === t ? "bg-white shadow-sm" : "text-neutral-600")}
                  >
                    {t === "EXPENSE" ? "Expense" : "Income"}
                  </button>
                ))}
              </div>
            </Field>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Icon</span>
            <div role="radiogroup" aria-label="Icon" className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
              {ICON_NAMES.map((key) => {
                const Icon = CATEGORY_ICONS[key];
                const on = icon === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={key.replace(/-/g, " ")}
                    onClick={() => setIcon(key)}
                    className="flex h-10 items-center justify-center rounded-lg border-[1.5px]"
                    style={{
                      borderColor: on ? color : "#e5e5e5",
                      color: on ? color : "#525252",
                      backgroundColor: on ? `color-mix(in srgb, ${color} 12%, white)` : "white",
                    }}
                  >
                    {Icon && <Icon size={18} aria-hidden />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Colour</span>
            <div role="radiogroup" aria-label="Colour" className="flex flex-wrap gap-2.5">
              {CATEGORY_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  role="radio"
                  aria-checked={color === c.value}
                  aria-label={c.name}
                  onClick={() => setColor(c.value)}
                  className="h-8 w-8 rounded-full"
                  style={{
                    backgroundColor: c.value,
                    boxShadow: color === c.value ? `0 0 0 2px white, 0 0 0 4px ${c.value}` : "none",
                  }}
                />
              ))}
            </div>
          </div>

          {type === "EXPENSE" && (
            <Field
              label={<>Monthly budget <span className="font-normal text-neutral-500">(optional)</span></>}
              error={err("budget")}
              hint={isEdit ? "Enter 0 to remove the budget." : undefined}
            >
              <div className="flex h-11 items-center rounded-lg border border-neutral-300 px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
                <span className="mr-1.5 text-neutral-500">₹</span>
                <input
                  name="budget"
                  inputMode="decimal"
                  placeholder="1,500"
                  defaultValue={initial?.budget != null ? String(initial.budget) : ""}
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                />
              </div>
            </Field>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            {isEdit ? (
              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  if (!initial || !confirm(`Delete "${initial.name}"? This can't be undone.`)) return;
                  const fd = new FormData();
                  fd.set("id", initial.id);
                  startTransition(() => delAction(fd));
                }}
                className="h-11 px-1 text-sm font-medium text-red-600 hover:underline"
              >
                {deleting ? "Deleting…" : "Delete category"}
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2.5">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} className="h-11">
                Cancel
              </Button>
              <Button type="submit" disabled={pending} className="h-11 font-semibold">
                {pending ? "Saving…" : isEdit ? "Save changes" : "Create category"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </>
  );
}
