import Link from "next/link";

export default function PageHeader({ title }: { title: string }) {
  return (
    <header>
      <Link href="/" className="link">← Home</Link>
      <h1 className="mt-2">{title}</h1>
    </header>
  );
}
