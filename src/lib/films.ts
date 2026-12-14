export const films = [
  [
    "sleigh",
    "A Christmas Wish",
    "Christmas",
    "Take us on a magical sleigh ride above a snowy village on Christmas Eve. Make it a warm 3D animated family movie.",
  ],
  [
    "vows",
    "Forever Begins",
    "Wedding",
    "Spin us around in the golden light of our wedding day as the veil brushes past the camera.",
  ],
  [
    "coast",
    "Paws in the Surf",
    "Pets",
    "Follow my dog racing through turquoise waves at sunset. Capture every splash in slow motion.",
  ],
  [
    "dawn",
    "Above Cappadocia",
    "Travel",
    "Show us watching colorful balloons rise over Cappadocia at sunrise. Lift the camera over our shoulders.",
  ],
  [
    "dragon",
    "The Sky Rider",
    "Fantasy",
    "Turn my child into the hero of an animated adventure on a fluffy flying dragon above the clouds.",
  ],

  [
    "quake",
    "Fault Line",
    "Disaster fiction",
    "A fictional earthquake hits Manhattan. Follow two commuters helping each other as the pavement cracks. Add an AI fiction label.",
  ],
  [
    "rome",
    "Imperial Rome",
    "History",
    "Explain how Augustus became the first Roman emperor and how roads and grain shipments connected Rome to its provinces. Narrate over three historical scenes.",
  ],
  [
    "flight",
    "Beyond the Falls",
    "Adventure",
    "Follow a red-cloaked explorer on a sapphire dragon through waterfalls to a hidden city at sunset. Build to an orchestral crescendo.",
  ],
  [
    "mic",
    "After Hours",
    "Podcast",
    "A fictional comedian at a podcast microphone says ‘My first employee was a coffee machine.’ Hold for the laugh.",
  ],
  [
    "rap",
    "Neon Verse",
    "Music",
    "Track an original performer in an emerald jacket rapping an original line under pink neon lights. Match the movement to a punchy beat.",
  ],
  [
    "premiere",
    "Flashbulbs",
    "Red carpet",
    "A fictional star in a sequined ruby gown turns to the cameras and blows a kiss as flashbulbs light the red carpet.",
  ],
  [
    "orbit",
    "Time in Motion",
    "Product",
    "Create a premium watch advert. Orbit the polished dial above volcanic rock. Use splashing water, warm sparks and rhythmic ticking.",
  ],
  [
    "golden-bird",
    "The Golden Bird",
    "Fantasy",
    "A wind-up golden bird opens its wings in a tiny clock shop and leaps toward the morning sunlight. Follow it with a macro camera as golden feathers flutter behind. Warm light, clocks ticking, no dialogue.",
  ],
  [
    "0",
    "Scarlet Signal",
    "Fashion",
    "Cut from a red raincoat in a crowd to a close-up of crimson glasses reflecting city lights. Finish on a single flash.",
  ],
  [
    "1",
    "Sky Whale",
    "Fantasy",
    "A tiny traveler reaches a mountain ridge as a whale breaks through the clouds. Lift the camera to follow its tail.",
  ],
  [
    "2",
    "Captain Fox",
    "Animation",
    "A fox pilot adjusts his goggles and banks his little yellow plane through a cloud. Follow the red scarf in the wind.",
  ],
  [
    "3",
    "Last Light",
    "Automotive",
    "Track a black sports car on a desert road at sunset. Cut from spinning wheels to a wide shot of the dust trail.",
  ],
  [
    "4",
    "Pearl Bloom",
    "Beauty",
    "Frame a model in pearls and white flowers against jade. Shift focus from the petals to her eyes for a beauty campaign.",
  ],
  [
    "5",
    "Lavender Orbit",
    "Sci-fi",
    "Follow a lone astronaut through lavender fields toward a giant rose moon. End with a second set of footprints.",
  ],
  [
    "winter",
    "The Secret Box",
    "Christmas",
    "In a snowy village, a child and a fox open an enchanted box. Warm golden light paints their faces. Slowly reveal a miniature world inside.",
  ],
  [
    "espresso",
    "Espresso Pursuit",
    "Comedy",
    "A tiny porcelain caf\u00e9 owner and a nervous sea captain chase a runaway pastry van through a sunny city. Cut between the dashboard and the speeding wheels.",
  ],
  [
    "reboot",
    "Wake Protocol",
    "Sci-fi",
    "In a neon repair shop, a maker powers up a handmade android. A green scanner crosses its eyes and the first message appears on a vintage monitor.",
  ],
  [
    "helmet",
    "The Lucky Helmet",
    "Dark comedy",
    "An eccentric cyclist finally buys a bright yellow helmet. Follow the exchange at the counter, then cut to a delighted close-up under the helmet.",
  ],
  [
    "dash",
    "Late for Latte",
    "Comedy",
    "An animated coffee cup in a red dress hears a surprising announcement. Close in on her eyes, then follow her sprint down a bright hallway.",
  ],
  [
    "linked",
    "The Connection",
    "Sci-fi",
    "A tinkerer tries to connect a vintage computer to a silent robot. Cut between the flickering cursor, a green indicator light and an unexpected reaction.",
  ],
  [
    "wish",
    "Window Shopping",
    "Dark comedy",
    "An eccentric collector spots his dream purchase in a shop window. Cut from his reflection to the price tag, then his tiny jar of coins.",
  ],
  [
    "caught",
    "Caught in the Act",
    "Comedy",
    "A nervous wooden waiter tries to hide a sparkling dessert just as the caf\u00e9 inspector arrives. Freeze on their surprised expressions.",
  ],
  [
    "glow",
    "Screen Glow",
    "Sci-fi",
    "A coder types a final command under red neon. Green light reflects across a face as a phone lights up with a mysterious invitation.",
  ],
  [
    "tiny",
    "Tiny Companion",
    "Dark comedy",
    "In a little sunlit kitchen, a palm-sized creature inches across the table and curls up on a fingertip. Use a low macro shot and warm afternoon light.",
  ],
  [
    "seaside",
    "One Scoop",
    "Dark comedy",
    "A miniature stowaway peeks out from behind an ice cream cone at the beach. Cut to its secret hiding place in an oversized front pocket.",
  ],
];
export const highlights: Record<
  string,
  { duration: number; portrait: boolean }
