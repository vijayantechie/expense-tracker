import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main
      className="flex min-h-screen flex-col items-center justify-start gap-6 px-4 py-8 sm:justify-center sm:py-10"
      style={{
        backgroundColor: "#f6f5fa",
        backgroundImage: "radial-gradient(lab(24 54.13 -49.44 / 0.10) 1px, transparent 1px)",
        backgroundSize: "22px 22px",
      }}
    >
      <Logo />
      <div className="w-full max-w-[440px] rounded-2xl border border-neutral-200/70 bg-white p-5 shadow-xl shadow-purple-950/5 sm:p-9">
        {children}
      </div>
      <p className="text-xs text-neutral-500">© {new Date().getFullYear()} Expense Tracker</p>
    </main>
  );
}
