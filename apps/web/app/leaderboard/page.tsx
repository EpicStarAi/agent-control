import Link from "next/link";
import OfficePlay from "@/components/OfficePlay";

export const dynamic = "force-dynamic";

export default function LeaderboardPage() {
  return <main className="min-h-screen bg-[#08090d] px-4 py-6 text-white sm:px-8">
    <div className="mx-auto max-w-5xl">
      <header className="flex items-center justify-between gap-4 border-b border-white/10 pb-5">
        <Link href="/lobby" className="font-black tracking-wide">THE ☠ OFFICE</Link>
        <Link href="/office-play" className="rounded-xl bg-violet-400 px-4 py-2 text-sm font-bold text-slate-950">В игру</Link>
      </header>
      <h1 className="my-8 text-4xl font-black">Таблица лидеров</h1>
      <OfficePlay leaderboardOnly />
    </div>
  </main>;
}
