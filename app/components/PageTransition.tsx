'use client';

import { motion, useReducedMotion } from 'framer-motion';

export default function PageTransition({
    children,
}: {
    children: React.ReactNode;
}) {
    const reduceMotion = useReducedMotion();
    return (
        <motion.div
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0.98, y: 0 }}
            transition={{
                duration: reduceMotion ? 0 : 0.15,
            }}
        >
            {children}
        </motion.div>
    );
}
