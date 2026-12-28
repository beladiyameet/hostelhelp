"use client";

import Image from "next/image";
import { useId, useState, type KeyboardEvent } from "react";
import { Compass, GitCompareArrows, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";

const STAGES = [
  {
    label: "Discover",
    icon: Compass,
    heading: "Narrow your search",
    description: "Choose a city, stay type and budget before browsing listings.",
  },
  {
    label: "Compare",
    icon: GitCompareArrows,
    heading: "See what the rent includes",
    description: "Check amenities and room types side by side before making a shortlist.",
  },
  {
    label: "Connect",
    icon: MessageSquare,
    heading: "Ask the owner about a stay",
    description: "Use an inquiry to confirm availability and arrange a visit.",
  },
] as const;

const DEMO_STAYS = [
  {
    name: "Study House",
    image: "/images/property-pg.jpg",
    rent: "₹6,500",
    room: "Twin room",
    amenity: "Wi-Fi",
  },
  {
    name: "Campus Rooms",
    image: "/images/property-private.jpg",
    rent: "₹7,500",
    room: "Private room",
    amenity: "Meals",
  },
] as const;

function DiscoverPreview() {
  return (
    <div className="min-w-0 space-y-2.5">
      <ul aria-label="Example search filters" className="flex flex-wrap gap-1.5">
        {["Surat", "PG accommodation", "Up to ₹8,000"].map((filter) => (
          <li key={filter} className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
            {filter}
          </li>
        ))}
      </ul>
      <ul aria-label="Fictional search results" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {DEMO_STAYS.map(({ name, image, rent, room }) => (
          <li key={name} className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-2 lg:block lg:p-0">
            <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-lg bg-muted lg:aspect-[3/1] lg:h-auto lg:w-full lg:rounded-b-none lg:rounded-t-xl">
              <Image src={image} alt="" fill sizes="(min-width: 1280px) 360px, (min-width: 1024px) 28vw, 64px" className="object-cover" />
            </div>
            <div className="min-w-0 lg:px-3 lg:py-2">
              <p className="text-sm font-semibold text-foreground">{name}</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                <span className="font-semibold text-primary">{rent}/mo</span> · {room}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ComparePreview() {
  const rows = [
    { label: "Monthly rent", values: DEMO_STAYS.map((stay) => stay.rent) },
    { label: "Room type", values: DEMO_STAYS.map((stay) => stay.room) },
    { label: "Listed amenity", values: DEMO_STAYS.map((stay) => stay.amenity) },
  ];

  return (
    <div className="min-w-0 rounded-xl border border-border bg-card">
      <table className="w-full table-fixed text-left text-xs leading-relaxed sm:text-sm">
        <caption className="sr-only">Comparison of two fictional stays</caption>
        <thead className="bg-secondary/70 text-secondary-foreground">
          <tr>
            <th scope="col" className="w-[30%] rounded-tl-xl px-2 py-2 font-medium sm:px-3">Details</th>
            {DEMO_STAYS.map(({ name }) => (
              <th key={name} scope="col" className="wrap-anywhere px-2 py-2 font-semibold last:rounded-tr-xl sm:px-3">{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, values }) => (
            <tr key={label} className="border-t border-border first:bg-info/50">
              <th scope="row" className="px-2 py-2 font-medium text-muted-foreground sm:px-3">{label}</th>
              {values.map((value, index) => (
                <td key={DEMO_STAYS[index].name} className="wrap-anywhere px-2 py-2 font-semibold text-foreground sm:px-3">{value}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ConnectPreview() {
  return (
    <ol aria-label="Fictional conversation" className="grid min-w-0 gap-3 rounded-xl border border-border bg-card p-2.5 sm:p-3">
      <li className="hh-home-chat-bubble max-w-[92%] justify-self-end rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-primary-foreground">
        <p className="text-xs font-semibold">Seeker</p>
        <p className="mt-0.5 text-sm leading-snug">Is a twin room available next month?</p>
      </li>
      <li className="hh-home-chat-bubble max-w-[92%] justify-self-start rounded-2xl rounded-bl-sm bg-secondary px-3 py-2 text-secondary-foreground">
        <p className="text-xs font-semibold">Property owner</p>
        <p className="mt-0.5 text-sm leading-snug">Yes. Would you like to arrange a visit?</p>
      </li>
    </ol>
  );
}

const PREVIEWS = [DiscoverPreview, ComparePreview, ConnectPreview] as const;

export function HomeDiscoveryWalkthrough() {
  const id = useId();
  const [active, setActive] = useState(0);
  const tabId = (index: number) => id + "-stage-" + index;
  const panelId = (index: number) => id + "-example-" + index;

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case "ArrowLeft": next = (index - 1 + STAGES.length) % STAGES.length; break;
      case "ArrowRight": next = (index + 1) % STAGES.length; break;
      case "Home": next = 0; break;
      case "End": next = STAGES.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setActive(next);
    document.getElementById(tabId(next))?.focus();
  }

  return (
    <div data-hh-reveal className="hh-home-walkthrough mt-6 min-w-0 rounded-2xl border border-border bg-card p-3.5 sm:p-5">
      <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
        Illustrative example. These stays and messages are fictional.
      </p>
      <div role="tablist" aria-label="Accommodation walkthrough" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1 sm:gap-2">
        {STAGES.map(({ label, icon: Icon }, index) => (
          <button
            key={label}
            id={tabId(index)}
            type="button"
            role="tab"
            aria-selected={active === index}
            aria-controls={panelId(index)}
            tabIndex={active === index ? 0 : -1}
            onClick={() => setActive(index)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-1 rounded-lg px-1 text-xs font-semibold focus-visible:hh-keyboard-focus sm:gap-2 sm:px-3 sm:text-sm",
              active === index ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-card",
            )}
          >
            <Icon size={16} aria-hidden="true" className="hidden shrink-0 sm:block" />
            {label}
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-1">
        {STAGES.map(({ label, heading, description }, index) => {
          const Preview = PREVIEWS[index];
          return (
            <div
              key={label}
              id={panelId(index)}
              role="tabpanel"
              aria-labelledby={tabId(index)}
              aria-hidden={active === index ? undefined : true}
              inert={active !== index}
              tabIndex={active === index ? 0 : -1}
              data-hh-active={active === index}
              className={cn(
                "col-start-1 row-start-1 grid min-w-0 content-start gap-3 rounded-xl border border-border bg-background p-3.5 focus-visible:hh-keyboard-focus md:grid-cols-[minmax(0,2fr)_minmax(0,5fr)] md:content-center md:items-center md:gap-5 md:p-5",
                active !== index && "invisible",
              )}
            >
              <div className="min-w-0">
                <h3 className="text-base leading-tight font-semibold text-foreground sm:text-lg">{heading}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </div>
              <Preview />
            </div>
          );
        })}
      </div>
    </div>
  );
}
