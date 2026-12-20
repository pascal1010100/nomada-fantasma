'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

export default function LocaleShell({ children, navbar, footer, chat }: {
    children: ReactNode; navbar: ReactNode; footer: ReactNode; chat: ReactNode;
}) {
    const pathname = usePathname();
    const internal = /^\/(es|en)\/internal(?:\/|$)/.test(pathname ?? '');
    return (
        <>
            <div className="relative z-0 flex-1">
                {!internal && navbar}
                <main id="main" className="relative z-0">{children}</main>
                {!internal && footer}
            </div>
            {!internal && chat}
        </>
    );
}
