import api from "./client";
import type { Booking } from "./types";

export async function bookTickets(eventId: string, tickets: number) {
  return (await api.post<{ booking: Booking }>(`/events/${eventId}/book`, { tickets })).data
    .booking;
}
export async function listBookings() {
  return (await api.get<{ bookings: Booking[] }>("/bookings/me")).data.bookings;
}
export async function cancelBooking(id: string) {
  return (await api.post<{ booking: Booking }>(`/bookings/${id}/cancel`)).data.booking;
}
