import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { GlassActionButton } from "@/components/liquid-glass/glass-action-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { bookTickets } from "@/api/bookings";
import { errorMessage } from "@/api/client";
import type { Event } from "@/api/types";
import { formatMoney, multiplyMoney } from "@/lib/format";

export function BookingDialog({
  event,
  open,
  onOpenChange,
}: {
  event: Event;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [quantity, setQuantity] = useState("1");
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (tickets: number) => bookTickets(event.id, tickets),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
      toast.success("Your booking is confirmed");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const count = Number(quantity);
  const maxTickets = Math.min(5, event.availableSeats);
  const valid =
    /^\d+$/.test(quantity) &&
    Number.isSafeInteger(count) &&
    count >= 1 &&
    count <= maxTickets;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md p-7">
        <DialogHeader>
          <DialogTitle className="text-2xl tracking-tight">Reserve your seats</DialogTitle>
          <DialogDescription>
            {event.name} · {event.venue}
          </DialogDescription>
        </DialogHeader>
        <div className="field mt-2">
          <Label htmlFor="tickets">Number of tickets</Label>
          <Input
            id="tickets"
            type="number"
            min="1"
            max={maxTickets}
            step="1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            aria-describedby="ticket-hint"
          />
        </div>
        <p id="ticket-hint" className="text-sm muted">
          {event.availableSeats} seats available · {formatMoney(event.ticketPrice)} each
        </p>
        <div className="divider pt-4 flex justify-between font-semibold">
          <span>Estimated total</span>
          <span>{valid ? formatMoney(multiplyMoney(event.ticketPrice, count)) : "—"}</span>
        </div>
        {!valid && (
          <p role="alert" className="field-error">
            Choose a whole number from 1 to {maxTickets}.
          </p>
        )}
        <GlassActionButton
          size="lg"
          material="tinted"
          className="bg-primary text-white justify-self-start"
          disabled={!valid || mutation.isPending}
          onAction={() => mutation.mutateAsync(count)}
          pendingLabel="Booking…"
          successLabel="Booked"
          errorLabel="Try again"
          resetKey={event.id}
        >
          Book seats
        </GlassActionButton>
        <p className="text-xs muted">Availability and final price are confirmed by the server.</p>
      </DialogContent>
    </Dialog>
  );
}
