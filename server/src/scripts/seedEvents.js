import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { validateEnvironment } from '../config/env.js';
import Event from '../models/Event.js';
import User from '../models/User.js';
import dns from 'dns';

// Match the API process so Atlas SRV records resolve consistently on local machines.
dns.setServers(['8.8.8.8', '8.8.4.4']);

const eventNames = {
  Music: [
    'Rooftop Acoustic Sessions', 'Indie Pulse Live', 'Sunset Jazz Social',
    'Neon Nights Festival', 'Classical Mornings', 'The Vinyl Exchange',
    'City Beats Showcase', 'Unplugged Under the Stars', 'Folk & Firelight',
    'Electronic Horizons', 'The Songwriter Circle', 'Reggae by the River',
    'Midnight Piano Lounge', 'Rhythm & Roots', 'Weekend Live Jam',
  ],
  Technology: [
    'Future Tech Summit', 'Build with AI Workshop', 'Cloud Native Connect',
    'Cybersecurity Frontiers', 'Design Systems Day', 'Data Science Exchange',
    'Startup Developer Night', 'Product Engineering Forum', 'Open Source India',
    'Robotics in Action', 'The Web Performance Lab', 'Women in Technology Meet',
    'Blockchain Beyond Hype', 'Mobile Makers Conference', 'Green Tech Showcase',
  ],
  Business: [
    'Founders Growth Forum', 'Leadership Lab', 'The Marketing Collective',
    'Finance & Future Planning', 'Small Business Saturday', 'Sales Strategy Summit',
    'Brand Builders Meetup', 'Women in Business Network', 'The Investor Breakfast',
    'People & Culture Exchange', 'Retail Innovation Forum', 'Freelancer Success Day',
    'Business Analytics Briefing', 'Startup Pitch Evening', 'The Creator Economy Forum',
  ],
  Arts: [
    'Contemporary Canvas Walk', 'Theatre in the Park', 'Photography Stories',
    'Clay & Craft Studio', 'Illustration Open House', 'Poetry After Dark',
    'Dance Expressions', 'The Makers Market', 'Cinema Classics Night',
    'Modern Art Conversations', 'Watercolour Weekend', 'Creative Writing Retreat',
    'Sculpture Garden Tour', 'Design & Culture Fair', 'The Art of Printmaking',
  ],
  Sports: [
    'City 5K Run', 'Weekend Cricket Cup', 'Sunrise Yoga Flow',
    'Community Football League', 'Tennis Social Open', 'Cycling Discovery Ride',
    'Basketball 3x3 Challenge', 'Trail Walk Adventure', 'Badminton Doubles Day',
    'Swimming Skills Clinic', 'Table Tennis Tournament', 'Strength & Mobility Camp',
    'Skate Park Showcase', 'Volleyball Beach Day', 'Chess & Strategy Open',
  ],
  Food: [
    'Street Food Safari', 'The Great Dessert Tour', 'Farm-to-Table Dinner',
    'World Curry Festival', 'Coffee & Conversations', 'Artisan Bread Workshop',
    'Sunday Brunch Club', 'Spice Route Tasting', 'Chocolate Making Lab',
    'Food Truck Fiesta', 'Regional Thali Experience', 'Mocktail Mixology Night',
    'Cheese & Charcuterie 101', 'Noodle Bowl Night', 'The Home Chef Table',
  ],
};

const cities = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Pune', 'Chennai'];

async function seedEvents() {
  validateEnvironment();
  await connectDatabase();

  const preferredEmail = process.env.DEMO_ORGANIZER_EMAIL || 'logesh@gmail.com';
  const existingOrganizer = await User.findOne({ email: preferredEmail, role: 'organizer' });
  const organizer = existingOrganizer || await User.findOneAndUpdate(
    { email: 'demo-organizer@eventora.local' },
    {
      $setOnInsert: {
        name: 'EVENTORA Demo Organizer',
        email: 'demo-organizer@eventora.local',
        password: 'EventoraDemoPassword123!',
        role: 'organizer',
        isActive: true,
        emailVerifiedAt: new Date(),
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  const now = new Date();
  const operations = Object.entries(eventNames).flatMap(([category, names]) => names.map((title, index) => {
    const startAt = new Date(now);
    startAt.setUTCDate(startAt.getUTCDate() + 7 + index * 3);
    startAt.setUTCHours(10 + (index % 8), 0, 0, 0);
    const endAt = new Date(startAt.getTime() + 3 * 60 * 60 * 1000);
    const city = cities[index % cities.length];

    return {
      updateOne: {
        filter: { title },
        update: {
          $set: {
            title,
            description: `Join us for ${title}, a welcoming EVENTORA experience for people who love ${category.toLowerCase()}. Reserve your place and meet the community.`,
            category,
            venue: `${city} Convention Hall`,
            address: `${index + 1} Central Avenue, ${city}`,
            city,
            startAt,
            endAt,
            organizer: organizer._id,
            ticketTiers: [
              { name: 'General admission', price: 0, capacity: 120, sold: 0 },
              { name: 'Premium', price: 0, capacity: 40, sold: 0 },
            ],
            status: 'published',
            bookingOpensAt: now,
            bookingClosesAt: new Date(startAt.getTime() - 60 * 60 * 1000),
            refundPolicy: 'Full refund available up to 48 hours before the event.',
            terms: 'Please bring your booking confirmation to the venue.',
            featured: index < 2,
          },
        },
        upsert: true,
      },
    };
  }));

  const result = await Event.bulkWrite(operations);
  console.log(`Seeded ${operations.length} published events (${result.upsertedCount} created, ${result.modifiedCount} updated).`);
  await disconnectDatabase();
}

seedEvents().catch(async (error) => {
  console.error(error);
  if (process.env.MONGODB_URI) await disconnectDatabase().catch(() => {});
  process.exit(1);
});
