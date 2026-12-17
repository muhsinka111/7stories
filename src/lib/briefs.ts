export const briefs = [
  {
    id: "venture",
    name: "Company introduction",
    category: "brand",
    style: "documentary",
    tag: "Show the people behind the business.",
    prompt:
      "Open on the founder at work. Show the problem that sparked the company, then follow one customer using the service. End on the team and an invitation to meet them.",
  },
  {
    id: "reveal",
    name: "Seven Cola",
    category: "product",
    style: "photoreal",
    tag: "3D concept · Give a can a signature spin.",
    prompt:
      "Rotate a frosty red soda can against a ruby backdrop. Glide past floating bubbles and settle on the label.",
  },
  {
    id: "wonder",
    name: "Family adventure",
    category: "family",
    style: "storybook 3D animation",
    tag: "Give your family a starring role.",
    prompt:
      "A child opens a present by the tree. A tiny dragon jumps out and grows big enough to fly the family over the snowy village.",
  },
  {
    id: "mic",
    name: "Founder story",
    category: "brand",
    style: "documentary",
    prompt:
      "Film the founder telling the story of their first customer in a warm podcast studio. Cut to a candid reaction and back to the microphone.",
  },
  {
    id: "0",
    name: "Fashion campaign",
    category: "product",
    style: "35mm film noir with selective color",
    prompt:
      "Track my model through the city in monochrome. Keep only the outfit in color. Cut on the beat to a texture detail, then a full runway look.",
  },
  {
    id: "vows",
    name: "Wedding film",
    category: "wedding",
    style: "vintage",
    prompt:
      "Open on our hands just before the ceremony. Move through the veil into our first dance. End with a quiet laugh in golden light.",
  },
  {
    id: "rome",
    name: "History short",
    category: "history",
    style: "historical epic",
    prompt:
      "Follow a traveler through the Roman Forum as the city wakes. Explain how roads brought news and food to the capital.",
  },
  {
    id: "coast",
    name: "Pet comedy",
    category: "pets",
    style: "clay stop motion",
    prompt:
      "A dog chases a wave and decides to chase the entire sea. Keep the camera low and end with a splash straight into the lens.",
  },
  {
    id: "5",
    name: "Sci-fi trailer",
    category: "books",
    style: "retro science fiction",
    prompt:
      "A solitary explorer discovers two sets of footprints on an empty planet. Follow the second trail. Cut to black just as a shadow passes.",
  },
  {
    id: "spring",
    name: "Alps Spring",
    category: "product",
    style: "photoreal",
    tag: "3D concept · Catch the light on a glass bottle.",
    prompt:
      "Follow bubbles up an emerald bottle of sparkling water. Rotate the bottle through a ribbon of light to reveal the label.",
  },
  {
    id: "memory",
    name: "Family history",
    category: "history",
    style: "documentary",
    prompt:
      "Bring my family photograph to life. Keep the original setting and faces. Slowly move closer as two people catch each other’s eye and smile.",
  },
] as const;

// Christmas ideas, linked from /christmas. They open in the studio but are
// not catalog samples. Add family photos to star in them.
export const holidayBriefs = [
  {
    id: "xmas-morning",
    name: "Christmas morning",
    category: "family",
    style: "photoreal",
    tag: "Christmas · Your family's magical morning.",
    prompt:
      "Christmas morning in a warm living room. The children run down the stairs and freeze at the glowing tree. Snow falls past the window as the family opens one special present together, laughing, and the camera rises over the tree as fairy lights twinkle.",
  },
  {
    id: "xmas-santa",
    name: "Santa's visit",
    category: "family",
    style: "storybook 3D animation",
    tag: "Christmas · Catch Santa in your living room.",
    prompt:
      "On Christmas Eve a child tiptoes downstairs and finds Santa placing gifts under the tree. Santa smiles, puts a finger to his lips and hands the child a glowing snow globe. Outside, the sleigh lifts off over the snowy rooftops.",
  },
  {
    id: "xmas-card",
    name: "Holiday card",
    category: "family",
    style: "photoreal",
    tag: "Christmas · A moving card for grandparents.",
    prompt:
      "A cozy winter cabin at dusk. The family steps out in warm scarves, waves at the camera and holds up a sign that reads Merry Christmas. Gentle snow, golden window light, and the camera slowly pulls back over the snowy pines.",
  },
] as const;
