// Seed data — the same 10 DEMO companions from the MeetMyMitra Muse app.
// All profiles are clearly-labelled demo profiles. No real people.
export const SERVICES = [
  "Elder visit",
  "Friend visit",
  "Outing & cinema",
  "House check & care",
  "Hospital escort",
  "Errands & medicines",
];

export const PLANS = [
  { id: "monthly-1", name: "Monthly 1 visit", price: 1799, per: "/month", desc: "One caring visit every month. Perfect for a monthly check-in on parents." },
  { id: "weekly-1", name: "Weekly 1 visit", price: 5999, per: "/month", desc: "One visit every week with the same trusted Mitra, photo + GPS proof each time." },
  { id: "weekly-2", name: "Weekly 2 visits", price: 10999, per: "/month", desc: "Two visits every week — company, errands and house care covered." },
  { id: "custom", name: "Custom plan", price: 0, per: "", desc: "Daily visits, hospital stays, festival help or anything else. Tell us, we will plan it with you." },
];

export const COMPANIONS = [
  { id: 1, name: "Ananya Menon", age: 29, city: "Kochi", area: "Kakkanad", gender: "Female", languages: "Malayalam, English, Hindi", services: ["Elder visit", "Hospital escort", "Errands & medicines"], pricePerHour: 499, rating: 4.9, visits: 132, verified: true, pccState: "Kerala", available: "Today, 9 AM – 8 PM", bio: "Former hospital front-desk executive. Loves old Malayalam songs, chess and long chai conversations." },
  { id: 2, name: "Rahul Verma", age: 31, city: "Delhi", area: "Lajpat Nagar", gender: "Male", languages: "Hindi, English, Punjabi", services: ["Elder visit", "Outing & cinema", "House check & care"], pricePerHour: 449, rating: 4.8, visits: 98, verified: true, pccState: "Delhi", available: "Today, 8 AM – 9 PM", bio: "Patient listener and morning-walk partner. Helps with bank visits, bills and garden time." },
  { id: 3, name: "Priya Deshmukh", age: 27, city: "Mumbai", area: "Andheri West", gender: "Female", languages: "Marathi, Hindi, English", services: ["Friend visit", "Outing & cinema", "Errands & medicines"], pricePerHour: 599, rating: 5.0, visits: 164, verified: true, pccState: "Maharashtra", available: "Tomorrow, 10 AM – 8 PM", bio: "Book-club host and theatre lover. Great company for cinema, cafes and evening walks by the sea." },
  { id: 4, name: "Arjun Nair", age: 26, city: "Bengaluru", area: "Indiranagar", gender: "Male", languages: "English, Kannada, Malayalam, Hindi", services: ["Friend visit", "House check & care", "Errands & medicines"], pricePerHour: 449, rating: 4.9, visits: 87, verified: true, pccState: "Karnataka", available: "Today, 9 AM – 9 PM", bio: "Tech-support whiz for video calls and phones. Also a patient board-game and cricket companion." },
  { id: 5, name: "Meera Krishnan", age: 34, city: "Chennai", area: "Mylapore", gender: "Female", languages: "Tamil, English", services: ["Elder visit", "Hospital escort", "House check & care"], pricePerHour: 499, rating: 4.9, visits: 201, verified: true, pccState: "Tamil Nadu", available: "Today, 7 AM – 7 PM", bio: "Trained in elder care basics. Temple visits, filter coffee and Carnatic music are her happy place." },
  { id: 6, name: "Vikram Reddy", age: 30, city: "Hyderabad", area: "Banjara Hills", gender: "Male", languages: "Telugu, Hindi, English", services: ["Hospital escort", "Errands & medicines", "Elder visit"], pricePerHour: 549, rating: 4.8, visits: 76, verified: true, pccState: "Telangana", available: "Tomorrow, 8 AM – 8 PM", bio: "Calm in hospitals, careful with reports and medicines. Drives elders safely to appointments." },
  { id: 7, name: "Sneha Patil", age: 28, city: "Pune", area: "Kothrud", gender: "Female", languages: "Marathi, Hindi, English", services: ["Friend visit", "Outing & cinema", "Elder visit"], pricePerHour: 449, rating: 4.9, visits: 112, verified: true, pccState: "Maharashtra", available: "Today, 10 AM – 8 PM", bio: "Yoga instructor and storyteller. Gentle stretches, garden walks and movie afternoons." },
  { id: 8, name: "Debanjan Roy", age: 33, city: "Kolkata", area: "Salt Lake", gender: "Male", languages: "Bengali, Hindi, English", services: ["Elder visit", "House check & care", "Friend visit"], pricePerHour: 399, rating: 4.7, visits: 64, verified: true, pccState: "West Bengal", available: "Today, 9 AM – 8 PM", bio: "Adda specialist. Newspapers, Rabindra Sangeet and mishti runs for senior citizens." },
  { id: 9, name: "Lakshmi Pillai", age: 38, city: "Thiruvananthapuram", area: "Vazhuthacaud", gender: "Female", languages: "Malayalam, English, Tamil", services: ["Elder visit", "Hospital escort", "House check & care"], pricePerHour: 499, rating: 5.0, visits: 238, verified: true, pccState: "Kerala", available: "Today, 8 AM – 7 PM", bio: "Two decades of caring for elders in the family. Cooking together, prayers and evening walks." },
  { id: 10, name: "Karan Singh", age: 25, city: "Jaipur", area: "Malviya Nagar", gender: "Male", languages: "Hindi, English", services: ["Outing & cinema", "Friend visit", "Errands & medicines"], pricePerHour: 399, rating: 4.8, visits: 53, verified: true, pccState: "Rajasthan", available: "Tomorrow, 9 AM – 9 PM", bio: "Energetic outing partner for markets, heritage walks and first-day movie shows." },
];

export function seedState() {
  return {
    companions: COMPANIONS,
    bookings: [
      {
        id: 1, companionId: 3, companionName: "Priya Deshmukh", customerName: "Dev",
        service: "Elder visit", city: "Mumbai", visitDate: "2026-12-09", visitTime: "10:00",
        durationHours: 2, amount: 1198, status: "Visit completed",
        paymentStatus: "Not paid — escrow pending",
        checkin: "GPS check-in recorded (demo location, Mumbai)",
        checkout: "GPS check-out recorded (demo location, Mumbai)",
        proofNote: "Photo proof submitted: visit completed as planned",
        rating: 0, notes: "", genderPref: "Any", createdAt: new Date("2026-12-08T20:45:00.825Z").toISOString(),
      },
    ],
    messages: [
      { id: 1, bookingId: 1, sender: "MeetMyMitra", text: "Booking requested with Priya Deshmukh. Chat here only — phone numbers are never shared. This chat is monitored for safety.", flagged: false, createdAt: new Date("2026-12-08T20:45:00.873Z").toISOString() },
    ],
    applications: [],
    subscriptions: [],
    sos: [],
    users: [], sessions: [], emailOtps: [], referrals: [], notifications: [], favourites: [], reviews: [], payouts: [],
    counters: { booking: 2, message: 2, application: 1, subscription: 1, sos: 1, user: 1, otp: 1, referral: 1, notification: 1, review: 1, payout: 1 },
  };
}
