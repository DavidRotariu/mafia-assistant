"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ClipboardPaste, GripVertical, Users, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode, type SubmitEvent } from "react";
import { SetupShell } from "@/components/setup/SetupShell";
import { Button } from "@/components/ui/Button";
import { ConfirmSheet, Sheet } from "@/components/ui/Sheet";
import { MAX_PLAYERS, MIN_PLAYERS } from "@/lib/data/counts";
import { createPlayers, parseNames, renumber, reorderSeats } from "@/lib/game/setup";
import type { Player } from "@/lib/game/types";
import { useGameStore } from "@/store/game";

export default function PlayersPage() {
  const router = useRouter();
  const { game, apply, lastNames, setLastNames, groups, deleteGroup } = useGameStore();
  const [pasting, setPasting] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const players = game?.players ?? [];
  const n = players.length;
  const [name, setName] = useState("");
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const setPlayers = (fn: (ps: Player[]) => Player[]) => apply((g) => ({ ...g, players: fn(g.players) }));

  const add = (e: SubmitEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setPlayers((ps) => renumber([...ps, ...createPlayers([trimmed])]));
    setName("");
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    setPlayers((ps) =>
      reorderSeats(
        ps,
        ps.findIndex((p) => p.id === active.id),
        ps.findIndex((p) => p.id === over.id),
      ),
    );
  };

  const next = () => {
    setLastNames(players.map((p) => p.name));
    router.push("/setup/roles");
  };

  return (
    <SetupShell
      step={1}
      title="Players"
      back="/"
      footer={
        <>
          {n < MIN_PLAYERS && (
            <p className="text-center text-sm text-muted">
              Add at least {MIN_PLAYERS} players ({n}/{MIN_PLAYERS})
            </p>
          )}
          {n > MAX_PLAYERS && (
            <p className="text-center text-sm text-evil">
              The role table goes up to {MAX_PLAYERS} players. Remove {n - MAX_PLAYERS}.
            </p>
          )}
          <Button onClick={next} disabled={n < MIN_PLAYERS || n > MAX_PLAYERS}>
            Continue
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-muted">
        Add players in the order they sit, going clockwise around the circle. Drag <GripVertical aria-hidden className="inline size-4 align-[-0.15em]" /> to change seats.
      </p>

      <form onSubmit={add} className="mb-4 flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Player name"
          aria-label="Player name"
          autoCapitalize="words"
          enterKeyHint="done"
          className="min-h-12 min-w-0 flex-1 rounded-lg border border-line bg-card px-3 text-base outline-none focus:border-good"
        />
        <Button type="submit" className="w-auto! px-5">
          Add
        </Button>
      </form>

      <div className="mb-4 flex flex-wrap gap-2">
        <QuickButton onClick={() => setPasting(true)}>
          <ClipboardPaste aria-hidden className="size-4" /> Paste list
        </QuickButton>
        {n === 0 && lastNames.length > 0 && (
          <QuickButton onClick={() => setPlayers(() => createPlayers(lastNames))}>
            Use last players ({lastNames.length})
          </QuickButton>
        )}
      </div>

      {groups.length > 0 && (
        <section className="mb-4">
          <h2 className="mb-1 text-xs font-black tracking-wider text-muted uppercase">Saved groups</h2>
          <ul className="flex flex-wrap gap-2">
            {groups.map((g) => (
              <li key={g.name} className="flex items-center rounded-full border border-line bg-card">
                <button
                  onClick={() => setPlayers(() => createPlayers(g.names))}
                  className="flex min-h-11 items-center gap-1.5 pr-1 pl-4 font-bold"
                >
                  <Users aria-hidden className="size-4 text-good" />
                  {g.name} <span className="font-normal text-muted">· {g.names.length}</span>
                </button>
                <button
                  onClick={() => setDeleting(g.name)}
                  aria-label={`Delete group ${g.name}`}
                  className="grid size-11 place-items-center text-muted"
                >
                  <X aria-hidden className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={players.map((p) => p.id)} strategy={verticalListSortingStrategy}>
          <ol className="space-y-2">
            {players.map((p) => (
              <Row
                key={p.id}
                player={p}
                onRename={(v) => setPlayers((ps) => ps.map((x) => (x.id === p.id ? { ...x, name: v } : x)))}
                onRemove={() => setPlayers((ps) => renumber(ps.filter((x) => x.id !== p.id)))}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>

      <ConfirmSheet
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title={`Delete the group "${deleting ?? ""}"?`}
        confirmLabel="Delete group"
        danger
        onConfirm={() => deleting && deleteGroup(deleting)}
      >
        <p>The players in this game stay as they are.</p>
      </ConfirmSheet>

      <PasteSheet
        open={pasting}
        onClose={() => setPasting(false)}
        onAdd={(names) => {
          setPlayers((ps) => renumber([...ps, ...createPlayers(names)]));
          setPasting(false);
        }}
      />

      {n > 15 && n <= MAX_PLAYERS && (
        <p className="mt-4 text-sm text-muted">
          With 16–20 players the table for 15 is used, and the extra players get Cetățeni roles.
        </p>
      )}
    </SetupShell>
  );
}

function Row({ player, onRename, onRemove }: { player: Player; onRename: (v: string) => void; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: player.id,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center rounded-lg border border-line bg-card ${isDragging ? "relative z-10 shadow-lg" : ""}`}
    >
      <button
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Move ${player.name}`}
        className="grid size-11 shrink-0 cursor-grab touch-none place-items-center text-xl text-muted"
      >
        <GripVertical aria-hidden className="inline size-5 align-[-0.15em]" />
      </button>
      <span className="w-6 shrink-0 text-center text-sm font-black text-muted">{player.seat + 1}</span>
      {/* Edit in place; keyed by name so Undo resets the field. */}
      <input
        key={player.name}
        defaultValue={player.name}
        aria-label={`Name of player ${player.seat + 1}`}
        enterKeyHint="done"
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        onBlur={(e) => {
          const v = e.target.value.trim();
          if (v && v !== player.name) onRename(v);
          else e.target.value = player.name;
        }}
        className="min-h-11 min-w-0 flex-1 bg-transparent px-2 text-base font-bold outline-none focus:bg-good-tint"
      />
      <button
        onClick={onRemove}
        aria-label={`Remove ${player.name}`}
        className="grid size-11 shrink-0 place-items-center text-2xl text-muted"
      >
        ×
      </button>
    </li>
  );
}

function QuickButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className="flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-card px-4 text-sm font-bold">
      {children}
    </button>
  );
}

/** Paste a list (e.g. from WhatsApp): one name per line or comma-separated. Prefilled from the clipboard if allowed. */
function PasteSheet({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (names: string[]) => void }) {
  const [text, setText] = useState("");
  const names = parseNames(text);
  return (
    <Sheet open={open} onClose={onClose} title="Paste a list of names">
      <textarea
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        onFocus={async () => {
          if (text) return;
          try {
            setText((await navigator.clipboard.readText()) ?? "");
          } catch {
            // No clipboard access (http, or refused): the Narrator pastes by hand.
          }
        }}
        rows={6}
        placeholder={"1. Ana\n2. Vlad\n3. Ioana"}
        aria-label="Names"
        className="w-full rounded-lg border border-line bg-card p-3 text-base outline-none focus:border-good"
      />
      <p className="mt-2 mb-3 text-sm text-muted">
        {names.length ? `${names.length}: ${names.join(", ")}` : "One name per line, or separated by commas."}
      </p>
      <Button
        disabled={!names.length}
        onClick={() => {
          onAdd(names);
          setText("");
        }}
      >
        Add {names.length || ""} player{names.length === 1 ? "" : "s"}
      </Button>
    </Sheet>
  );
}
