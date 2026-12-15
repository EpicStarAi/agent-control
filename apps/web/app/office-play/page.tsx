import Link from "next/link";
import OfficePlay from "@/components/OfficePlay";

export const dynamic = "force-dynamic";

export default function OfficePlayPage() {
  return <main className="min-h-screen bg-[#08090d] px-4 py-7 text-white">
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="rounded-2xl border border-violet-300/20 bg-gradient-to-br from-slate-950 to-violet-950 p-6">
        <Link className="text-sm text-violet-200" href="/lobby">← Лобби</Link>
        <h1 className="mt-3 text-3xl font-black sm:text-5xl">THE ☠ OFFICE</h1>
        <p className="mt-2 text-slate-300">Сезон 01 · Первая компания · Игровой пилот</p>
      </header>
      <OfficePlay />
    </div>
  </main>;
}
