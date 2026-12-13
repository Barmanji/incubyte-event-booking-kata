import type { NewEvent } from "../../../src/db/schema/events.schema.js";

const indianNames = [
  "Aarav Sharma",
  "Diya Iyer",
  "Kabir Nair",
  "Ananya Rao",
  "Ishaan Das",
  "Meera Kulkarni",
  "Arjun Patel",
  "Sana Khan",
  "Vivaan Reddy",
  "Aditi Singh",
];
const indianCities = [
  "Mumbai",
  "Delhi",
  "Bengaluru",
  "Chennai",
  "Hyderabad",
  "Pune",
  "Jaipur",
  "Kolkata",
  "Kochi",
  "Ahmedabad",
  "Lucknow",
  "Indore",
];
const categories = ["concert", "conference", "sports", "theatre"];
const eventNames = [
  "Monsoon Raga",
  "Makers Meetup",
  "City Marathon",
  "Open Air Theatre",
  "Indie Sessions",
  "Design Conference",
  "Folk Festival",
  "Film Showcase",
];
const dayMs = 24 * 60 * 60 * 1000;

export interface BenchmarkBookingPlanEntry {
  userIndex: number;
  eventCode: string;
  tickets: number;
  status: "CONFIRMED" | "CANCELLED";
  cancellable: boolean;
}

export const buildBenchmarkUsernames = (): string[] =>
  Array.from(
    { length: 2_000 },
    (_, index) => `loadtest.user.${String(index + 1).padStart(4, "0")}@example.test`,
  );

export const getBenchmarkUserName = (index: number): string =>
  `${indianNames[index % indianNames.length]} ${Math.floor(index / indianNames.length) + 1}`;

export const buildBenchmarkEvents = (now: Date): NewEvent[] => {
  const reserved: Array<Omit<NewEvent, "createdAt" | "updatedAt">> = [
    {
      eventCode: "LOAD-HIGH-INVENTORY",
      name: "India Tour High Inventory Concert",
      venue: "Bandra Kurla Complex, Mumbai",
      category: "concert",
      startsAt: new Date(now.getTime() + 365 * dayMs),
      ticketPrice: "499.00",
      availableSeats: 2_000_000_000,
    },
    {
      eventCode: "LOAD-BOOKING-RACE",
      name: "India Tour Booking Race",
      venue: "Jawaharlal Nehru Stadium, New Delhi",
      category: "sports",
      startsAt: new Date(now.getTime() + 366 * dayMs),
      ticketPrice: "1250.00",
      availableSeats: 100,
    },
    {
      eventCode: "LOAD-MIXED-INVENTORY",
      name: "India Tour Mixed Inventory Festival",
      venue: "Palace Grounds, Bengaluru",
      category: "concert",
      startsAt: new Date(now.getTime() + 367 * dayMs),
      ticketPrice: "750.00",
      availableSeats: 10_000,
    },
    {
      eventCode: "LOAD-CANCELLATION-RACE",
      name: "India Tour Cancellation Race",
      venue: "Sawai Mansingh Stadium, Jaipur",
      category: "sports",
      startsAt: new Date(now.getTime() + 368 * dayMs),
      ticketPrice: "300.00",
      availableSeats: 95,
    },
  ];

  const upcoming = Array.from({ length: 996 }, (_, index): NewEvent => {
    const ordinal = index + 1;
    const city = indianCities[index % indianCities.length]!;
    const eventName = eventNames[index % eventNames.length]!;
    const category = categories[index % categories.length]!;
    const wholePrice = 100 + ((index * 37) % 4_000);
    return {
      eventCode: `LOAD-EVT-${String(ordinal).padStart(4, "0")}`,
      name: `${eventName} in ${city} ${String(ordinal).padStart(4, "0")}`,
      venue: `${city} Convention and Events Centre`,
      category,
      startsAt: new Date(now.getTime() + (14 + ((index * 13) % 300)) * dayMs),
      ticketPrice: `${wholePrice}.00`,
      availableSeats: 10_000,
    };
  });

  const past = Array.from({ length: 100 }, (_, index): NewEvent => {
    const ordinal = index + 1;
    const city = indianCities[index % indianCities.length]!;
    return {
      eventCode: `LOAD-PAST-${String(ordinal).padStart(3, "0")}`,
      name: `Past India Event ${String(ordinal).padStart(3, "0")}`,
      venue: `${city} Cultural Grounds`,
      category: categories[index % categories.length]!,
      startsAt: new Date(now.getTime() - ordinal * dayMs),
      ticketPrice: `${200 + (ordinal % 2_000)}.00`,
      availableSeats: 10_000,
    };
  });

  return [...reserved, ...upcoming, ...past];
};

export const buildBenchmarkBookingPlan = (userCount: number): BenchmarkBookingPlanEntry[] => {
  if (userCount !== 2_000)
    throw new Error("Benchmark fixture contract expects 2,000 regular users.");

  const cancellable = Array.from(
    { length: userCount },
    (_, userIndex): BenchmarkBookingPlanEntry => ({
      userIndex,
      eventCode: userIndex === 0 ? "LOAD-CANCELLATION-RACE" : "LOAD-MIXED-INVENTORY",
      tickets: userIndex === 0 ? 5 : 1,
      status: "CONFIRMED",
      cancellable: true,
    }),
  );

  const history = Array.from({ length: 3_000 }, (_, historyIndex): BenchmarkBookingPlanEntry => ({
    userIndex: historyIndex % userCount,
    eventCode: `LOAD-EVT-${String((historyIndex % 996) + 1).padStart(4, "0")}`,
    tickets: (historyIndex % 4) + 1,
    status: "CANCELLED",
    cancellable: false,
  }));

  return [...cancellable, ...history];
};

export const getBenchmarkCategories = (): string[] => [...categories];

export const multiplyMoney = (price: string, quantity: number): string => {
  const [whole, fraction = ""] = price.split(".");
  const minorUnits =
    (BigInt(whole!) * 100n + BigInt((fraction + "00").slice(0, 2))) * BigInt(quantity);
  return `${minorUnits / 100n}.${String(minorUnits % 100n).padStart(2, "0")}`;
};
