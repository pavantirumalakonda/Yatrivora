import {
  CurrencyCode,
  GeneratedTrip,
  ItineraryDay,
  PlaceToVisit,
  Restaurant,
  RoomShelter,
  TravelerCategory,
  VehicleRental,
} from '../types';
import { convertToINR } from '../utils/currency';
import {
  buildGoogleMapsUrl,
  fetchLiveDestinationData,
  LiveDestinationData,
} from '../services/liveTravelApi';
import {
  generateTripWithGemini,
  isGeminiConfigured,
} from '../services/geminiApi';
import { refineHotelPricesWithGemini } from '../services/expensesGeminiApi';

interface DestinationBlueprint {
  name: string;
  region: string;
  tagline: string;
  places: Omit<PlaceToVisit, 'id'>[];
  restaurants: Omit<Restaurant, 'id'>[];
  shelters: Omit<RoomShelter, 'id' | 'destination'>[];
  vehicles: Omit<VehicleRental, 'id'>[];
}

export const POPULAR_DESTINATIONS: DestinationBlueprint[] = [
  {
    name: 'Goa',
    region: 'India · Coastal Tropics',
    tagline: 'Sunlit beaches, Portuguese heritage lanes, spice plantations & coastal sunsets',
    places: [
      {
        name: 'Fort Aguada & Sinquerim Lighthouse',
        category: 'Heritage & Views',
        description: '17th-century Portuguese sea fort overlooking the Arabian Sea with panoramic cliffside sunset views.',
        timings: '9:30 AM – 6:00 PM',
        entryFeeINR: 50,
        rating: 4.7,
        duration: '2 hrs',
        bestTime: 'Late Afternoon',
      },
      {
        name: 'Fontainhas Latin Quarter',
        category: 'Culture & Walk',
        description: 'Colorful Indo-Portuguese heritage neighbourhood in Panaji filled with art galleries and bakeries.',
        timings: 'Open 24 hours',
        entryFeeINR: 0,
        rating: 4.8,
        duration: '2.5 hrs',
        bestTime: 'Morning',
      },
      {
        name: 'Palolem Crescent Bay',
        category: 'Beach & Kayaking',
        description: 'Calm palm-fringed bay ideal for sunrise kayaking, dolphin spotting, and quiet beachside dining.',
        timings: '6:00 AM – 10:00 PM',
        entryFeeINR: 0,
        rating: 4.8,
        duration: '3.5 hrs',
        bestTime: 'Sunrise / Sunset',
      },
      {
        name: 'Dudhsagar Waterfall & Spice Farm',
        category: 'Nature & Adventure',
        description: 'Four-tiered waterfall surrounded by Bhagwan Mahaveer Sanctuary plus guided organic spice estate lunch.',
        timings: '7:00 AM – 4:30 PM',
        entryFeeINR: 600,
        rating: 4.6,
        duration: '5 hrs',
        bestTime: 'Morning',
      },
      {
        name: 'Chapora Cliff & Vagator Cove',
        category: 'Scenic Point',
        description: 'Iconic red-laterite cliff overlooking Vagator beach and Arabian Sea horizon.',
        timings: '6:00 AM – 7:00 PM',
        entryFeeINR: 0,
        rating: 4.5,
        duration: '1.5 hrs',
        bestTime: 'Sunset',
      },
    ],
    restaurants: [
      {
        name: 'Thalassa Coastal Kitchen',
        cuisine: 'Greek & Coastal Seafood',
        specialty: 'Chargrilled Pomfret & Mezze Platter',
        avgCostForTwoINR: 1800,
        rating: 4.7,
        area: 'Siolim Backwaters',
        dietary: 'Seafood & Vegetarian',
      },
      {
        name: 'Vinayak Family Restaurant',
        cuisine: 'Authentic Goan',
        specialty: 'Goan Fish Thali & Prawn Curry Rice',
        avgCostForTwoINR: 750,
        rating: 4.8,
        area: 'Assagao',
        dietary: 'Seafood, Meat & Veg',
      },
      {
        name: 'Artjuna Garden Cafe',
        cuisine: 'Mediterranean & Bakery',
        specialty: 'Shakshuka, Smoothie Bowls & Cold Brew',
        avgCostForTwoINR: 950,
        rating: 4.6,
        area: 'Anjuna',
        dietary: 'Vegan & Vegetarian Friendly',
      },
      {
        name: 'Mum’s Kitchen',
        cuisine: 'Traditional Saraswat & Catholic Goan',
        specialty: 'Crab Xec Xec & Bebinca',
        avgCostForTwoINR: 1500,
        rating: 4.7,
        area: 'Miramar, Panaji',
        dietary: 'Local Classics',
      },
    ],
    shelters: [
      {
        name: 'Casa Solara Cliffside Suites',
        area: 'Assagao · 1.8 km from Anjuna Beach',
        distanceFromCenter: '1.8 km to Anjuna & Vagator',
        category: 'couple',
        type: 'Romantic Plunge-Pool Villa',
        pricePerNightINR: 4200,
        rating: 4.9,
        amenities: ['Private Patio', 'Candlelight Deck', 'Breakfast', 'Wi-Fi'],
        maxGuests: 2,
        description: 'Tucked under banyan canopies with private outdoor loungers and serene couples-only quiet hours.',
        safetyNote: '24/7 gated security & private check-in',
      },
      {
        name: 'Palm Courtyard Family Retreat',
        area: 'Candolim · 400m from Beach',
        distanceFromCenter: '400m to Candolim Main Strip',
        category: 'family',
        type: '2-Bedroom Family Garden Suite',
        pricePerNightINR: 5600,
        rating: 4.8,
        amenities: ['Kitchenette', 'Kids Pool', 'Interconnected Rooms', 'Parking'],
        maxGuests: 5,
        description: 'Spacious ground-floor family suites with baby-friendly pool access, laundry, and home-style breakfast.',
        safetyNote: 'Lifeguard on duty & CCTV common zones',
      },
      {
        name: 'NomadNest Solo Loft & Pods',
        area: 'Panaji Fontainhas · Central Hub',
        distanceFromCenter: '0.5 km to Ferry & Bus Terminal',
        category: 'solo',
        type: 'Private Solo Studio / Capsule',
        pricePerNightINR: 1350,
        rating: 4.7,
        amenities: ['Co-working Lounge', 'Smart Locker', 'High-Speed Wi-Fi', 'Community Walks'],
        maxGuests: 1,
        description: 'Vibrant safe shelter designed for solo explorers with lockable private studios and evening group dinners.',
        safetyNote: 'Keycard floor access & female-safe wing available',
      },
    ],
    vehicles: [
      {
        vehicleType: 'Scooter / Two-Wheeler',
        modelExample: 'Honda Activa 6G / Suzuki Access',
        ratePerDayINR: 450,
        capacity: '2 Riders',
        fuelPolicy: 'Pay per use (approx ₹100/day)',
        rentalHub: 'Calangute, Anjuna & Madgaon Station',
        idealFor: 'Solo & Couples navigating narrow coastal lanes',
        depositINR: 1000,
      },
      {
        vehicleType: 'Compact Hatchback',
        modelExample: 'Maruti Swift / Hyundai i20 (AC)',
        ratePerDayINR: 1600,
        capacity: '4 Passengers',
        fuelPolicy: 'Full-to-Full',
        rentalHub: 'Dabolim Airport & Panaji Hub',
        idealFor: 'Small families & monsoon/heat comfort',
        depositINR: 3000,
      },
      {
        vehicleType: '7-Seater Family SUV',
        modelExample: 'Toyota Innova Crysta / Ertiga',
        ratePerDayINR: 2900,
        capacity: '6–7 Passengers',
        fuelPolicy: 'Full-to-Full or Chauffeur Included option',
        rentalHub: 'Mopa & Dabolim Airports',
        idealFor: 'Family groups & Dudhsagar day trips',
        depositINR: 5000,
      },
    ],
  },
  {
    name: 'Jaipur',
    region: 'India · Royal Rajasthan',
    tagline: 'Pink sandstone palaces, hilltop forts, vibrant bazaars & Rajasthani thalis',
    places: [
      {
        name: 'Amber Fort & Sheesh Mahal',
        category: 'Royal Fortress',
        description: 'Grand 16th-century hilltop palace famed for mirror mosaics and sweeping views over Maota Lake.',
        timings: '8:00 AM – 5:30 PM',
        entryFeeINR: 100,
        rating: 4.9,
        duration: '3 hrs',
        bestTime: 'Early Morning',
      },
      {
        name: 'Hawa Mahal & Old City Walk',
        category: 'Architecture',
        description: 'Iconic 953-window Palace of Winds surrounded by bustling Johari & Bapu gemstone/textile bazaars.',
        timings: '9:00 AM – 5:00 PM',
        entryFeeINR: 50,
        rating: 4.7,
        duration: '2 hrs',
        bestTime: '9:00 AM Sunlight',
      },
      {
        name: 'Nahargarh Fort Sunset Ridge',
        category: 'Panorama & Dining',
        description: 'Aravalli hill crest fortress offering a golden-hour panoramic view of the entire Pink City.',
        timings: '10:00 AM – 10:00 PM',
        entryFeeINR: 50,
        rating: 4.8,
        duration: '2.5 hrs',
        bestTime: 'Sunset',
      },
      {
        name: 'City Palace & Jantar Mantar',
        category: 'Museum & Astronomy',
        description: 'Royal residence courtyard complex beside the UNESCO-listed 18th-century astronomical observatory.',
        timings: '9:30 AM – 5:00 PM',
        entryFeeINR: 300,
        rating: 4.7,
        duration: '2.5 hrs',
        bestTime: 'Midday',
      },
    ],
    restaurants: [
      {
        name: '1135 AD at Amber',
        cuisine: 'Royal Rajputana',
        specialty: 'Laal Maas, Dal Baati Churma & Royal Thali',
        avgCostForTwoINR: 2200,
        rating: 4.7,
        area: 'Amber Fort Courtyard',
        dietary: 'Veg & Non-Veg Royal',
      },
      {
        name: 'LMB (Laxmi Mishtan Bhandar)',
        cuisine: 'Traditional Rajasthani Veg',
        specialty: 'Ghewar, Pyaaz Kachori & Marwari Thali',
        avgCostForTwoINR: 900,
        rating: 4.5,
        area: 'Johari Bazaar',
        dietary: 'Pure Vegetarian',
      },
      {
        name: 'Tapri Central',
        cuisine: 'Modern Indian Cafe',
        specialty: 'Masala Chai Flight, Vada Pav & Corn Chaat',
        avgCostForTwoINR: 850,
        rating: 4.8,
        area: 'C-Scheme',
        dietary: 'Vegetarian',
      },
    ],
    shelters: [
      {
        name: 'Haveli Noor Heritage Suite',
        area: 'Civil Lines · Quiet Heritage Enclave',
        distanceFromCenter: '2.4 km to Hawa Mahal',
        category: 'couple',
        type: 'Restored Courtyard Couple Suite',
        pricePerNightINR: 3900,
        rating: 4.8,
        amenities: ['Rooftop Plunge', 'Jharokha Balcony', 'Breakfast', 'Airport Pickup'],
        maxGuests: 2,
        description: 'Hand-carved sandstone suites with rooftop candlelit views of the illuminated city.',
        safetyNote: 'Heritage concierge & private courtyard',
      },
      {
        name: 'Surya Mahal Family Residency',
        area: 'Bani Park · Near Railway Junction',
        distanceFromCenter: '1.5 km to Jaipur Junction',
        category: 'family',
        type: 'Spacious 2-Room Royal Family Wing',
        pricePerNightINR: 4800,
        rating: 4.7,
        amenities: ['Garden Lawn', 'Kid-Friendly Menu', 'Free Parking', 'AC Suites'],
        maxGuests: 5,
        description: 'Calm leafy property away from bazaar traffic with extra rollaway beds and home-cooked meals.',
        safetyNote: '24-hour reception & doctor on call',
      },
      {
        name: 'Zostel Pink City Solo Pods',
        area: 'MI Road · Central Metro Access',
        distanceFromCenter: '600m to Badi Chaupar Metro',
        category: 'solo',
        type: 'Solo Pod & Private Single Room',
        pricePerNightINR: 1100,
        rating: 4.7,
        amenities: ['Rooftop Hangout', 'Lockers', 'High-Speed Wi-Fi', 'Heritage Tours'],
        maxGuests: 1,
        description: 'Social yet peaceful shelter ideal for solo travelers joining morning walking tours.',
        safetyNote: '24/7 Reception & biometric floor locks',
      },
    ],
    vehicles: [
      {
        vehicleType: 'Electric Scooter / Bike',
        modelExample: 'Ather 450X / Honda Activa',
        ratePerDayINR: 500,
        capacity: '2 Riders',
        fuelPolicy: 'Free Charging / Self Petrol',
        rentalHub: 'Sindhi Camp & MI Road',
        idealFor: 'Solo riders weaving through Pink City lanes',
        depositINR: 1000,
      },
      {
        vehicleType: 'Sedan with Driver / Self-Drive',
        modelExample: 'Honda City / Dzire AC',
        ratePerDayINR: 1850,
        capacity: '4 Passengers',
        fuelPolicy: '8 hrs / 80 km city package',
        rentalHub: 'Jaipur Railway Station & Airport',
        idealFor: 'Couples & small families covering Amber & Nahargarh',
        depositINR: 2500,
      },
      {
        vehicleType: 'Tempo Traveller / Innova',
        modelExample: 'Force Urbania / Innova Hycross',
        ratePerDayINR: 3200,
        capacity: '7–12 Passengers',
        fuelPolicy: 'Includes driver allowance',
        rentalHub: 'Bani Park Travel Desk',
        idealFor: 'Large families & multi-generation trips',
        depositINR: 4000,
      },
    ],
  },
  {
    name: 'Manali',
    region: 'India · Himalayan Valleys',
    tagline: 'Snow-dusted pine ridges, riverside cafes, Solang adventure & mountain passes',
    places: [
      {
        name: 'Solang Valley & Atal Tunnel',
        category: 'Snow & Adventure',
        description: 'Alpine meadows offering paragliding, ropeway rides, and gateway drive through Atal Tunnel into Lahaul.',
        timings: '8:00 AM – 5:30 PM',
        entryFeeINR: 0,
        rating: 4.8,
        duration: '4 hrs',
        bestTime: 'Morning',
      },
      {
        name: 'Hadimba Devi Cedar Temple',
        category: 'Heritage & Forest',
        description: '16th-century pagoda-style wooden temple set inside towering Dhungri deodar cedar woods.',
        timings: '8:00 AM – 6:00 PM',
        entryFeeINR: 0,
        rating: 4.8,
        duration: '1.5 hrs',
        bestTime: 'Morning',
      },
      {
        name: 'Old Manali & Manu Temple Trail',
        category: 'Culture & Cafes',
        description: 'Bohemian riverside village with wooden bridges, apple orchards, and cozy acoustic cafes.',
        timings: 'Open 24 hours',
        entryFeeINR: 0,
        rating: 4.7,
        duration: '3 hrs',
        bestTime: 'Afternoon',
      },
      {
        name: 'Jogini Waterfall Trek',
        category: 'Soft Trek',
        description: 'Scenic 2.5 km pine-and-stream trail starting near Vashisht hot springs to a cascading Himalayan falls.',
        timings: '7:00 AM – 5:00 PM',
        entryFeeINR: 0,
        rating: 4.7,
        duration: '3 hrs',
        bestTime: 'Morning',
      },
    ],
    restaurants: [
      {
        name: 'Cafe 1947',
        cuisine: 'Italian & Himalayan Fusion',
        specialty: 'Wood-fired Pizza & Trout by Manalsu River',
        avgCostForTwoINR: 1300,
        rating: 4.6,
        area: 'Old Manali',
        dietary: 'Veg & Non-Veg',
      },
      {
        name: 'Johnson’s Cafe',
        cuisine: 'Himachali Trout & Continental',
        specialty: 'Grilled Rainbow Trout & Apple Crumble',
        avgCostForTwoINR: 1600,
        rating: 4.7,
        area: 'Circuit House Road',
        dietary: 'Local Trout & Veg',
      },
      {
        name: 'Dylan’s Toasted & Roasted',
        cuisine: 'Bakery & Coffeehouse',
        specialty: 'Chocolate Chip Cookies & Pour-Over Coffee',
        avgCostForTwoINR: 550,
        rating: 4.8,
        area: 'Old Manali',
        dietary: 'Vegetarian',
      },
    ],
    shelters: [
      {
        name: 'Pinecrest Glass Cabin',
        area: 'Sethi / Prini Ridge · Orchard View',
        distanceFromCenter: '3.2 km from Mall Road',
        category: 'couple',
        type: 'Heated A-Frame Couple Cabin',
        pricePerNightINR: 4500,
        rating: 4.9,
        amenities: ['Mountain Balcony', 'Room Heater', 'Bonfire Deck', 'Breakfast'],
        maxGuests: 2,
        description: 'Panoramic cedar-and-glass cabin overlooking snow peaks with private bonfire evenings.',
        safetyNote: '24/7 caretaker & power backup',
      },
      {
        name: 'Deodar Hearth Family Lodge',
        area: 'Naggar Road · Quiet Valley',
        distanceFromCenter: '2 km from Mall Road',
        category: 'family',
        type: '2-Bedroom Wooden Chalet',
        pricePerNightINR: 5200,
        rating: 4.8,
        amenities: ['Central Heating', 'Apple Garden', 'Kids Play Zone', 'Kitchen'],
        maxGuests: 6,
        description: 'Warm timber chalet with dining area, heated floors, and easy cab pickup for Solang Valley.',
        safetyNote: 'Gated estate & on-site family host',
      },
      {
        name: 'Alpine Backpacker Solo Loft',
        area: 'Old Manali · Riverside Lane',
        distanceFromCenter: '1.5 km from Mall Road',
        category: 'solo',
        type: 'Heated Solo Room & Dorm Pod',
        pricePerNightINR: 950,
        rating: 4.8,
        amenities: ['Workstation', 'Hot Showers', 'Guitar Lounge', 'Trek Group Board'],
        maxGuests: 1,
        description: 'Cozy mountain shelter built for solo travelers, remote workers, and trekkers.',
        safetyNote: 'Verified host & female-only dorm wing',
      },
    ],
    vehicles: [
      {
        vehicleType: 'Adventure Motorcycle',
        modelExample: 'Royal Enfield Himalayan 450 / Classic 350',
        ratePerDayINR: 1300,
        capacity: '2 Riders',
        fuelPolicy: 'Self Fuel',
        rentalHub: 'Mall Road & Old Manali Bridge',
        idealFor: 'Solo riders & couples heading to Atal Tunnel / Sissu',
        depositINR: 3000,
      },
      {
        vehicleType: 'Snow-Ready SUV',
        modelExample: 'Mahindra Scorpio-N / Maruti Jimny 4x4',
        ratePerDayINR: 3200,
        capacity: '5–7 Passengers',
        fuelPolicy: 'Chauffeur / Self-Drive options',
        rentalHub: 'Manali Bus Stand & Prini',
        idealFor: 'Families & high-altitude snow passes',
        depositINR: 5000,
      },
    ],
  },
  {
    name: 'Kerala',
    region: 'India · Backwaters & Misty Hills',
    tagline: 'Emerald tea hills of Munnar, Alleppey houseboats & serene Fort Kochi spice streets',
    places: [
      {
        name: 'Alleppey Backwater Cruise',
        category: 'Waterways',
        description: 'Gliding through palm-lined canals, paddy fields, and lagoon villages on traditional kettuvallam boats.',
        timings: '6:30 AM – 6:00 PM',
        entryFeeINR: 900,
        rating: 4.9,
        duration: '4 hrs',
        bestTime: 'Morning / Sunset',
      },
      {
        name: 'Munnar Eravikulam Tea Hills',
        category: 'Highlands & Nature',
        description: 'Rolling emerald tea plantations, misty viewpoints, and Nilgiri tahr wildlife trails.',
        timings: '7:30 AM – 4:00 PM',
        entryFeeINR: 200,
        rating: 4.8,
        duration: '3.5 hrs',
        bestTime: 'Morning',
      },
      {
        name: 'Fort Kochi Chinese Fishing Nets',
        category: 'Heritage Coast',
        description: 'Centuries-old cantilevered fishing nets, spice warehouses, and seaside art cafes.',
        timings: 'Open 24 hours',
        entryFeeINR: 0,
        rating: 4.7,
        duration: '2.5 hrs',
        bestTime: 'Sunset',
      },
    ],
    restaurants: [
      {
        name: 'Paragon Restaurant',
        cuisine: 'Malabar & Coastal Kerala',
        specialty: 'Appam with Fish Mango Curry & Malabar Biryani',
        avgCostForTwoINR: 950,
        rating: 4.9,
        area: 'Kochi',
        dietary: 'Seafood & Veg Options',
      },
      {
        name: 'Kashi Art Cafe',
        cuisine: 'Artisan Cafe & Continental',
        specialty: 'Kerala Filter Coffee, Avocado Toast & Chocolate Cake',
        avgCostForTwoINR: 850,
        rating: 4.7,
        area: 'Fort Kochi',
        dietary: 'Vegetarian Friendly',
      },
    ],
    shelters: [
      {
        name: 'Lagoon Mist Private Houseboat & Villa',
        area: 'Alleppey & Kumarakom Waterside',
        distanceFromCenter: '1.2 km to Finishing Point Jetty',
        category: 'couple',
        type: 'Private Waterfront Couple Villa',
        pricePerNightINR: 5400,
        rating: 4.9,
        amenities: ['Private Canoe Ride', 'Ayurvedic Spa', 'Candlelight Dinner', 'AC'],
        maxGuests: 2,
        description: 'Intimate waterside deck suite overlooking tranquil backwater canals.',
        safetyNote: 'Licensed eco-resort & private dock',
      },
      {
        name: 'Cardamom Estate Family Homestay',
        area: 'Munnar Hills · Tea Garden Edge',
        distanceFromCenter: '2.5 km from Munnar Town',
        category: 'family',
        type: '2-Bedroom Estate Bungalow',
        pricePerNightINR: 4400,
        rating: 4.8,
        amenities: ['Home-cooked Kerala Meals', 'Tea Walk', 'Lawn', 'Parking'],
        maxGuests: 5,
        description: 'Warm plantation bungalow run by local hosts, ideal for families exploring hills and spices.',
        safetyNote: 'Family-owned estate with 24h host support',
      },
      {
        name: 'Peppercorn Solo Heritage Hostel',
        area: 'Fort Kochi · Princess Street',
        distanceFromCenter: '300m to Fort Kochi Beach',
        category: 'solo',
        type: 'Boutique Solo Room & Pod',
        pricePerNightINR: 1150,
        rating: 4.8,
        amenities: ['Cycle Rentals', 'Courtyard Wi-Fi', 'Lockers', 'Kathakali Passes'],
        maxGuests: 1,
        description: 'Restored Dutch-era cottage welcoming solo travelers with evening cultural outings.',
        safetyNote: 'CCTV courtyard & verified solo-safe certification',
      },
    ],
    vehicles: [
      {
        vehicleType: 'Commuter Scooter / Cycle',
        modelExample: 'TVS Jupiter / City Bicycle',
        ratePerDayINR: 400,
        capacity: '2 Riders',
        fuelPolicy: 'Self Fuel',
        rentalHub: 'Fort Kochi & Alleppey Boat Jetty',
        idealFor: 'Solo & Couples exploring Fort Kochi & coastal lanes',
        depositINR: 1000,
      },
      {
        vehicleType: 'Chauffeur-Driven AC MPV',
        modelExample: 'Toyota Innova / Kia Carens',
        ratePerDayINR: 2700,
        capacity: '6 Passengers',
        fuelPolicy: 'Includes driver & hill permits',
        rentalHub: 'Cochin Airport & Ernakulam Junction',
        idealFor: 'Families doing Kochi–Munnar–Alleppey circuit',
        depositINR: 3000,
      },
    ],
  },
  {
    name: 'Bali',
    region: 'Indonesia · Island Paradise',
    tagline: 'Emerald rice terraces, cliffside sea temples, surf beaches & wellness cafes',
    places: [
      {
        name: 'Tegalalang Rice Terraces & Swing',
        category: 'Nature & Culture',
        description: 'Iconic stepped emerald rice paddies irrigated by traditional Subak water channels.',
        timings: '7:00 AM – 6:00 PM',
        entryFeeINR: 450,
        rating: 4.7,
        duration: '2.5 hrs',
        bestTime: 'Early Morning',
      },
      {
        name: 'Uluwatu Cliff Temple & Kecak Dance',
        category: 'Temple & Sunset',
        description: 'Dramatic sea-cliff temple perched 70m above crashing Indian Ocean waves with sunset fire dance.',
        timings: '7:00 AM – 7:00 PM',
        entryFeeINR: 800,
        rating: 4.9,
        duration: '3 hrs',
        bestTime: '5:00 PM Sunset',
      },
      {
        name: 'Nusa Penida Kelingking Cove',
        category: 'Island Excursion',
        description: 'Dramatic turquoise cove and limestone cliffs reachable by fast ferry from Sanur.',
        timings: '6:30 AM – 5:30 PM',
        entryFeeINR: 1200,
        rating: 4.8,
        duration: '7 hrs',
        bestTime: 'Morning Ferry',
      },
    ],
    restaurants: [
      {
        name: 'Locavore To Go / Nusantara',
        cuisine: 'Modern Balinese',
        specialty: 'Nasi Campur & Slow-Cooked Spiced Duck',
        avgCostForTwoINR: 2200,
        rating: 4.8,
        area: 'Ubud Center',
        dietary: 'Local & Vegan Options',
      },
      {
        name: 'Crate Cafe',
        cuisine: 'Brunch & Healthy Bowls',
        specialty: 'Acai Bowls, Avocado Sourdough & Iced Latte',
        avgCostForTwoINR: 1100,
        rating: 4.7,
        area: 'Canggu',
        dietary: 'Vegan & Vegetarian',
      },
    ],
    shelters: [
      {
        name: 'Bamboo Canopy Plunge Villa',
        area: 'Ubud · Sayan Ridge',
        distanceFromCenter: '2 km to Ubud Palace',
        category: 'couple',
        type: 'Private Infinity-Pool Couple Villa',
        pricePerNightINR: 6800,
        rating: 4.9,
        amenities: ['Floating Breakfast', 'Jungle Plunge Pool', 'Spa', 'Scooter Parking'],
        maxGuests: 2,
        description: 'Secluded bamboo villa hanging over Ayung valley built exclusively for couples.',
        safetyNote: '24/7 private villa attendant',
      },
      {
        name: 'Sanur Beachfront Family Resort',
        area: 'Sanur Lagoon · Calm Beach',
        distanceFromCenter: '150m to Sanur Boardwalk',
        category: 'family',
        type: 'Connecting Family Garden Suites',
        pricePerNightINR: 7500,
        rating: 4.8,
        amenities: ['Kids Club', 'Shallow Lagoon Beach', 'Breakfast', 'Airport Shuttle'],
        maxGuests: 5,
        description: 'Safe reef-protected beachside stay ideal for families with young kids.',
        safetyNote: 'Family resort security & lifeguard',
      },
      {
        name: 'Canggu Surf & Cowork Pods',
        area: 'Berawa / Canggu',
        distanceFromCenter: '600m to Berawa Beach',
        category: 'solo',
        type: 'Designer Solo Capsule & Studio',
        pricePerNightINR: 1850,
        rating: 4.8,
        amenities: ['200Mbps Fiber', 'Pool Social Deck', 'Surf Rack', 'Lockers'],
        maxGuests: 1,
        description: 'High-energy creative hub for solo backpackers and digital nomads.',
        safetyNote: 'Smart wristband access & 24h reception',
      },
    ],
    vehicles: [
      {
        vehicleType: 'Island Scooter',
        modelExample: 'Yamaha NMAX 155 / Honda Vario',
        ratePerDayINR: 650,
        capacity: '2 Riders',
        fuelPolicy: 'Self Fuel',
        rentalHub: 'Ubud, Canggu & Seminyak',
        idealFor: 'Solo & Couples avoiding Bali traffic bottlenecks',
        depositINR: 1500,
      },
      {
        vehicleType: 'Private AC MPV + Driver',
        modelExample: 'Toyota Avanza / Innova',
        ratePerDayINR: 2800,
        capacity: '6 Passengers',
        fuelPolicy: 'All-inclusive 10 hr day charter',
        rentalHub: 'Ngurah Rai Airport & Ubud',
        idealFor: 'Families touring temples & waterfalls effortlessly',
        depositINR: 0,
      },
    ],
  },
  {
    name: 'Paris',
    region: 'France · City of Light',
    tagline: 'Seine river walks, world-class art museums, patisseries & golden Eiffel evenings',
    places: [
      {
        name: 'Eiffel Tower & Trocadero',
        category: 'Iconic Landmark',
        description: 'Iron lattice icon best experienced from Champ de Mars lawns and sparkling hourly lights after dusk.',
        timings: '9:30 AM – 11:45 PM',
        entryFeeINR: 2600,
        rating: 4.9,
        duration: '2.5 hrs',
        bestTime: 'Evening',
      },
      {
        name: 'Louvre Museum & Tuileries Garden',
        category: 'Art & History',
        description: 'World’s most celebrated art museum housing the Mona Lisa, Winged Victory, and sunlit glass pyramid.',
        timings: '9:00 AM – 6:00 PM (Closed Tue)',
        entryFeeINR: 2000,
        rating: 4.9,
        duration: '3.5 hrs',
        bestTime: '9:00 AM Slot',
      },
      {
        name: 'Montmartre & Sacre-Coeur Hill',
        category: 'Artistic Quarter',
        description: 'Cobblestone village of street painters, sunlit basilica steps, and panoramic Parisian rooftops.',
        timings: '6:30 AM – 10:30 PM',
        entryFeeINR: 0,
        rating: 4.8,
        duration: '2.5 hrs',
        bestTime: 'Late Afternoon',
      },
    ],
    restaurants: [
      {
        name: 'Bouillon Chartier',
        cuisine: 'Classic French Brasserie',
        specialty: 'Steak Frites, French Onion Soup & Profiteroles',
        avgCostForTwoINR: 3400,
        rating: 4.6,
        area: 'Grands Boulevards',
        dietary: 'Classic French & Veg',
      },
      {
        name: 'Du Pain et des Idees',
        cuisine: 'Artisanal Bakery',
        specialty: 'Pistachio Escargot Pastry & Croissants',
        avgCostForTwoINR: 1100,
        rating: 4.9,
        area: 'Canal Saint-Martin',
        dietary: 'Vegetarian',
      },
    ],
    shelters: [
      {
        name: 'Atelier Saint-Germain Boutique',
        area: '6th Arrondissement · Left Bank',
        distanceFromCenter: '900m to Louvre & Seine',
        category: 'couple',
        type: 'Parisian Balcony Couple Room',
        pricePerNightINR: 13500,
        rating: 4.8,
        amenities: ['Juliet Balcony', 'Espresso Bar', 'Concierge', 'Wi-Fi'],
        maxGuests: 2,
        description: 'Intimate Haussmannian room steps away from candlelit cafes and bookshops.',
        safetyNote: '24/7 front desk & keycode entry',
      },
      {
        name: 'Marais Family Residence Suites',
        area: 'Le Marais · 3rd Arrondissement',
        distanceFromCenter: '1.1 km to Notre Dame',
        category: 'family',
        type: '2-Bedroom Parisian Apartment',
        pricePerNightINR: 15800,
        rating: 4.7,
        amenities: ['Full Kitchen', 'Elevator', 'Washer/Dryer', 'Metro 200m'],
        maxGuests: 5,
        description: 'Bright family apartment near parks and boulangeries for effortless Parisian mornings.',
        safetyNote: 'Secure digital building code',
      },
      {
        name: 'The People Belleville Solo Loft',
        area: '11th Arrondissement · Hip Quarter',
        distanceFromCenter: '150m to Couronnes Metro',
        category: 'solo',
        type: 'Modern Solo Pod & Private Single',
        pricePerNightINR: 3800,
        rating: 4.7,
        amenities: ['Rooftop Eiffel View', 'Curtained Pods', 'Lockers', 'Cafe'],
        maxGuests: 1,
        description: 'Design-forward shelter with rooftop skyline views and friendly solo traveler evenings.',
        safetyNote: 'Keycard elevator & 24h staff',
      },
    ],
    vehicles: [
      {
        vehicleType: 'Navigo Metro Pass + City E-Bike',
        modelExample: 'Paris Metro / Vélib’ Electric',
        ratePerDayINR: 850,
        capacity: '1–2 Travelers',
        fuelPolicy: 'Unlimited zone 1–2 transit',
        rentalHub: 'All Metro Stations',
        idealFor: 'Solo & Couples moving faster than surface traffic',
        depositINR: 0,
      },
      {
        vehicleType: 'Compact Electric Hatchback',
        modelExample: 'Renault Zoe / Peugeot e-208',
        ratePerDayINR: 5200,
        capacity: '4–5 Passengers',
        fuelPolicy: 'Full-to-Full / EV Charge',
        rentalHub: 'Gare du Nord & CDG Airport',
        idealFor: 'Families taking Versailles & Loire day excursions',
        depositINR: 12000,
      },
    ],
  },
];

