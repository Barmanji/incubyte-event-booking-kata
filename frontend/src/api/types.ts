export type User = {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  createdAt: string;
  updatedAt: string;
};
export type Event = {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: string;
  availableSeats: number;
  createdAt: string;
  updatedAt: string;
};
export type Booking = {
  id: string;
  eventId: string;
  eventCode?: string;
  eventName?: string;
  venue?: string;
  startsAt?: string;
  tickets: number;
  totalPrice: string;
  bookedAt: string;
  status: "CONFIRMED" | "CANCELLED";
  cancelledAt: string | null;
  canCancel?: boolean;
};
export type EventInput = Pick<
  Event,
  "eventCode" | "name" | "venue" | "category" | "startsAt" | "ticketPrice"
>;
export type ApiError = {
  error: {
    code: string;
    message: string;
    requestId?: string;
    details?: { path: string; message: string }[];
  };
};
