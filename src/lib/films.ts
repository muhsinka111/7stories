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

["quake","Fault Line","Disaster fiction","A fictional earthquake hits Manhattan. Follow two commuters helping each other as the pavement cracks. Add an AI fiction label."],
["rome","Imperial Rome","History","Explain how Augustus became the first Roman emperor and how roads and grain shipments connected Rome to its provinces. Narrate over three historical scenes."],
["flight","Beyond the Falls","Adventure","Follow a red-cloaked explorer on a sapphire dragon through waterfalls to a hidden city at sunset. Build to an orchestral crescendo."],
["mic","After Hours","Podcast","A fictional comedian at a podcast microphone says ‘My first employee was a coffee machine.’ Hold for the laugh."],
["rap","Neon Verse","Music","Track an original performer in an emerald jacket rapping an original line under pink neon lights. Match the movement to a punchy beat."],
["premiere","Flashbulbs","Red carpet","A fictional star in a sequined ruby gown turns to the cameras and blows a kiss as flashbulbs light the red carpet."],
["orbit","Time in Motion","Product","Create a premium watch advert. Orbit the polished dial above volcanic rock. Use splashing water, warm sparks and rhythmic ticking."],
  [
    "golden-bird",
    "The Golden Bird",
    "Fantasy",
    "A wind-up golden bird opens its wings in a tiny clock shop and leaps toward the morning sunlight. Follow it with a macro camera as golden feathers flutter behind. Warm light, clocks ticking, no dialogue.",
  ],
];

const durations: Record<string, number> = { sleigh: 10, rome: 15, "golden-bird": 4 };
export function seconds(id: string) {
  return durations[id] ?? 5;
}