function createCustomBlueprint(destination: string): DestinationBlueprint {
  const cleanName = destination.trim() || 'Your Destination';
  return {
    name: cleanName,
    region: 'Curated AI Discovery Route',
    tagline: `Handpicked highlights, local dining, safe nearby shelters & smart transport across ${cleanName}`,
    places: [
      {
        name: `${cleanName} Old Quarter & Heritage Square`,
        category: 'Culture & Landmark',
        description: `Historic heart of ${cleanName} featuring local architecture, artisan markets, and walking plazas.`,
        timings: '8:00 AM – 8:00 PM',
        entryFeeINR: 100,
        rating: 4.7,
        duration: '2.5 hrs',
        bestTime: 'Morning',
      },
      {
        name: `${cleanName} Panoramic Viewpoint & Park`,
        category: 'Scenic & Nature',
        description: `Elevated skyline lookout and botanical promenade offering the best golden-hour vistas of ${cleanName}.`,
        timings: '6:00 AM – 9:00 PM',
        entryFeeINR: 50,
        rating: 4.8,
        duration: '2 hrs',
        bestTime: 'Sunset',
      },
      {
        name: `${cleanName} Museum of Arts & Local Crafts`,
        category: 'Museum',
        description: `Curated galleries celebrating regional craftsmanship, photography, and cultural history.`,
        timings: '10:00 AM – 6:00 PM',
        entryFeeINR: 250,
        rating: 4.6,
        duration: '2 hrs',
        bestTime: 'Afternoon',
      },
      {
        name: `${cleanName} Waterfront / Evening Promenade`,
        category: 'Leisure & Night Market',
        description: `Lively evening stretch lined with street performers, handicraft stalls, and open-air cafes.`,
        timings: '4:00 PM – 11:00 PM',
        entryFeeINR: 0,
        rating: 4.7,
        duration: '2.5 hrs',
        bestTime: 'Evening',
      },
    ],
    restaurants: [
      {
        name: `${cleanName} Spice & Courtyard Kitchen`,
        cuisine: 'Regional Signatures',
        specialty: 'Chef’s Local Tasting Platter & Fresh Herb Drinks',
        avgCostForTwoINR: 1100,
        rating: 4.7,
        area: 'Central Old Town',
        dietary: 'Veg, Vegan & Non-Veg',
      },
      {
        name: `Horizon Rooftop Bistro`,
        cuisine: 'Contemporary & Grill',
        specialty: 'Wood-fired Flatbreads & Seasonal Bowls',
        avgCostForTwoINR: 1550,
        rating: 4.6,
        area: 'Skyline District',
        dietary: 'Vegetarian Friendly',
      },
      {
        name: `Morning Brew & Bakery Corner`,
        cuisine: 'Artisanal Cafe',
        specialty: 'Single-Origin Coffee & Fresh Croissants',
        avgCostForTwoINR: 600,
        rating: 4.8,
        area: 'Arts Quarter',
        dietary: 'Bakery & Healthy',
      },
    ],
    shelters: [
      {
        name: `The Veranda Boutique Stay (${cleanName})`,
        area: `Quiet Arts Quarter · 1.2 km from Center`,
        distanceFromCenter: '1.2 km to Main Attractions',
        category: 'couple',
        type: 'Romantic Private Terrace Suite',
        pricePerNightINR: 3800,
        rating: 4.8,
        amenities: ['Private Balcony', 'Breakfast Included', 'Late Checkout', 'Wi-Fi'],
        maxGuests: 2,
        description: `Intimate couple-friendly shelter near ${cleanName}'s finest dining lanes.`,
        safetyNote: '24/7 reception & private entrance',
      },
      {
        name: `Meadowview Family Residency (${cleanName})`,
        area: `Green Park Avenue · Safe Residential Zone`,
        distanceFromCenter: '1.8 km to Transit Hub',
        category: 'family',
        type: '2-Bedroom Family Suite',
        pricePerNightINR: 4900,
        rating: 4.7,
        amenities: ['Kitchenette', 'Kid-Safe Lawn', 'Parking', 'Laundry'],
        maxGuests: 5,
        description: `Spacious multi-bed family shelter with quiet nights and quick cab access.`,
        safetyNote: 'Gated security & medical assistance on call',
      },
      {
        name: `Wayfarer Solo Pods & Studios (${cleanName})`,
        area: `Central Station Plaza`,
        distanceFromCenter: '400m to Metro / Bus Hub',
        category: 'solo',
        type: 'Private Solo Studio / Capsule',
        pricePerNightINR: 1200,
        rating: 4.7,
        amenities: ['Smart Lockers', 'Cowork Lounge', 'Walking Tours', 'Fast Wi-Fi'],
        maxGuests: 1,
        description: `Safe, social, budget-smart shelter built for solo explorers in ${cleanName}.`,
        safetyNote: 'Keycard floor access & female-safe wing',
      },
    ],
    vehicles: [
      {
        vehicleType: 'City Scooter / E-Bike',
        modelExample: 'Comfort 125cc Scooter / E-Bike',
        ratePerDayINR: 500,
        capacity: '2 Riders',
        fuelPolicy: 'Self Fuel / Charge',
        rentalHub: `${cleanName} Central Station`,
        idealFor: 'Solo travelers & couples hopping between sights',
        depositINR: 1000,
      },
      {
        vehicleType: 'Compact AC Car',
        modelExample: 'Hatchback / Compact Sedan',
        ratePerDayINR: 1900,
        capacity: '4 Passengers',
        fuelPolicy: 'Full-to-Full',
        rentalHub: `${cleanName} Airport & Downtown Hub`,
        idealFor: 'Small families & comfortable day trips',
        depositINR: 3000,
      },
      {
        vehicleType: 'Family SUV / Van',
        modelExample: '7-Seater Touring MPV',
        ratePerDayINR: 3100,
        capacity: '6–7 Passengers',
        fuelPolicy: 'Chauffeur or Self-Drive',
        rentalHub: `${cleanName} Main Terminal`,
        idealFor: 'Family trips with luggage',
        depositINR: 4500,
      },
    ],
  };
}

