import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLockup } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata = { title: "Sheet not found | PlanCheck" };

function DrawingSet() {
  return (
    <svg viewBox="0 0 570 508" fill="none" stroke="currentColor" aria-hidden="true" className="w-full font-mono">
      <defs>
        <g id="sheet">
          <rect width="292" height="222" fill="var(--card)" />
          <path d="M10 10H282V212H10ZM10 182H282M212 182V212M254 182V212M212 197H254" />
          <path d="M20 191H101M20 197H65M20 203H82M219 189H245M219 204H236" strokeWidth="2" />
        </g>
      </defs>
      <path d="M23 120V369M315 7V256M245 252V501M537 139V388" strokeDasharray="3 5" opacity=".45" />
      <g transform="matrix(1 -.387 1 .595 23 369)">
        <use href="#sheet" />
        <path d="M38 139H250V61H38ZM38 61L106 26H182L250 61M77 61V139M138 61V139M182 61V139M212 61V139M38 71H250M38 124H138M182 124H250" strokeWidth="3" />
        <path d="M26 146H268M24 157H90M145 157H230M46 71V124M85 71V124M190 71V124M220 71V124" />
      </g>
      <path d="M23 244L315 131L537 263L245 376Z" stroke="var(--primary)" strokeWidth="2" strokeDasharray="8 6" fill="var(--signal)" fillOpacity=".1" />
      <g transform="matrix(1 -.387 1 .595 23 120)">
        <use href="#sheet" />
        <path d="M43 148V42H244V148H165M141 148H43M120 42V91M120 112V148M120 104H158M178 104H244M191 42V104" strokeWidth="5" />
        <path d="M25 29H263M43 19V167M244 19V167M27 148H255M27 42V148M36 36L50 22M237 36L251 22M20 49L34 35M20 155L34 141M141 148V124A24 24 0 0 1 165 148M178 104V84A20 20 0 0 0 158 104M120 91H99A21 21 0 0 0 120 112" />
        <path d="M53 52H111V81H53ZM196 49H236V98H196ZM196 56H236M196 63H236M196 70H236M196 77H236M196 84H236M196 91H236" />
        <circle cx="155" cy="71" r="18" />
      </g>
      <g stroke="none" fontSize="18" fill="currentColor">
        <text x="30" y="62">A-403</text>
        <text x="471" y="459">A-405</text>
      </g>
      <g stroke="var(--primary)">
        <path d="M398 268L456 208H544" />
        <circle cx="398" cy="268" r="4" fill="var(--primary)" />
        <text x="469" y="197" stroke="none" fill="var(--primary)" fontWeight="600" fontSize="21">A-404</text>
      </g>
    </svg>
  );
}

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-svh w-[87%] max-w-[1320px] flex-col">
      <header className="flex h-20 items-center justify-between border-b">
        <Link href="/" aria-label="PlanCheck home"><BrandLockup /></Link>
        <ThemeToggle className="size-10 border-0 bg-transparent shadow-none" />
      </header>
      <main className="grid flex-1 content-center items-center gap-10 py-10 md:grid-cols-2 md:py-16">
        <div data-theme-actions>
          <p className="font-mono text-sm font-semibold text-primary">ERROR 404</p>
          <h1 className="mt-5 text-[clamp(3rem,6.7vw,6.5rem)] leading-none font-medium tracking-[-.06em]">Sheet not<br />found.</h1>
          <p className="mt-6 max-w-sm text-lg text-muted-foreground">We couldn’t find a page at this address. Check the link or return to PlanCheck.</p>
          <Link href="/" className="mt-8 inline-flex items-center gap-4 rounded-md bg-primary px-5 py-3.5 font-medium text-primary-foreground hover:opacity-90">
            <ArrowLeft size={18} aria-hidden /> Back to home
          </Link>
        </div>
        <DrawingSet />
      </main>
    </div>
  );
}
