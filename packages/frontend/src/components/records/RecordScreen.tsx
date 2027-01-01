import type { ReactNode } from "react";

/** Page for one record: a phone column, or a centred column beside the desktop menu. */
export function RecordScreen({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-md bg-surface lg:max-w-none lg:pt-16 lg:pl-18">
      <div className="lg:mx-auto lg:max-w-270 lg:px-8 lg:pt-6 lg:pb-16">
        {children}
      </div>
    </main>
  );
}
