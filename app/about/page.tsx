import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Rules & about · Mafia Narator" };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="font-display text-2xl font-black">{title}</h2>
      <div className="space-y-2 leading-relaxed">{children}</div>
    </section>
  );
}

const List = ({ children }: { children: ReactNode }) => <ul className="list-disc space-y-1.5 pl-5">{children}</ul>;

export default function AboutPage() {
  return (
    <div className="mx-auto min-h-dvh max-w-md pb-[max(env(safe-area-inset-bottom),1.5rem)]">
      <PageHeader title="Rules & about" />
      <main className="space-y-8 px-4 py-5">
        <Section title="Win conditions">
          <p>
            <b className="text-good">Buni</b> win when:
          </p>
          <List>
            <li>the Bau-bau dies (at night, voted out, or shot by the Vânător) and no one takes over;</li>
            <li>
              the day ends with no one voted out, exactly 3 players are alive, and the real Primar is one of them and not
              Otrăvit.
            </li>
          </List>
          <p>
            <b className="text-evil">Răii</b> win when:
          </p>
          <List>
            <li>only 2 players are alive (checked after every death, at night too);</li>
            <li>the Martir is voted out and isn&rsquo;t Otrăvit.</li>
          </List>
          <p>
            <b>Omul din umbră:</b> if the Bau-bau dies while 5 or more players were alive just before, and the Omul din
            umbră is alive and not Otrăvit, they become the Bau-bau at once and the game goes on.
          </p>
          <p className="text-sm text-muted">The app suggests a win; the Narrator always confirms it.</p>
        </Section>

        <Section title="Voting">
          <List>
            <li>Each living player may nominate once per day, and each player may be nominated once per day.</li>
            <li>
              Votes are counted clockwise, starting with the player after the nominee and ending with the nominee.
            </li>
            <li>
              A nominee goes on the block with at least half the living players&rsquo; votes (rounded up), and more
              votes than anyone else today.
            </li>
            <li>
              A tie with today&rsquo;s highest count clears the block: nobody is on it, and the next nominee must beat
              that count.
            </li>
            <li>Dead players have one vote for the rest of the game. Once used, it&rsquo;s gone.</li>
            <li>At the end of the day, whoever is on the block is voted out. Only one player can be voted out per day.</li>
          </List>
        </Section>

        <Section title="Install the app">
          <p>Installed, it opens full screen and works with no internet after the first visit.</p>
          <p>
            <b>Android (Chrome):</b> open the app, tap the ⋮ menu, then <i>Install app</i> (or <i>Add to Home screen</i>).
          </p>
          <p>
            <b>iPhone (Safari):</b> open the app, tap the Share button, then <i>Add to Home Screen</i>.
          </p>
          <p>
            <b>Screen stays on:</b> during a game the app keeps the screen awake (Menu → Keep screen on). On iPhone this
            needs iOS 18.4 or later when the app is installed to the home screen; older iOS ignores it, so turn off
            auto-lock in Settings for the game.
          </p>
          <p>
            <b>Updates:</b> when a new version is out, a &ldquo;New version&rdquo; prompt appears. Tap Reload between
            games; it never reloads on its own.
          </p>
        </Section>

        <Section title="Your data">
          <p>
            Everything stays on this phone. The game is saved after every action, so a refresh or a closed tab
            doesn&rsquo;t lose it.
          </p>
        </Section>
      </main>
    </div>
  );
}