export function getAllCuratedShelters(): RoomShelter[] {
  const list: RoomShelter[] = [];
  for (const dest of POPULAR_DESTINATIONS) {
    dest.shelters.forEach((s, idx) => {
      list.push({
        ...s,
        id: `${dest.name.toLowerCase()}-shelter-${idx}`,
        destination: dest.name,
      });
    });
  }
  return list;
}

export function generateCompleteTrip(params: {
  destination: string;
  budgetAmount: number;
  currency: CurrencyCode;
  days: number;
  travelerCategory: TravelerCategory;
  personCount?: number;
  preferences?: string;
}): GeneratedTrip {
  const {
    destination,
    budgetAmount,
    currency,
    days,
    travelerCategory,
    personCount = travelerCategory === 'solo' ? 1 : travelerCategory === 'couple' ? 2 : 4,
    preferences,
  } = params;
  const normalized = destination.trim().toLowerCase();
  const matched =
    POPULAR_DESTINATIONS.find((d) => d.name.toLowerCase() === normalized) ||
    POPULAR_DESTINATIONS.find((d) => normalized.includes(d.name.toLowerCase())) ||
    createCustomBlueprint(destination);

  const budgetINR = Math.max(convertToINR(budgetAmount, currency), 3000);
  const perDayBudgetINR = Math.round(budgetINR / Math.max(days, 1));
  const budgetMultiplier =
    perDayBudgetINR < 3000 ? 0.72 : perDayBudgetINR > 12000 ? 1.35 : 1.0;

  const placesToVisit: PlaceToVisit[] = matched.places.map((p, i) => ({
    ...p,
    id: `place-${i}-${Date.now()}`,
    mapsUrl: buildGoogleMapsUrl(p.name, matched.name),
  }));

  const restaurants: Restaurant[] = matched.restaurants.map((r, i) => ({
    ...r,
    avgCostForTwoINR: Math.round(r.avgCostForTwoINR * budgetMultiplier),
    id: `rest-${i}-${Date.now()}`,
    mapsUrl: buildGoogleMapsUrl(r.name, matched.name),
  }));

  const roomShelters: RoomShelter[] = matched.shelters
    .map((s, i) => ({
      ...s,
      destination: matched.name,
      pricePerNightINR: Math.round(s.pricePerNightINR * budgetMultiplier),
      id: `shelter-${i}-${matched.name.toLowerCase().replace(/\s+/g, '-')}`,
      mapsUrl: buildGoogleMapsUrl(s.name, matched.name),
    }))
    .sort((a, b) => {
      if (a.category === travelerCategory && b.category !== travelerCategory) return -1;
      if (b.category === travelerCategory && a.category !== travelerCategory) return 1;
      return 0;
    });

  const vehicleRentals: VehicleRental[] = matched.vehicles.map((v, i) => ({
    ...v,
    ratePerDayINR: Math.round(v.ratePerDayINR * budgetMultiplier),
    id: `veh-${i}-${Date.now()}`,
  }));

  return assembleTripPlan({
    destinationName: matched.name,
    region: matched.region,
    tagline: matched.tagline,
    days,
    budgetAmount,
    currency,
    travelerCategory,
    personCount,
    preferences,
    placesToVisit,
    restaurants,
    roomShelters,
    vehicleRentals,
    dataSource: 'offline',
    sourceAttribution: 'Offline Curated Cache',
  });
}