> = {
  espresso: { duration: 6, portrait: true },
  reboot: { duration: 8, portrait: false },
  helmet: { duration: 7, portrait: false },
  tiny: { duration: 5, portrait: false },
  dash: { duration: 6, portrait: true },
  linked: { duration: 9, portrait: false },
  wish: { duration: 6, portrait: false },
  caught: { duration: 7, portrait: true },
  seaside: { duration: 5, portrait: false },
  glow: { duration: 6, portrait: false },
};
export function sampleLabel(id: string) {
  if (["helmet", "wish", "tiny", "seaside"].includes(id))
    return "Grotlings · Excerpt";
  if (["reboot", "linked", "glow"].includes(id)) return "Upgrade · Excerpt";
  if (highlights[id]) return "Film excerpt";
  if (concepts.includes(id)) return "Concept";
  return id === "orbit" ? "HappyWan Prime" : "HappyWan";
}
export const concepts = ["0", "1", "2", "3", "4", "5", "winter"];
export const genres: Record<string, string[]> = {
  "New cuts": [],
  Comedy: ["Comedy", "Dark comedy"],
  Family: ["Christmas", "Wedding", "Pets"],
  "Fashion & ads": ["Fashion", "Automotive", "Beauty", "Product"],
  Animation: [
    "Animation",
    "Comedy",
    "Dark comedy",
    "Sci-fi",
    "Christmas",
    "Adventure",
    "Fantasy",
  ],
  Creators: ["Podcast", "Music", "Red carpet", "Product"],
  "Sci-fi & action": ["Sci-fi", "Adventure", "Disaster fiction", "Automotive"],
  "Travel & history": ["Travel", "History"],
  Concepts: [],
};

const durations: Record<string, number> = {
  sleigh: 10,
  rome: 15,
  "golden-bird": 4,
};
export function seconds(id: string) {
  if (highlights[id]) return highlights[id].duration;
  return concepts.includes(id) ? 6 : (durations[id] ?? 5);
}

export function storyCategory(id?: string): import("./categories").CategoryKey {
  const categories: Record<string, import("./categories").CategoryKey> = {
    vows: "wedding",
    coast: "pets",
    dawn: "travel",
    rome: "history",
    orbit: "product",
    mic: "events",
    rap: "events",
    premiere: "events",
    quake: "books",
    flight: "books",
    dragon: "books",
    "0": "brand",
    "1": "nature",
    "2": "books",
    "3": "product",
    "4": "brand",
    "5": "books",
  };
  if (id && highlights[id]) return "books";
  return categories[id || ""] || "family";
}
