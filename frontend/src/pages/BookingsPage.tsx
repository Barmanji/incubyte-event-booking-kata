import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, MapPin, Ticket } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cancelBooking, listBookings } from "@/api/bookings";
import { errorMessage } from "@/api/client";
import type { Booking } from "@/api/types";
import { formatDate, formatMoney } from "@/lib/format";

export function BookingsPage() {
  const [selected, setSelected] = useState<Booking | null>(null);
  const queryClient = useQueryClient();
  const {
    data: bookings = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({ queryKey: ["bookings"], queryFn: listBookings });
  const mutation = useMutation({
    mutationFn: cancelBooking,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      toast.success("Booking cancelled. Your seats have been returned.");
      setSelected(null);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  return (
    <div className="container py-12 sm:py-18">
      <p className="eyebrow">Your tickets</p>
      <h1 className="page-title mt-4">My bookings</h1>
      <p className="muted mt-5 text-lg">A record of the experiences you have booked.</p>
      <div className="mt-12 grid gap-4">
        {isLoading && (
          <p role="status" className="page-state">
            Loading your bookings…
          </p>
        )}
        {isError && (
          <div role="alert" className="surface p-6">
            {errorMessage(error)}{" "}
            <Button variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        )}
        {!isLoading && !isError && bookings.length === 0 && (
          <div className="surface p-12 text-center">
            <Ticket className="mx-auto text-primary" aria-hidden="true" />
            <h2 className="mt-4 text-xl font-semibold">No bookings yet</h2>
            <p className="muted mt-2">Your booked events will appear here.</p>
          </div>
        )}
        {bookings.map((booking) => (
          <article
            key={booking.id}
            className="surface p-6 sm:p-7 grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto]"
          >
            <div>
              <p className="eyebrow">
                {booking.eventCode} · {booking.status.toLowerCase()}
              </p>
              <h2 className="text-2xl font-semibold mt-2">{booking.eventName}</h2>
              <div className="flex flex-wrap gap-4 mt-3 text-sm muted">
                <span className="flex items-center gap-2">
                  <CalendarDays size={16} aria-hidden="true" />
                  {booking.startsAt && formatDate(booking.startsAt)}
                </span>
                <span className="flex items-center gap-2">
                  <MapPin size={16} aria-hidden="true" />
                  {booking.venue}
                </span>
              </div>
              <p className="text-xs muted mt-4">
                Booked {formatDate(booking.bookedAt)}
                {booking.cancelledAt ? ` · Cancelled ${formatDate(booking.cancelledAt)}` : ""}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="font-semibold tabular-nums text-xl">
                {formatMoney(booking.totalPrice)}
              </p>
              <p className="muted text-sm">
                {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}
              </p>
              {booking.canCancel && booking.status === "CONFIRMED" && (
                <Button variant="outline" className="mt-4" onClick={() => setSelected(booking)}>
                  Cancel booking
                </Button>
              )}
            </div>
          </article>
        ))}
      </div>
      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this booking?</DialogTitle>
            <DialogDescription>
              Your {selected?.tickets} {selected?.tickets === 1 ? "ticket" : "tickets"} for{" "}
              {selected?.eventName} will be released. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-3 mt-4">
            <Button variant="outline" onClick={() => setSelected(null)}>
              Keep booking
            </Button>
            <Button
              variant="destructive"
              disabled={mutation.isPending}
              onClick={() => selected && mutation.mutate(selected.id)}
            >
              {mutation.isPending ? "Cancelling…" : "Cancel booking"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
