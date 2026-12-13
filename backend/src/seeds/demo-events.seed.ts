import { environment } from "../config/env.config.js";
import { db, databasePool } from "../db/index.js";
import { events, type NewEvent } from "../db/schema/events.schema.js";
import { AppError } from "../utils/app-error.util.js";

const createDemoEvents = (now: Date): NewEvent[] => {
  const startsAtInDays = (days: number): Date =>
    new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  const eventDetails: Array<
    [name: string, city: string, category: string, ticketPrice: string, availableSeats: number]
  > = [
    ["Mumbai Monsoon Raga", "Mumbai", "concert", "799.00", 120],
    ["Doomsday: Bengaluru Metal Night", "Bengaluru", "concert", "1299.00", 0],
    ["Dilli Indie Sessions", "New Delhi", "concert", "599.00", 180],
    ["Pink City Folk Under the Stars", "Jaipur", "concert", "499.00", 90],
    ["Deccan Food and Music Carnival", "Hyderabad", "concert", "350.00", 240],
    ["Marina Lights Live", "Chennai", "concert", "899.00", 160],
    ["Kolkata Adda Poetry Evening", "Kolkata", "theatre", "250.00", 70],
    ["Pune Short Film Showcase", "Pune", "theatre", "0.00", 80],
    ["Ahmedabad Garba Nights", "Ahmedabad", "concert", "650.00", 500],
    ["Awadh Classical Mehfil", "Lucknow", "concert", "450.00", 100],
    ["Indore Street Food Stories", "Indore", "conference", "299.00", 110],
    ["Kochi Backwater Jazz Sessions", "Kochi", "concert", "750.00", 95],
    ["Chandigarh Open Air Theatre", "Chandigarh", "theatre", "400.00", 130],
    ["Brahmaputra Folk Festival", "Guwahati", "concert", "550.00", 220],
    ["Odisha Odissi: A New Story", "Bhubaneswar", "theatre", "500.00", 75],
    ["Nagpur Orange City Run", "Nagpur", "sports", "199.00", 1000],
    ["Goa Sundowner Sessions", "Panaji", "concert", "999.00", 300],
    ["Varanasi Ganga Aarti Photo Walk", "Varanasi", "conference", "150.00", 40],
    ["Mysuru Dasara Dance Showcase", "Mysuru", "theatre", "350.00", 120],
    ["Surat Diamond City Design Fair", "Surat", "conference", "0.00", 250],
    ["Amritsar Punjab Folk Live", "Amritsar", "concert", "499.00", 180],
    ["Bhopal Lakeside Theatre Weekend", "Bhopal", "theatre", "300.00", 65],
    ["Patna Ganga Half Marathon", "Patna", "sports", "249.00", 800],
    ["Ranchi Plateau Football Cup", "Ranchi", "sports", "399.00", 500],
    ["Thiruvananthapuram Kathakali Night", "Thiruvananthapuram", "theatre", "450.00", 90],
    ["Dehradun Himalayan Trail Meet", "Dehradun", "sports", "299.00", 350],
    ["Shimla Mountain Film Weekend", "Shimla", "theatre", "399.00", 100],
    ["Vizag Coastline Cycling Day", "Visakhapatnam", "sports", "199.00", 600],
    ["Nashik Vineyard Folk Evening", "Nashik", "concert", "699.00", 140],
    ["Vadodara Garba Workshop", "Vadodara", "conference", "299.00", 100],
    ["Jodhpur Blue City Storytelling", "Jodhpur", "theatre", "350.00", 70],
    ["Udaipur Mewar Classical Concert", "Udaipur", "concert", "850.00", 130],
    ["Madurai Temple City Theatre", "Madurai", "theatre", "250.00", 80],
    ["Coimbatore Makers Meetup", "Coimbatore", "conference", "0.00", 160],
    ["Mangaluru Coastal Food Fest", "Mangaluru", "concert", "450.00", 200],
    ["Thane Lakeside Open Mic", "Thane", "concert", "199.00", 55],
    ["Noida Startup and Product Day", "Noida", "conference", "599.00", 300],
    ["Gurugram Night Run", "Gurugram", "sports", "249.00", 900],
    ["Prayagraj Hindi Poetry Sabha", "Prayagraj", "theatre", "150.00", 90],
    ["Kanpur Ganga Football Derby", "Kanpur", "sports", "350.00", 700],
    ["Raipur Chhattisgarhi Folk Night", "Raipur", "concert", "299.00", 130],
    ["Jabalpur Narmada Music Evening", "Jabalpur", "concert", "400.00", 110],
    ["Srinagar Valley Sufi Sessions", "Srinagar", "concert", "650.00", 150],
    ["Jammu Dogri Theatre Showcase", "Jammu", "theatre", "300.00", 80],
    ["Shillong Hillside Indie Festival", "Shillong", "concert", "499.00", 200],
    ["Imphal Lai Haraoba Dance Night", "Imphal", "theatre", "250.00", 75],
    ["Aizawl Mizo Music Circle", "Aizawl", "concert", "300.00", 100],
    ["Kohima Hornbill Story Stage", "Kohima", "theatre", "350.00", 90],
    ["Gangtok Mountain Film Meetup", "Gangtok", "conference", "0.00", 120],
    ["Agra Heritage Run", "Agra", "sports", "199.00", 750],
    ["Gwalior Tansen Tribute Concert", "Gwalior", "concert", "550.00", 140],
    ["Tiruchirappalli Tamil Stage Week", "Tiruchirappalli", "theatre", "275.00", 100],
    ["Kozhikode Malabar Book Gathering", "Kozhikode", "conference", "199.00", 180],
    ["Belagavi Kannada Playhouse Night", "Belagavi", "theatre", "225.00", 85],
  ];

  return eventDetails.map(([name, city, category, ticketPrice, availableSeats], index) => ({
    eventCode: `DEMO-IN-${String(index + 1).padStart(3, "0")}`,
    name,
    venue: `Event Grounds, ${city}`,
    category,
    startsAt: startsAtInDays(7 + index * 2),
    ticketPrice,
    availableSeats,
  }));
};

export const seedDemoEvents = async (): Promise<{ created: number; skipped: number }> => {
  if (environment.NODE_ENV === "production") {
    throw new AppError(403, "DEMO_SEED_DISABLED", "Demo events cannot be seeded in production.");
  }

  const demoEvents = createDemoEvents(new Date());
  const inserted = await db
    .insert(events)
    .values(demoEvents)
    .onConflictDoNothing()
    .returning({ id: events.id });

  return { created: inserted.length, skipped: demoEvents.length - inserted.length };
};

const runSeed = async (): Promise<void> => {
  const result = await seedDemoEvents();
  console.info(
    `Demo event seed complete: ${result.created} created, ${result.skipped} already present.`,
  );
};

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    await runSeed();
  } catch (error) {
    console.error(
      error instanceof AppError ? `${error.code}: ${error.message}` : "Demo event seed failed.",
    );
    process.exitCode = 1;
  } finally {
    await databasePool.end();
  }
}
