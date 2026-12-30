// Editorial order informed by current inquiry patterns and useful entry routes.
// Do not claim measured best-seller or conversion ranking without data.
const featuredOrder = [
    'san-pedro-lanquin-night',
    'catalog-guatemala-sp',
    'san-pedro-antigua',
    'san-pedro-guatemala',
    'catalog-pana-lanquin',
    'catalog-pana-antigua',
    'catalog-antigua-guatemala',
] as const;

const rank = new Map<string, number>(featuredOrder.map((id, index) => [id, index]));

export function prioritizeShuttles<T extends { id: string }>(routes: readonly T[]): T[] {
    // Stable ordering retains the full set of unfeatured routes and never mutates input.
    return [...routes].sort((a, b) => (rank.get(a.id) ?? featuredOrder.length) - (rank.get(b.id) ?? featuredOrder.length));
}
