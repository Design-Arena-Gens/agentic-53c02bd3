"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Tag = {
  id: string;
  label: string;
  slug: string;
};

type Note = {
  id: string;
  title: string;
  content: string;
  tagIds: string[];
  createdAt: string;
  updatedAt: string;
};

const NOTE_STORAGE_KEY = "mobile-notes-app::notes";
const TAG_STORAGE_KEY = "mobile-notes-app::tags";

const createEmptyDraft = () => ({
  id: "",
  title: "",
  content: "",
  tagIds: [] as string[],
});

const createId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2, 11);
};

export default function Home() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [filterTagIds, setFilterTagIds] = useState<string[]>([]);
  const [draft, setDraft] = useState(createEmptyDraft);
  const [isEditing, setIsEditing] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const tagInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const savedNotes = window.localStorage.getItem(NOTE_STORAGE_KEY);
      const savedTags = window.localStorage.getItem(TAG_STORAGE_KEY);
      if (savedNotes) {
        setNotes(JSON.parse(savedNotes));
      }
      if (savedTags) {
        setTags(JSON.parse(savedTags));
      }
    } catch (error) {
      console.error("Failed to load saved data", error);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    window.localStorage.setItem(NOTE_STORAGE_KEY, JSON.stringify(notes));
  }, [hydrated, notes]);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    window.localStorage.setItem(TAG_STORAGE_KEY, JSON.stringify(tags));
  }, [hydrated, tags]);

  const availableTags = useMemo(() => {
    return [...tags].sort((a, b) =>
      a.label.localeCompare(b.label, undefined, { sensitivity: "base" }),
    );
  }, [tags]);

  const filteredNotes = useMemo(() => {
    const sorted = [...notes].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
    if (filterTagIds.length === 0) return sorted;
    return sorted.filter((note) =>
      filterTagIds.every((tagId) => note.tagIds.includes(tagId)),
    );
  }, [notes, filterTagIds]);

  const resetDraft = () => {
    setDraft(createEmptyDraft());
    setIsEditing(false);
  };

  const toggleFilter = (tagId: string) => {
    setFilterTagIds((current) =>
      current.includes(tagId) ? current.filter((id) => id !== tagId) : [...current, tagId],
    );
  };

  const upsertTag = (label: string) => {
    const normalized = label.trim().replace(/\s+/g, " ");
    if (!normalized) return;

    const slug = normalized.toLowerCase();
    const existing = tags.find((tag) => tag.slug === slug);
    if (existing) return existing.id;

    const newTag: Tag = {
      id: createId(),
      label: normalized,
      slug,
    };
    setTags((current) => [...current, newTag]);
    return newTag.id;
  };

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.title.trim() && !draft.content.trim()) {
      return;
    }

    const now = new Date().toISOString();
    const tagIds = Array.from(new Set(draft.tagIds));

    if (isEditing && draft.id) {
      setNotes((current) =>
        current.map((note) =>
          note.id === draft.id
            ? {
                ...note,
                title: draft.title.trim(),
                content: draft.content.trim(),
                tagIds,
                updatedAt: now,
              }
            : note,
        ),
      );
    } else {
      const newNote: Note = {
        id: createId(),
        title: draft.title.trim(),
        content: draft.content.trim(),
        tagIds,
        createdAt: now,
        updatedAt: now,
      };
      setNotes((current) => [newNote, ...current]);
    }

    resetDraft();
  };

  const startEdit = (note: Note) => {
    setDraft({
      id: note.id,
      title: note.title,
      content: note.content,
      tagIds: note.tagIds,
    });
    setIsEditing(true);
  };

  const deleteNote = (id: string) => {
    setNotes((current) => current.filter((note) => note.id !== id));
    if (draft.id === id) {
      resetDraft();
    }
  };

  const removeTag = (id: string) => {
    setTags((current) => current.filter((tag) => tag.id !== id));
    setNotes((current) =>
      current.map((note) => ({
        ...note,
        tagIds: note.tagIds.filter((tagId) => tagId !== id),
      })),
    );
    setFilterTagIds((current) => current.filter((tagId) => tagId !== id));
    if (draft.tagIds.includes(id)) {
      setDraft((current) => ({
        ...current,
        tagIds: current.tagIds.filter((tagId) => tagId !== id),
      }));
    }
  };

  const attachTagToDraft = (tagId: string) => {
    setDraft((current) => {
      const tagIds = current.tagIds.includes(tagId)
        ? current.tagIds.filter((id) => id !== tagId)
        : [...current.tagIds, tagId];
      return {
        ...current,
        tagIds,
      };
    });
  };

  const handleCreateTag = (value: string) => {
    const tagId = upsertTag(value);
    if (tagId && !draft.tagIds.includes(tagId)) {
      setDraft((current) => ({
        ...current,
        tagIds: [...current.tagIds, tagId],
      }));
    }
  };

  const draftTitleLength = draft.title.trim().length;
  const draftContentLength = draft.content.trim().length;
  const allowSubmit = draftTitleLength > 0 || draftContentLength > 0;

  return (
    <div className="flex min-h-screen w-full justify-center bg-slate-100 px-4 py-8 text-slate-900">
      <main className="flex w-full max-w-xl flex-col gap-6">
        <header className="flex flex-col gap-2">
          <span className="text-sm font-medium uppercase tracking-[0.3em] text-slate-500">
            Pocket Notes
          </span>
          <h1 className="text-3xl font-semibold text-slate-900">Mobile Notes with Tags</h1>
          <p className="text-sm text-slate-500">
            Capture thoughts quickly, organize with tags, and stay focused on the go.
          </p>
        </header>

        <section className="rounded-3xl bg-white p-5 shadow-sm shadow-slate-200">
          <form className="flex flex-col gap-4" onSubmit={onSubmit}>
            <div className="flex flex-col gap-2">
              <label htmlFor="title" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Title
              </label>
              <input
                id="title"
                value={draft.title}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
                placeholder="Meeting notes, journaling prompt, grocery list…"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-900 outline-none ring-0 transition focus:border-transparent focus:bg-white focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="content" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Details
              </label>
              <textarea
                id="content"
                value={draft.content}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    content: event.target.value,
                  }))
                }
                placeholder="Tap to start writing…"
                rows={5}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-900 outline-none ring-0 transition focus:border-transparent focus:bg-white focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Tags
                </span>
                <span className="text-xs text-slate-400">Tap to toggle</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {availableTags.length === 0 ? (
                  <span className="text-sm text-slate-400">
                    Create a tag below to get started.
                  </span>
                ) : (
                  availableTags.map((tag) => {
                    const isActive = draft.tagIds.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => attachTagToDraft(tag.id)}
                        className={`rounded-full border px-3 py-1 text-sm transition ${
                          isActive
                            ? "border-transparent bg-slate-900 text-white shadow-sm shadow-slate-300"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                        }`}
                      >
                        #{tag.label}
                      </button>
                    );
                  })
                )}
              </div>
              <div className="flex gap-2">
                <input
                  ref={tagInputRef}
                  name="tag"
                  placeholder="Add a tag (e.g. work)"
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      handleCreateTag(event.currentTarget.value);
                      event.currentTarget.value = "";
                    }
                  }}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-900 outline-none transition focus:border-transparent focus:bg-white focus:ring-2 focus:ring-slate-900/10"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!tagInputRef.current) return;
                    handleCreateTag(tagInputRef.current.value);
                    tagInputRef.current.value = "";
                  }}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.98]"
                >
                  Add
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-slate-400">
                {isEditing ? "Editing existing note" : "Creating new note"}
              </div>
              <div className="flex gap-2">
                {isEditing && (
                  <button
                    type="button"
                    onClick={resetDraft}
                    className="rounded-xl border border-transparent bg-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-300 active:scale-[0.98]"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={!allowSubmit}
                  className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:bg-emerald-300 active:scale-[0.98]"
                >
                  {isEditing ? "Update note" : "Save note"}
                </button>
              </div>
            </div>
          </form>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Filter by tag
          </h2>
          <div className="flex flex-wrap gap-2">
            {availableTags.length === 0 ? (
              <span className="text-sm text-slate-400">Your tags will appear here.</span>
            ) : (
              availableTags.map((tag) => {
                const isActive = filterTagIds.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleFilter(tag.id)}
                    className={`rounded-full border px-3 py-1 text-sm transition ${
                      isActive
                        ? "border-transparent bg-emerald-500 text-white shadow-sm shadow-emerald-200"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    #{tag.label}
                  </button>
                );
              })
            )}
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Notes
            </h2>
            <span className="text-xs text-slate-400">
              {filteredNotes.length} {filteredNotes.length === 1 ? "note" : "notes"}
            </span>
          </div>
          <div className="flex flex-col gap-3 pb-20">
            {filteredNotes.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-500">
                No notes yet. Create one above and keep everything within thumb reach.
              </div>
            ) : (
              filteredNotes.map((note) => (
                <article
                  key={note.id}
                  className="flex flex-col gap-3 rounded-3xl bg-white p-5 shadow-sm shadow-slate-200"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <h3 className="text-lg font-semibold text-slate-900">
                        {note.title || "Untitled note"}
                      </h3>
                      <time className="text-xs uppercase tracking-wide text-slate-400">
                        {formatRelativeTime(note.updatedAt)}
                      </time>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(note)}
                        className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-200"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNote(note.id)}
                        className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-600 transition hover:bg-red-200"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  {note.content && (
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                      {note.content}
                    </p>
                  )}
                  {note.tagIds.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {note.tagIds
                        .map((id) => tags.find((tag) => tag.id === id))
                        .filter((tag): tag is Tag => Boolean(tag))
                        .map((tag) => (
                          <span
                            key={tag.id}
                            className="rounded-full bg-slate-900/5 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500"
                          >
                            #{tag.label}
                          </span>
                        ))}
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        </section>

        {availableTags.length > 0 && (
          <section className="mb-6 flex flex-col gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Manage tags
            </h2>
            <div className="flex flex-wrap gap-2">
              {availableTags.map((tag) => (
                <div
                  key={tag.id}
                  className="flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm text-slate-600 shadow-sm shadow-slate-200"
                >
                  <span>#{tag.label}</span>
                  <button
                    type="button"
                    onClick={() => removeTag(tag.id)}
                    className="text-xs font-semibold uppercase tracking-wide text-red-500"
                  >
                    remove
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function formatRelativeTime(dateISO: string) {
  const date = new Date(dateISO);
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diff < minute) {
    return "Just now";
  }
  if (diff < hour) {
    const value = Math.floor(diff / minute);
    return `${value} min${value === 1 ? "" : "s"} ago`;
  }
  if (diff < day) {
    const value = Math.floor(diff / hour);
    return `${value} hour${value === 1 ? "" : "s"} ago`;
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
