import Image from "next/image";
import Link from "next/link";

type FooterLink = { href: string; label: string };

export default function Footer({
  name,
  location,
  rights,
  links = [],
}: {
  name: string;
  location: string;
  rights: string;
  links?: FooterLink[];
}) {
  return (
    <footer className="bg-navy px-4 py-8 pb-28 text-center text-sm text-white/80 md:pb-8">
      <Image
        src="/images/logo-horizontal.png"
        alt={name}
        width={900}
        height={323}
        className="mx-auto h-auto w-64 md:w-80"
      />
      {links.length > 0 && (
        <nav aria-label="Footer" className="mx-auto mt-5 flex max-w-3xl flex-wrap justify-center gap-x-5 gap-y-2 text-xs">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="text-white/75 transition hover:text-gold">
              {l.label}
            </Link>
          ))}
        </nav>
      )}
      <p className="mt-4">{location}</p>
      <p className="mt-3 text-xs">© {new Date().getFullYear()} {name}. {rights}</p>
    </footer>
  );
}
