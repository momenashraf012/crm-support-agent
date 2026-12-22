import Link from 'next/link';

/** فلتر في الرابط نفسه، فينفع يتبعت لحد أو يتحفظ. */
export function FilterLinks<T extends string>({
  path,
  options,
  selected,
}: {
  path: string;
  options: Record<T, string>;
  selected?: string;
}) {
  const entries: [string, string][] = [
    ['', 'الكل'],
    ...Object.entries<string>(options),
  ];
  return (
    <nav className="filters" aria-label="الحالة">
      {entries.map(([value, label]) => (
        <Link
          key={value}
          href={value ? `${path}?status=${value}` : path}
          aria-current={(selected ?? '') === value ? 'true' : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** قيمة من الرابط، بس لو من القيم المعروفة. */
export function pick<T extends string>(
  options: Record<T, string>,
  value: string | string[] | undefined,
): T | undefined {
  return typeof value === 'string' && Object.hasOwn(options, value)
    ? (value as T)
    : undefined;
}
