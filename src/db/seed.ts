import { count } from 'drizzle-orm';
import { db } from './index.ts';
import { businessSettings, membershipPlans, services } from './schema.ts';

let seedPromise: Promise<void> | null = null;

async function runSeed() {
  try {
    const [{ value: settingsCount }] = await db.select({ value: count() }).from(businessSettings);
    if (settingsCount === 0) {
      await db.insert(businessSettings).values({
        businessName: 'WILD FITNESS',
        address:
          '1st Floor, Bus Stop, Magadi Main Road, Opposite to Housing Board, KHB Colony, Vijayanagar, Bengaluru, Karnataka – 560079',
        openingTime: '05:00',
        closingTime: '23:00',
        timezone: 'Asia/Kolkata',
        phone: '',
        whatsappNumber: '',
        email: '',
        instagramUrl: '',
        facebookUrl: '',
        youtubeUrl: '',
        googleMapsUrl:
          'https://www.google.com/maps/search/?api=1&query=WILD+FITNESS+Magadi+Main+Road+KHB+Colony+Vijayanagar+Bengaluru+560079',
        slotIntervalMinutes: 60,
        defaultDurationMinutes: 60,
        maxCapacityPerSlot: 3,
        breakStartTime: '',
        breakEndTime: '',
        trainerSchedules: [],
        yogaEnabled: false,
      });
    }

    const [{ value: servicesCount }] = await db.select({ value: count() }).from(services);
    if (servicesCount === 0) {
      await db.insert(services).values([
        {
          name: 'Free Trial Session',
          category: 'Trial',
          description:
            'Experience the WILD FITNESS training floor in Vijayanagar with an introductory workout and facility walkthrough.',
          duration: 60,
          price: null,
          imageUrl: '/src/assets/images/hero_wild_fitness_1797527709678.jpg',
          isActive: true,
          isBookable: true,
          sortOrder: 1,
        },
        {
          name: 'Personal Training Consultation',
          category: 'Personal Training',
          description:
            'One-on-one goal consultation and training plan review tailored to muscle building, fat loss, or general conditioning.',
          duration: 45,
          price: null,
          imageUrl: '/src/assets/images/facility_personal_training_1797527711450.jpg',
          isActive: true,
          isBookable: true,
          sortOrder: 2,
        },
        {
          name: 'Fitness Assessment',
          category: 'Assessment',
          description:
            'Baseline mobility, posture, and strength evaluation to help beginners and returning lifters start safely.',
          duration: 45,
          price: null,
          imageUrl: '/src/assets/images/gallery_workout_session_1797527710723.jpg',
          isActive: true,
          isBookable: true,
          sortOrder: 3,
        },
        {
          name: 'Strength Training',
          category: 'Strength',
          description:
            'Power racks, Olympic barbells, and progressive resistance zones built for compound lifts and hypertrophy.',
          duration: 60,
          price: null,
          imageUrl: '/src/assets/images/facility_strength_1797527709354.jpg',
          isActive: true,
          isBookable: false,
          sortOrder: 4,
        },
        {
          name: 'Cardio Training',
          category: 'Cardio',
          description:
            'Dedicated conditioning equipment for endurance building, heart health, and structured fat-loss workouts.',
          duration: 45,
          price: null,
          imageUrl: '/src/assets/images/facility_cardio_1797527713085.jpg',
          isActive: true,
          isBookable: false,
          sortOrder: 5,
        },
        {
          name: 'Free Weights & Weight Machines',
          category: 'Equipment',
          description:
            'Full range of dumbbells, kettlebells, cable stations, and guided weight machines for every training split.',
          duration: 60,
          price: null,
          imageUrl: '/src/assets/images/facility_free_weights_1797527711115.jpg',
          isActive: true,
          isBookable: false,
          sortOrder: 6,
        },
        {
          name: 'Yoga Classes',
          category: 'Yoga',
          description:
            'Guided mobility, flexibility, and breathwork sessions (enabled by management when scheduled).',
          duration: 60,
          price: null,
          imageUrl: '/src/assets/images/gallery_workout_session_1797527710723.jpg',
          isActive: false,
          isBookable: false,
          sortOrder: 7,
        },
      ]);
    }

    const [{ value: plansCount }] = await db.select({ value: count() }).from(membershipPlans);
    if (plansCount === 0) {
      await db.insert(membershipPlans).values([
        {
          name: 'Monthly Membership',
          duration: '1 Month',
          price: null,
          benefits: [
            'Full Gym Floor Access (5:00 AM – 11:00 PM)',
            'Strength, Cardio & Free Weights Zones',
            'Weight Machines & Conditioning Area',
            'Locker & Changing Facilities',
          ],
          isActive: true,
          sortOrder: 1,
        },
        {
          name: 'Quarterly Membership',
          duration: '3 Months',
          price: null,
          benefits: [
            'Full Gym Floor Access (5:00 AM – 11:00 PM)',
            'Strength, Cardio & Free Weights Zones',
            'Initial Fitness Assessment Included',
            'Locker & Changing Facilities',
          ],
          isActive: true,
          sortOrder: 2,
        },
        {
          name: 'Half-Yearly Membership',
          duration: '6 Months',
          price: null,
          benefits: [
            'Full Gym Floor Access (5:00 AM – 11:00 PM)',
            'Strength, Cardio & Free Weights Zones',
            'Periodic Progress Check-Ins',
            'Locker & Changing Facilities',
          ],
          isActive: true,
          sortOrder: 3,
        },
        {
          name: 'Annual Membership',
          duration: '12 Months',
          price: null,
          benefits: [
            'Full Gym Floor Access (5:00 AM – 11:00 PM)',
            'All Strength, Cardio & Free Weight Zones',
            'Goal-Oriented Workout Guidance',
            'Locker & Changing Facilities',
          ],
          isActive: true,
          sortOrder: 4,
        },
      ]);
    }
  } catch (error) {
    seedPromise = null;
    console.error('Failed to seed initial database records:', error);
    throw new Error('Failed to initialize gym configuration.', { cause: error });
  }
}

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed();
  }
  await seedPromise;
}