function mapLiveStayToShelter(
  stay: LiveDestinationData['shelters'][number],
  idx: number,
  placeName: string,
  isIndia: boolean,
  budgetMultiplier: number
): RoomShelter {
  let category: TravelerCategory = 'couple';
  let type = 'Boutique Hotel Room';
  let baseNightINR = isIndia ? 3400 : 8800;
  let maxGuests = 2;
  let safetyNote = 'Verified reception & central access';

  if (stay.stayKind === 'hostel' || stay.stayKind === 'guest_house') {
    category = idx % 2 === 0 ? 'solo' : 'friends';
    type = stay.stayKind === 'hostel' ? 'Group Hostel / Private Pods' : 'Cozy Guest House / Villa';
    baseNightINR = isIndia ? (stay.stayKind === 'hostel' ? 950 : 1900) : stay.stayKind === 'hostel' ? 2800 : 5200;
    maxGuests = stay.stayKind === 'hostel' ? 4 : 3;
    safetyNote = 'Keycard / reception check-in & traveler-friendly zone';
  } else if (stay.stayKind === 'resort' || stay.stayKind === 'apartment') {
    category = idx % 2 === 0 ? 'family' : 'friends';
    type = stay.stayKind === 'resort' ? 'Group & Family Resort Suite' : 'Serviced Group Apartment';
    baseNightINR = isIndia ? 5200 : 12500;
    maxGuests = 6;
    safetyNote = 'Spacious multi-bed wing & 24/7 security';
  } else if (idx % 3 === 1) {
    category = 'family';
    type = 'Family Deluxe Room';
    baseNightINR = isIndia ? 4400 : 10500;
    maxGuests = 4;
  } else if (idx % 3 === 2) {
    category = 'solo';
    type = 'Private Standard Single';
    baseNightINR = isIndia ? 2200 : 6200;
    maxGuests = 1;
  }

  return {
    id: `live-shelter-${idx}-${Date.now()}`,
    name: stay.name,
    destination: placeName,
    area: stay.area,
    distanceFromCenter: stay.distanceFromCenter,
    category,
    type,
    pricePerNightINR: Math.round((stay.priceHintINR || baseNightINR) * budgetMultiplier),
    rating: stay.stars ? Math.min(4.9, 4.1 + stay.stars * 0.16) : 4.6,
    amenities: stay.amenities,
    maxGuests,
    description: stay.description,
    safetyNote,
    lat: stay.lat,
    lon: stay.lon,
    formattedAddress: stay.formattedAddress,
    userRatingCount: stay.userRatingCount,
    phone: stay.phone,
    websiteUri: stay.websiteUri,
    openingHours: stay.openingHours,
    mapsUrl: stay.mapsUrl,
  };
}

