import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, MapPin, Search, ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { listEvents, type EventFilters } from "@/api/events";
import type { Event } from "@/api/types";
import { BookingDialog } from "@/components/events/BookingDialog";
import { errorMessage } from "@/api/client";
import { formatDate, formatMoney } from "@/lib/format";

const emptyFilters: EventFilters = {
  name: "",
  venue: "",
  category: "",
  fromDate: "",
  toDate: "",
  minPrice: "",
  maxPrice: "",
};
const popularCategories = ["concert", "conference", "sports", "theatre"] as const;

export function EventsPage() {
  const [draft, setDraft] = useState<EventFilters>(emptyFilters);
  const [filters, setFilters] = useState<EventFilters>(emptyFilters);
  const [selected, setSelected] = useState<Event | null>(null);
  const [showSoldOut, setShowSoldOut] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const {
    data: events = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({ queryKey: ["events", filters], queryFn: () => listEvents(filters) });
  function apply(event: React.FormEvent) {
    event.preventDefault();
    const next = { ...draft };
    if (next.fromDate) next.fromDate = new Date(`${next.fromDate}T00:00:00`).toISOString();
    if (next.toDate) next.toDate = new Date(`${next.toDate}T23:59:59.999`).toISOString();
    setFilters(next);
  }
  function clear() {
    setDraft(emptyFilters);
    setFilters(emptyFilters);
  }
  function clearQuickSearch() {
    setDraft((current) => ({ ...current, category: "" }));
    setFilters((current) => ({ ...current, category: "" }));
  }
  function chooseCategory(category: string) {
    const nextCategory = filters.category?.toLowerCase() === category ? "" : category;
    setDraft((current) => ({ ...current, category: nextCategory }));
    setFilters((current) => ({ ...current, category: nextCategory }));
  }
  function field(name: keyof EventFilters, label: string, type = "text", placeholder = "") {
    return (
      <div className="field">
        <Label htmlFor={name}>{label}</Label>
        <Input
          id={name}
          type={type}
          min={name === "minPrice" || name === "maxPrice" ? "0" : undefined}
          step={type === "number" ? ".01" : undefined}
          placeholder={placeholder}
          value={draft[name] ?? ""}
          onChange={(e) => setDraft({ ...draft, [name]: e.target.value })}
        />
      </div>
    );
  }
  const visibleEvents = showSoldOut ? events : events.filter((event) => event.availableSeats > 0);
  return (
    <div className="container py-12 sm:py-18">
      <div className="max-w-3xl">
        <p className="eyebrow">EVENTLINE · DISCOVER</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          Find your next event
        </h1>
      </div>
      <form onSubmit={apply} className="surface mt-5 p-5 sm:p-7" aria-label="Search events">
        <div className="flex items-center gap-2 mb-5">
          <Search size={18} aria-hidden="true" />
          <h2 className="font-semibold">Find an event</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {field("name", "Name", "text", "Search by name")}
          {field("venue", "Venue", "text", "City or venue")}
          {field("category", "Category", "text", "Concert, conference…")}
          {field("fromDate", "From date", "date")}
          {field("toDate", "To date", "date")}
          <div className="grid grid-cols-2 gap-3">
            {field("minPrice", "Min price", "number", "₹")}
            {field("maxPrice", "Max price", "number", "₹")}
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <Button type="submit">
            Apply filters <ArrowRight size={16} aria-hidden="true" />
          </Button>
          <Button type="button" variant="outline" onClick={clear}>
            Clear
          </Button>
        </div>
      </form>
      <section aria-label="Popular searches" className="mt-5 flex items-center justify-start gap-3">
        <div role="group" aria-label="Popular event categories" className="flex flex-wrap gap-2">
          {popularCategories.map((category) => {
            const selectedCategory = filters.category?.toLowerCase() === category;
            const label = category[0].toUpperCase() + category.slice(1);
            return (
              <Button
                key={category}
                type="button"
                variant={selectedCategory ? "default" : "outline"}
                aria-pressed={selectedCategory}
                className="h-10 rounded-full px-5"
                onClick={() => chooseCategory(category)}
              >
                {label}
              </Button>
            );
          })}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Clear quick search"
          title="Clear quick search"
          className="shrink-0"
          onClick={clearQuickSearch}
        >
          <X size={18} aria-hidden="true" />
        </Button>
      </section>
      <div className="mt-10 mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight">Upcoming events</h2>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant={showSoldOut ? "default" : "outline"}
            aria-pressed={showSoldOut}
            onClick={() => setShowSoldOut((current) => !current)}
          >
            {showSoldOut ? "Hide sold-out events" : "Show sold-out events"}
          </Button>
          <span className="text-sm muted">
            {!isLoading && !isError ? `${visibleEvents.length} found` : ""}
          </span>
        </div>
      </div>
      {isLoading && (
        <p role="status" className="page-state">
          Finding events…
        </p>
      )}
      {isError && (
        <div role="alert" className="surface p-6">
          <p>{errorMessage(error)}</p>
          <Button className="mt-3" variant="outline" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      )}
      {!isLoading && !isError && visibleEvents.length === 0 && (
        <div className="surface p-12 text-center">
          <h3 className="text-xl font-semibold">No events found</h3>
          <p className="muted mt-2">Try another search or come back soon.</p>
        </div>
      )}
      <div
        role="region"
        aria-label="Event results"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        {visibleEvents.map((event) => (
          <article
            key={event.id}
            className="surface flex min-h-64 flex-col justify-between gap-6 p-5 sm:p-6"
          >
            <div className="min-w-0">
              <p className="eyebrow break-words">
                {event.category} · {event.eventCode}
              </p>
              <h3 className="mt-2 break-words text-xl font-semibold tracking-tight sm:text-2xl">
                {event.name}
              </h3>
              <div className="mt-4 grid gap-2 text-sm muted">
                <span className="inline-flex items-center gap-2">
                  <CalendarDays size={16} aria-hidden="true" />
                  {formatDate(event.startsAt)}
                </span>
                <span className="inline-flex items-center gap-2">
                  <MapPin size={16} aria-hidden="true" />
                  {event.venue}
                </span>
              </div>
            </div>
            <div className="flex items-end justify-between gap-3 border-t border-border pt-4">
              <div>
                <p className="text-xs muted">From</p>
                <p className="font-semibold text-xl tabular-nums">
                  {formatMoney(event.ticketPrice)}
                </p>
                <p className="text-xs muted">
                  {event.availableSeats === 0 ? "Sold out" : `${event.availableSeats} seats left`}
                </p>
              </div>
              <Button
                disabled={event.availableSeats === 0 || new Date(event.startsAt).getTime() <= now}
                onClick={() => setSelected(event)}
              >
                {event.availableSeats === 0 ? "Sold out" : "Book tickets"}
              </Button>
            </div>
          </article>
        ))}
      </div>
      {selected && (
        <BookingDialog
          event={selected}
          open={!!selected}
          onOpenChange={(open) => {
            if (!open) setSelected(null);
          }}
        />
      )}
    </div>
  );
}
