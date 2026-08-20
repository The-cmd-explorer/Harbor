"use client";

import { usePathname } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import type { Profile } from "@/lib/types";

export default function AppFrame({
  self,
  children,
}: {
  self: Profile;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  // The index route (/app) shows the list; a conversation route shows the thread.
  const onIndex = pathname === "/app";

  return (
    <div className="flex h-dvh overflow-hidden bg-paper">
      <aside
        className={`w-full shrink-0 border-r border-line bg-surface md:flex md:w-[21rem] md:flex-col lg:w-[23rem] ${
          onIndex ? "flex flex-col" : "hidden"
        }`}
      >
        <Sidebar self={self} />
      </aside>

      <main
        className={`min-w-0 flex-1 ${onIndex ? "hidden md:flex" : "flex"} flex-col`}
      >
        {children}
      </main>
    </div>
  );
}
