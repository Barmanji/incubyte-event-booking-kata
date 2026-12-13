import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dices } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { addSeats, createEvent, deleteEvent, listEvents, updateEvent } from "@/api/events";
import { errorMessage } from "@/api/client";
import type { Event, EventInput } from "@/api/types";
import { formatDate, formatMoney, toLocalInput } from "@/lib/format";

const eventCategories = ["concert", "conference", "sports", "theatre"] as const;
const popularVenues = [
  "NCPA, Mumbai",
  "Bharat Mandapam, New Delhi",
  "BIEC, Bengaluru",
  "Sawai Mansingh Stadium, Jaipur",
];

function nextLocalMinute() {
  const date = new Date();
  date.setSeconds(0, 0);
  date.setMinutes(date.getMinutes() + 1);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function eventDateTime(date: string, time: string) {
  return new Date(`${date}T${time || nextLocalMinute()}:00`);
}

const eventSchema = z
  .object({
    eventCode: z.string().trim().min(1, "Enter an event code"),
    name: z.string().trim().min(1, "Enter a name"),
    venue: z.string().trim().min(1, "Enter a venue"),
    category: z.string().trim().min(1, "Enter a category"),
    startsOn: z.string().min(1, "Select an event date"),
    startsTime: z.string().optional(),
    ticketPrice: z
      .string()
      .regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter a non-negative price with up to two decimals"),
    availableSeats: z.coerce.number<number>().int().min(1).max(2_147_483_647).optional(),
  })
  .superRefine((values, context) => {
    if (
      values.startsOn &&
      eventDateTime(values.startsOn, values.startsTime ?? "").getTime() <= Date.now()
    ) {
      context.addIssue({
        code: "custom",
        path: ["startsOn"],
        message: "Choose a future date and time",
      });
    }
  });
type FormFields = z.infer<typeof eventSchema>;

function EventForm({ event, close }: { event?: Event; close: () => void }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormFields>({
    resolver: zodResolver(eventSchema),
    defaultValues: event
      ? {
          ...event,
          availableSeats: undefined,
          startsOn: toLocalInput(event.startsAt).slice(0, 10),
          startsTime: toLocalInput(event.startsAt).slice(11),
          ticketPrice: event.ticketPrice,
        }
      : {
          eventCode: "",
          name: "",
          venue: "",
          category: "",
          startsOn: "",
          startsTime: "",
          ticketPrice: "0.00",
          availableSeats: 1,
        },
  });
  const category = watch("category");
  const isPresetCategory = eventCategories.includes(category as (typeof eventCategories)[number]);
  function generateEventCode() {
    const name = getValues("name").trim();
    const categoryValue = getValues("category").trim();
    const basis = name || categoryValue || "EVENT";
    const prefix =
      basis
        .split(/[\s-]+/)[0]
        .normalize("NFKD")
        .replace(/[^a-zA-Z0-9]/g, "")
        .slice(0, 5)
        .toUpperCase() || "EVENT";
    const suffix = globalThis.crypto.randomUUID().replaceAll("-", "").slice(0, 5).toUpperCase();
    setValue("eventCode", `${prefix}-${suffix}`, { shouldDirty: true, shouldValidate: true });
  }
  async function submit(values: FormFields) {
    setError("");
    const input: EventInput = {
      eventCode: values.eventCode,
      name: values.name,
      venue: values.venue,
      category: values.category,
      startsAt: eventDateTime(values.startsOn, values.startsTime ?? "").toISOString(),
      ticketPrice: values.ticketPrice,
    };
    try {
      if (event) await updateEvent(event.id, input);
      else await createEvent({ ...input, availableSeats: values.availableSeats ?? 1 });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      toast.success(event ? "Event updated" : "Event created");
      close();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }
  return (
    <form onSubmit={handleSubmit(submit)} className="grid gap-4" noValidate>
      <div className="field">
        <Label htmlFor="eventCode">Event code</Label>
        <div className="flex gap-2">
          <Input id="eventCode" {...register("eventCode")} aria-invalid={!!errors.eventCode} />
          <Button
            type="button"
            variant="outline"
            aria-label="Generate event code"
            onClick={generateEventCode}
          >
            <Dices size={16} aria-hidden="true" />
            <span className="sr-only">Generate event code</span>
          </Button>
        </div>
        {errors.eventCode && <p className="field-error">{errors.eventCode.message}</p>}
      </div>
      <div className="field">
        <Label htmlFor="name">Name</Label>
        <Input id="name" {...register("name")} aria-invalid={!!errors.name} />
        {errors.name && <p className="field-error">{errors.name.message}</p>}
      </div>
      <div className="field">
        <Label htmlFor="venue">Venue</Label>
        <Input id="venue" {...register("venue")} aria-invalid={!!errors.venue} />
        <div className="flex flex-wrap gap-2" aria-label="Popular venues">
          {popularVenues.map((venue) => (
            <Button
              key={venue}
              type="button"
              variant="outline"
              size="sm"
              className="h-8 rounded-full"
              onClick={() => setValue("venue", venue, { shouldDirty: true, shouldValidate: true })}
            >
              {venue}
            </Button>
          ))}
        </div>
        {errors.venue && <p className="field-error">{errors.venue.message}</p>}
      </div>
      <div className="field">
        <Label htmlFor="category">Category</Label>
        <select
          id="category"
          className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          value={isPresetCategory ? category : "custom"}
          onChange={(change) =>
            setValue("category", change.target.value === "custom" ? "" : change.target.value, {
              shouldDirty: true,
              shouldValidate: true,
            })
          }
        >
          <option value="" disabled>
            Select a category
          </option>
          {eventCategories.map((item) => (
            <option key={item} value={item}>
              {item[0].toUpperCase() + item.slice(1)}
            </option>
          ))}
          <option value="custom">Add a category…</option>
        </select>
        {!isPresetCategory && (
          <Input
            id="customCategory"
            aria-label="Custom category"
            className="mt-2"
            placeholder="Enter a category"
            {...register("category")}
            aria-invalid={!!errors.category}
          />
        )}
        {errors.category && <p className="field-error">{errors.category.message}</p>}
      </div>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <div className="field min-w-0">
          <Label htmlFor="startsOn">Event date</Label>
          <Input
            id="startsOn"
            type="date"
            {...register("startsOn")}
            aria-invalid={!!errors.startsOn}
          />
          {errors.startsOn && <p className="field-error">{errors.startsOn.message}</p>}
        </div>
        <div className="field min-w-0">
          <Label htmlFor="startsTime">Event time</Label>
          <Input
            id="startsTime"
            type="time"
            {...register("startsTime")}
            aria-invalid={!!errors.startsTime}
          />
          <p className="muted text-xs">Leave blank to use the current local time.</p>
        </div>
      </div>
      <div className="field">
        <Label htmlFor="ticketPrice">Ticket price (INR)</Label>
        <Input
          id="ticketPrice"
          type="text"
          {...register("ticketPrice")}
          aria-invalid={!!errors.ticketPrice}
        />
        {errors.ticketPrice && <p className="field-error">{errors.ticketPrice.message}</p>}
      </div>
      {!event && (
        <div className="field">
          <Label htmlFor="availableSeats">Starting seats</Label>
          <Input
            id="availableSeats"
            type="number"
            min="1"
            step="1"
            {...register("availableSeats")}
            aria-invalid={!!errors.availableSeats}
          />
          {errors.availableSeats && <p className="field-error">{errors.availableSeats.message}</p>}
        </div>
      )}
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting} className="h-11">
        {isSubmitting ? "Saving…" : event ? "Save changes" : "Create event"}
      </Button>
    </form>
  );
}

export function AdminPage() {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<{
    kind: "create" | "edit" | "seats" | "delete";
    event?: Event;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [seats, setSeats] = useState("1");
  const [dialogError, setDialogError] = useState("");
  const {
    data: events = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({ queryKey: ["events", "admin"], queryFn: () => listEvents() });
  const mutation = useMutation({
    mutationFn: async () => {
      if (!dialog?.event) throw new Error("No event selected");
      if (dialog.kind === "delete") await deleteEvent(dialog.event.id);
      else await addSeats(dialog.event.id, Number(seats));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      toast.success(dialog?.kind === "delete" ? "Event deleted" : "Seats added");
      setDialog(null);
    },
    onError: (cause) => setDialogError(errorMessage(cause)),
  });
  function open(kind: "create" | "edit" | "seats" | "delete", event?: Event) {
    setDialogError("");
    setSeats("1");
    setDialog({ kind, event });
  }
  const seatCount = Number(seats);
  const validSeats =
    /^\d+$/.test(seats) &&
    Number.isSafeInteger(seatCount) &&
    seatCount > 0 &&
    seatCount <= 2_147_483_647;
  const normalizedSearch = searchQuery.trim().toLocaleLowerCase();
  const filteredEvents = events.filter((event) =>
    [event.name, event.eventCode, event.venue].some((value) =>
      value.toLocaleLowerCase().includes(normalizedSearch),
    ),
  );
  return (
    <div className="container py-12 sm:py-18">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="eyebrow">Administrator</p>
          <h1 className="page-title mt-4">Manage events</h1>
          <p className="muted mt-4">Create events and keep upcoming inventory accurate.</p>
        </div>
        <Button className="h-11" onClick={() => open("create")}>
          Create event
        </Button>
      </div>
      <p className="muted text-xs mt-6">
        This view shows upcoming events. Past events cannot be managed here.
      </p>
      <div className="surface mt-8 overflow-x-auto">
        {isLoading && (
          <p role="status" className="page-state">
            Loading events…
          </p>
        )}
        {isError && (
          <div role="alert" className="p-6">
            {errorMessage(error)}{" "}
            <Button variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        )}
        {!isLoading && !isError && events.length === 0 && (
          <p className="page-state">No upcoming events. Create one to get started.</p>
        )}
        {!isLoading && !isError && events.length > 0 && (
          <div className="border-b border-border p-4">
            <Input
              type="search"
              aria-label="Search managed events"
              placeholder="Search by name, code, or venue"
              value={searchQuery}
              onChange={(change) => setSearchQuery(change.target.value)}
            />
          </div>
        )}
        {!isLoading && !isError && events.length > 0 && filteredEvents.length === 0 && (
          <p role="status" className="p-6 muted">
            No events match that search.
          </p>
        )}
        {filteredEvents.length > 0 && (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-secondary/40">
              <tr>
                <th className="p-4">Event</th>
                <th className="p-4">Starts</th>
                <th className="p-4">Price</th>
                <th className="p-4">Seats</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredEvents.map((event) => (
                <tr key={event.id} className="border-b border-border last:border-0">
                  <td className="p-4 min-w-52">
                    <strong>{event.name}</strong>
                    <span className="block muted text-xs">
                      {event.eventCode} · {event.venue}
                    </span>
                  </td>
                  <td className="p-4 min-w-44">{formatDate(event.startsAt)}</td>
                  <td className="p-4 tabular-nums">{formatMoney(event.ticketPrice)}</td>
                  <td className="p-4 tabular-nums">{event.availableSeats}</td>
                  <td className="p-4 min-w-56">
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => open("edit", event)}>
                        Edit
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => open("seats", event)}>
                        Add seats
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => open("delete", event)}>
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Dialog
        open={!!dialog}
        onOpenChange={(visible) => {
          if (!visible) setDialog(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg p-7">
          <DialogHeader>
            <DialogTitle className="text-2xl">
              {dialog?.kind === "create"
                ? "Create an event"
                : dialog?.kind === "edit"
                  ? "Edit event"
                  : dialog?.kind === "seats"
                    ? "Add seats"
                    : "Delete event?"}
            </DialogTitle>
            <DialogDescription>
              {dialog?.kind === "delete"
                ? `Delete ${dialog.event?.name}? Events with booking history cannot be deleted.`
                : dialog?.kind === "seats"
                  ? `Increase available seats for ${dialog.event?.name}.`
                  : "Complete the event details below."}
            </DialogDescription>
          </DialogHeader>
          {(dialog?.kind === "create" || dialog?.kind === "edit") && (
            <EventForm
              key={dialog.event?.id ?? "new"}
              event={dialog.event}
              close={() => setDialog(null)}
            />
          )}
          {dialog?.kind === "seats" && (
            <div className="grid gap-4">
              <div className="field">
                <Label htmlFor="seats">Seats to add</Label>
                <Input
                  id="seats"
                  type="number"
                  min="1"
                  step="1"
                  value={seats}
                  onChange={(e) => setSeats(e.target.value)}
                />
              </div>
              {!validSeats && (
                <p role="alert" className="field-error">
                  Enter a positive whole number of seats.
                </p>
              )}
              {dialogError && (
                <p role="alert" className="field-error">
                  {dialogError}
                </p>
              )}
              <Button
                disabled={!validSeats || mutation.isPending}
                onClick={() => mutation.mutate()}
              >
                {mutation.isPending ? "Adding…" : "Add seats"}
              </Button>
            </div>
          )}
          {dialog?.kind === "delete" && (
            <div className="grid gap-4">
              {dialogError && (
                <p role="alert" className="field-error">
                  {dialogError}
                </p>
              )}
              <div className="flex justify-end gap-3">
                <Button variant="outline" onClick={() => setDialog(null)}>
                  Keep event
                </Button>
                <Button
                  variant="destructive"
                  disabled={mutation.isPending}
                  onClick={() => mutation.mutate()}
                >
                  {mutation.isPending ? "Deleting…" : "Delete event"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