function assembleTripPlan(input: {
  destinationName: string;
  region: string;
  tagline: string;
  days: number;
  budgetAmount: number;
  currency: CurrencyCode;
  travelerCategory: TravelerCategory;
  personCount?: number;
  preferences?: string;
  placesToVisit: PlaceToVisit[];
  restaurants: Restaurant[];
  roomShelters: RoomShelter[];
  vehicleRentals: VehicleRental[];
  dataSource: 'live' | 'offline';
  sourceAttribution: string;
}): GeneratedTrip {
  const {
    destinationName,
    region,
    tagline,
    days,
    budgetAmount,
    currency,
    travelerCategory,
    personCount = travelerCategory === 'solo' ? 1 : travelerCategory === 'couple' ? 2 : 4,
    preferences,
    placesToVisit,
    restaurants,
    roomShelters,
    vehicleRentals,
    dataSource,
    sourceAttribution,
  } = input;

  const people = Math.max(1, personCount);
  const mealFactor = people / 2;
  const roomsNeeded = Math.max(1, Math.ceil(people / Math.max(1, roomShelters[0]?.maxGuests || 2)));

  const dayThemes = [
    'Arrival, Signature Landmark & Local Dining',
    'Cultural Highlights & Culinary Discovery',
    'Scenic Horizons, Markets & Sunset Views',
    'Nature Excursion & Evening Promenade',
    'Slow Morning Exploration & Departure',
  ];

  const primaryStay = roomShelters[0];
  const primaryVehicle = vehicleRentals[0];

  const itinerary: ItineraryDay[] = Array.from({ length: days }, (_, idx) => {
    const dayNum = idx + 1;
    const morningPlace = placesToVisit[idx % placesToVisit.length];
    const afternoonPlace = placesToVisit[(idx + 1) % placesToVisit.length];
    const restLunch = restaurants[idx % restaurants.length];
    const restDinner = restaurants[(idx + 1) % restaurants.length];

    const morningCost =
      (morningPlace?.entryFeeINR || 0) * people +
      Math.round((primaryVehicle?.ratePerDayINR || 600) * 0.5);
    const afternoonCost =
      (afternoonPlace?.entryFeeINR || 0) * people +
      Math.round((restLunch?.avgCostForTwoINR || 900) * mealFactor);
    const eveningCost =
      Math.round((restDinner?.avgCostForTwoINR || 1100) * mealFactor) +
      (dayNum < days ? (primaryStay?.pricePerNightINR || 2800) * roomsNeeded : 0);

    const activities = [
      {
        timeOfDay: 'Morning' as const,
        title: morningPlace ? `Explore ${morningPlace.name}` : `Morning Walk in ${destinationName}`,
        description: morningPlace
          ? `${morningPlace.description} (${morningPlace.timings})`
          : `Start your morning exploring ${destinationName}.`,
        estimatedCostINR: morningCost,
        location: morningPlace?.name || destinationName,
      },
      {
        timeOfDay: 'Afternoon' as const,
        title:
          restLunch && afternoonPlace
            ? `Lunch at ${restLunch.name} & ${afternoonPlace.name}`
            : `Afternoon Sightseeing in ${destinationName}`,
        description:
          restLunch && afternoonPlace
            ? `Dine at ${restLunch.name} (${restLunch.cuisine} · ${restLunch.area}), then visit ${afternoonPlace.name} (${afternoonPlace.duration}).`
            : `Enjoy local dining and visit landmarks in ${destinationName}.`,
        estimatedCostINR: afternoonCost,
        location: restLunch && afternoonPlace ? `${restLunch.area} → ${afternoonPlace.name}` : destinationName,
      },
      {
        timeOfDay: 'Evening' as const,
        title:
          dayNum < days && primaryStay
            ? `Dinner at ${restDinner?.name || 'Local Kitchen'} & Stay at ${primaryStay.name}`
            : `Evening Meal at ${restDinner?.name || 'Local Kitchen'}`,
        description:
          dayNum < days && primaryStay
            ? `Enjoy ${restDinner?.specialty || 'local specialties'} at ${restDinner?.name || destinationName}, then rest at ${primaryStay.name} (${primaryStay.area}).`
            : `Wrap up your trip with dinner at ${restDinner?.name || destinationName} before heading to your departure hub.`,
        estimatedCostINR: eveningCost,
        location: dayNum < days && primaryStay ? primaryStay.area : restDinner?.area || destinationName,
      },
    ];

    return {
      day: dayNum,
      theme: dayThemes[idx % dayThemes.length],
      activities,
      dayTotalINR: morningCost + afternoonCost + eveningCost,
    };
  });

  const estimatedTotalINR = itinerary.reduce((acc, d) => acc + d.dayTotalINR, 0);

  return {
    id: `trip-${Date.now()}`,
    destination: destinationName,
    region,
    tagline,
    days,
    budgetAmount,
    currency,
    travelerCategory,
    personCount: people,
    estimatedTotalINR,
    placesToVisit,
    restaurants,
    roomShelters,
    vehicleRentals,
    itinerary,
    preferences: preferences?.trim() || undefined,
    dataSource,
    sourceAttribution,
    createdAt: new Date().toISOString(),
  };
}

