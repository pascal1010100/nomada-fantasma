// Parse only a complete, unambiguous single leg. The published qualifier is
// retained verbatim. Any multi-leg, return, named stop or unknown format is
// rendered as its original localized text, never inferred or rewritten.
export function parseSimpleSchedule(schedule: string) {
    const match = schedule.trim().match(/^((?:[01]\d|2[0-3]):[0-5]\d)\s*→\s*((?:[01]\d|2[0-3]):[0-5]\d)(?:\s*(\((?:día siguiente|next day)\)))?$/i);
    return match ? { departure: match[1], arrival: match[2], qualifier: match[3] ?? null } : null;
}
