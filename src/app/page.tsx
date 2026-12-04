import { SampleDayCard } from "./_components/sample-day-card";
import { HomeHero } from "./_components/home-hero";
import { HomeActions } from "./_components/home-actions";

export default function Home() {
  return (
    <main className="min-h-dvh bg-cream">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 md:gap-8 md:py-12">
        <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr] lg:items-stretch">
          <HomeHero />
          <SampleDayCard />
        </div>
        <HomeActions />
      </div>
    </main>
  );
}