export async function generateCompleteTripAsync(params: {
  destination: string;
  budgetAmount: number;
  currency: CurrencyCode;
  days: number;
  travelerCategory: TravelerCategory;
  personCount?: number;
  preferences?: string;
}): Promise<GeneratedTrip> {
  const {
    destination,
    budgetAmount,
    currency,
    days,
    travelerCategory,
    personCount = travelerCategory === 'solo' ? 1 : travelerCategory === 'couple' ? 2 : 4,
    preferences,
  } = params;
  const cleanDest = destination.trim();
  const normalized = cleanDest.toLowerCase();
  const curatedMatch =
    POPULAR_DESTINATIONS.find((d) => d.name.toLowerCase() === normalized) ||
    POPULAR_DESTINATIONS.find((d) => normalized.includes(d.name.toLowerCase()));

  const budgetINR = Math.max(convertToINR(budgetAmount, currency), 3000);
  const perDayBudgetINR = Math.round(budgetINR / Math.max(days, 1));
  const budgetMultiplier =
    perDayBudgetINR < 3000 ? 0.72 : perDayBudgetINR > 12000 ? 1.35 : 1.0;

  const liveData = await fetchLiveDestinationData(cleanDest, preferences);

  if (isGeminiConfigured()) {
    const geminiTrip = await generateTripWithGemini({
      destination: cleanDest,
      budgetINR,
      budgetAmount,
      currency,
      days,
      travelerCategory,
      personCount,
      preferences,
      liveContext: liveData,
    });
    if (geminiTrip) {
      const refinedShelters = await refineHotelPricesWithGemini(
        geminiTrip.destination,
        geminiTrip.roomShelters
      );
      return {
        ...geminiTrip,
        roomShelters: refinedShelters,
      };
    }
  }

  if (!liveData) {
    if (curatedMatch) {
      return generateCompleteTrip(params);
    }
    throw new Error(
      `Could not find live internet data for "${cleanDest}". Please check the spelling of the city/place or your internet connection.`
    );
  }

  const placeName = liveData.place.name;
  const isIndia = liveData.place.countryCode === 'in';

  // Build real Places to Visit (merge live results first, top up with curated if matched & sparse)
  const placesToVisit: PlaceToVisit[] = liveData.attractions.map((a, i) => ({
    id: `live-place-${i}-${Date.now()}`,
    name: a.name,
    category: a.category,
    description: a.description,
    timings: a.timings,
    entryFeeINR: a.entryFeeINR,
    rating: a.rating,
    duration: a.duration,
    bestTime: a.bestTime,
    lat: a.lat,
    lon: a.lon,
    formattedAddress: a.formattedAddress,
    userRatingCount: a.userRatingCount,
    phone: a.phone,
    websiteUri: a.websiteUri,
    mapsUrl: a.mapsUrl,
    infoUrl: a.infoUrl,
  }));

  if (curatedMatch && placesToVisit.length < 4) {
    for (const p of curatedMatch.places) {
      if (!placesToVisit.some((lp) => lp.name.toLowerCase() === p.name.toLowerCase())) {
        placesToVisit.push({
          ...p,
          id: `cur-place-${placesToVisit.length}-${Date.now()}`,
          mapsUrl: buildGoogleMapsUrl(p.name, placeName),
        });
      }
    }
  }

  // Build real Restaurants
  const restaurants: Restaurant[] = liveData.restaurants.map((r, i) => ({
    id: `live-rest-${i}-${Date.now()}`,
    name: r.name,
    cuisine: r.cuisine,
    specialty: r.specialty,
    avgCostForTwoINR: Math.round(r.avgCostForTwoINR * budgetMultiplier),
    rating: r.rating,
    area: r.area,
    dietary: r.dietary,
    lat: r.lat,
    lon: r.lon,
    formattedAddress: r.formattedAddress,
    userRatingCount: r.userRatingCount,
    phone: r.phone,
    websiteUri: r.websiteUri,
    mapsUrl: r.mapsUrl,
  }));

  if (curatedMatch && restaurants.length < 3) {
    for (const r of curatedMatch.restaurants) {
      if (!restaurants.some((lr) => lr.name.toLowerCase() === r.name.toLowerCase())) {
        restaurants.push({
          ...r,
          avgCostForTwoINR: Math.round(r.avgCostForTwoINR * budgetMultiplier),
          id: `cur-rest-${restaurants.length}-${Date.now()}`,
          mapsUrl: buildGoogleMapsUrl(r.name, placeName),
        });
      }
    }
  }

  // Build real Shelters
  const roomShelters: RoomShelter[] = liveData.shelters.map((s, i) =>
    mapLiveStayToShelter(s, i, placeName, isIndia, budgetMultiplier)
  );

  if (curatedMatch && roomShelters.length < 3) {
    for (const s of curatedMatch.shelters) {
      if (!roomShelters.some((ls) => ls.name.toLowerCase() === s.name.toLowerCase())) {
        roomShelters.push({
          ...s,
          destination: placeName,
          pricePerNightINR: Math.round(s.pricePerNightINR * budgetMultiplier),
          id: `cur-shelter-${roomShelters.length}-${Date.now()}`,
          mapsUrl: buildGoogleMapsUrl(s.name, placeName),
        });
      }
    }
  }

  roomShelters.sort((a, b) => {
    if (a.category === travelerCategory && b.category !== travelerCategory) return -1;
    if (b.category === travelerCategory && a.category !== travelerCategory) return 1;
    return 0;
  });

  // Build Vehicle Rentals anchored to real OSM transit hubs / stations / airports found near the destination
  const primaryHub =
    liveData.transitHubs.find((h) => h.kind === 'train' || h.kind === 'bus')?.name ||
    `${placeName} Central Transit Hub`;
  const airportHub =
    liveData.transitHubs.find((h) => h.kind === 'airways')?.name ||
    `${placeName} Regional Airport / Downtown`;
  const rentalHub =
    liveData.transitHubs.find((h) => h.kind === 'rental')?.name || primaryHub;

  const vehicleRentals: VehicleRental[] = curatedMatch
    ? curatedMatch.vehicles.map((v, i) => ({
        ...v,
        ratePerDayINR: Math.round(v.ratePerDayINR * budgetMultiplier),
        id: `veh-${i}-${Date.now()}`,
      }))
    : [
        {
          id: `veh-0-${Date.now()}`,
          vehicleType: isIndia ? 'Two-Wheeler / E-Bike' : 'City E-Bike / Transit Pass',
          modelExample: isIndia ? 'Honda Activa / Ather EV' : 'City Bike / Day Metro Pass',
          ratePerDayINR: Math.round((isIndia ? 500 : 1200) * budgetMultiplier),
          capacity: '1–2 Riders',
          fuelPolicy: 'Self Fuel / Charge',
          rentalHub,
          idealFor: 'Solo travelers & couples exploring local lanes',
          depositINR: isIndia ? 1000 : 0,
        },
        {
          id: `veh-1-${Date.now()}`,
          vehicleType: 'Compact AC Car',
          modelExample: isIndia ? 'Swift / Baleno / Compact Sedan' : 'Compact Hatchback / Sedan',
          ratePerDayINR: Math.round((isIndia ? 1900 : 4200) * budgetMultiplier),
          capacity: '4 Passengers',
          fuelPolicy: 'Full-to-Full',
          rentalHub: airportHub,
          idealFor: 'Small families & comfortable day trips',
          depositINR: isIndia ? 3000 : 6000,
        },
        {
          id: `veh-2-${Date.now()}`,
          vehicleType: 'Touring SUV / Chauffeur Cab',
          modelExample: isIndia ? 'Innova Crysta / Ertiga' : '7-Seater MPV / Private Van',
          ratePerDayINR: Math.round((isIndia ? 3200 : 6800) * budgetMultiplier),
          capacity: '6–7 Passengers',
          fuelPolicy: 'Chauffeur or Self-Drive',
          rentalHub: primaryHub,
          idealFor: 'Families & multi-stop sightseeing',
          depositINR: isIndia ? 4000 : 8000,
        },
      ];

  const refinedRoomShelters = await refineHotelPricesWithGemini(placeName, roomShelters);

  return assembleTripPlan({
    destinationName: placeName,
    region: liveData.place.regionLabel,
    tagline: liveData.tagline,
    days,
    budgetAmount,
    currency,
    travelerCategory,
    personCount,
    preferences,
    placesToVisit,
    restaurants,
    roomShelters: refinedRoomShelters,
    vehicleRentals,
    dataSource: 'live',
    sourceAttribution: 'Live Internet Data · Wikivoyage, Wikipedia & OpenStreetMap',
  });
}
