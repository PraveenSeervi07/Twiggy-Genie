"use client";

import { useCallback, useEffect, useState } from "react";
import { Brain, Pencil, Plus, Trash2 } from "lucide-react";

interface FoodMemoryItem {
  id: string;
  category: "cuisine" | "category" | "dish" | "budget" | "note";
  value: string;
  source: "explicit" | "learned";
}

export function FoodMemoryPanel() {
  const [consent, setConsent] = useState(false);
  const [items, setItems] = useState<FoodMemoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newCategory, setNewCategory] = useState<FoodMemoryItem["category"]>("cuisine");
  const [newValue, setNewValue] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/memory", { cache: "no-store" });
      if (!res.ok) throw new Error("Unable to load food memory.");
      const data = (await res.json()) as { consent: boolean; items: FoodMemoryItem[] };
      setConsent(data.consent);
      setItems(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load food memory.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleConsent(next: boolean) {
    setError(null);
    try {
      const res = await fetch("/api/v1/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consent: next }),
      });
      if (!res.ok) throw new Error("Could not update consent.");
      const data = (await res.json()) as { consent: boolean; items: FoodMemoryItem[] };
      setConsent(data.consent);
      setItems(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newValue.trim()) return;
    setError(null);
    try {
      const res = await fetch("/api/v1/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: newCategory, value: newValue.trim(), source: "explicit" }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        throw new Error(body.error?.message ?? "Could not save memory.");
      }
      setNewValue("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save memory.");
    }
  }

  async function handleSaveEdit(id: string) {
    if (!editValue.trim()) return;
    setError(null);
    try {
      const res = await fetch(`/api/v1/memory/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value: editValue.trim() }),
      });
      if (!res.ok) throw new Error("Could not update memory.");
      setEditingId(null);
      setEditValue("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    try {
      const res = await fetch(`/api/v1/memory/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Could not delete memory.");
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  async function handleClearAll() {
    setError(null);
    try {
      const res = await fetch("/api/v1/memory", { method: "DELETE" });
      if (!res.ok) throw new Error("Could not clear memories.");
      setItems([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Clear failed.");
    }
  }

  return (
    <section
      aria-label="Adaptive Food Memory"
      className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Brain className="h-4 w-4 text-amber-700" />
          <h3 className="text-sm font-semibold text-stone-900">Adaptive Food Memory</h3>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-700">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => void toggleConsent(e.target.checked)}
            className="h-4 w-4 rounded border-stone-300 text-amber-700 focus:ring-amber-600"
          />
          {consent ? "Enabled" : "Disabled"}
        </label>
      </div>

      <p className="mt-1 text-xs text-stone-600">
        Opt in to remember favourite cuisines and budget habits. Dietary &amp; allergen rules
        always stay in{" "}
        <a href="/preferences" className="underline">
          Preferences
        </a>
        .
      </p>

      {error ? (
        <p role="alert" className="mt-2 rounded bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="mt-3 text-xs text-stone-500">Loading saved preferences…</p>
      ) : (
        <>
          {consent ? (
            <form onSubmit={(e) => void handleAdd(e)} className="mt-3 flex gap-1.5">
              <select
                aria-label="Memory category"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as FoodMemoryItem["category"])}
                className="rounded-md border border-stone-300 bg-white px-2 py-1 text-xs text-stone-800"
              >
                <option value="cuisine">Cuisine</option>
                <option value="category">Category</option>
                <option value="dish">Dish</option>
                <option value="budget">Budget</option>
                <option value="note">Note</option>
              </select>
              <input
                type="text"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                placeholder="e.g. South Indian"
                className="min-w-0 flex-1 rounded-md border border-stone-300 px-2 py-1 text-xs text-stone-900"
              />
              <button
                type="submit"
                aria-label="Save memory"
                className="inline-flex items-center gap-1 rounded-md bg-stone-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-stone-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>
          ) : null}

          {items.length === 0 ? (
            <p className="mt-3 text-xs text-stone-500">
              {consent
                ? "No saved preferences yet. Chat with the concierge or add one above."
                : "Memory collection is paused. Enable consent above to start saving."}
            </p>
          ) : (
            <ul className="mt-3 space-y-1.5">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-stone-100 bg-stone-50 px-2.5 py-1.5 text-xs"
                >
                  {editingId === item.id ? (
                    <div className="flex flex-1 items-center gap-1.5">
                      <input
                        type="text"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        className="min-w-0 flex-1 rounded border border-stone-300 bg-white px-2 py-0.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveEdit(item.id)}
                        className="rounded bg-stone-900 px-2 py-0.5 text-[11px] text-white"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <div className="min-w-0 flex-1">
                      <span className="mr-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-amber-900">
                        {item.category}
                      </span>
                      <span className="font-medium text-stone-900">{item.value}</span>
                      <span className="ml-1.5 text-[10px] text-stone-500">({item.source})</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit ${item.value}`}
                      onClick={() => {
                        setEditingId(item.id);
                        setEditValue(item.value);
                      }}
                      className="rounded p-1 text-stone-500 hover:bg-stone-200 hover:text-stone-800"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${item.value}`}
                      onClick={() => void handleDelete(item.id)}
                      className="rounded p-1 text-stone-500 hover:bg-red-100 hover:text-red-700"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {items.length > 0 ? (
            <button
              type="button"
              onClick={() => void handleClearAll()}
              className="mt-3 text-xs font-medium text-red-700 hover:underline"
            >
              Delete all saved memories
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}
