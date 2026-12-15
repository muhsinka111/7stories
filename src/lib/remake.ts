// Temporary: runs once at startup while REMAKE_RUN is set in Railway.
// Remakes the owner's Lina movie as a 30-second Hailuo cartoon and saves it to
// their studio. The normal movie worker joins the shots. Remove after use.
import { falInput, falSubmit } from "./fal";
import { pool } from "./movies";

const look =
  "2D cartoon animation with soft warm colors and clean lines, vertical 9:16. Lina is a 28-year-old Moroccan businesswoman in Istanbul with warm olive skin and a gentle face. She always wears an elegant beige hijab that fully covers her hair, and a modest long beige business outfit. Her hair is never visible. Calm, slow pacing. No on-screen text.";
const shots = [
  {
    heading: "Morning",
    body: 'Morning in her bright apartment above the Bosphorus. Lina opens the curtains and soft sunlight fills the room. She sits with coffee and breakfast, then quietly reads the Quran by the window. A calm female voice says slowly in Arabic: "صباح جديد في إسطنبول".',
  },
  {
    heading: "Work",
    body: 'Lina walks to her car in the building\'s parking garage, starts gentle music and drives along the Bosphorus. She then leads a business meeting in a modern Istanbul office, confident and smiling. A calm female voice says slowly in Arabic: "يوم مليء بالعمل والطموح".',
  },
  {
    heading: "Evening",
    body: 'Evening. Lina comes home and places her keys on the entry table, her hijab still on. She steps onto the balcony and relaxes, looking at the Bosphorus and the city lights at sunset. A calm female voice says slowly in Arabic: "وفي المساء، راحة وسكينة".',
  },
];

export async function remake() {
  const tag = "lina-cartoon-1";
  const {
    rows: [owner],
  } = await pool.query(
    "select id from seven.profiles where lower(email)=lower($1)",
    [process.env.ADMIN_EMAIL?.trim() || ""],
  );
  if (!owner) return console.warn("remake: owner not found");
  const done = await pool.query(
    "select 1 from seven.renders where owner_id=$1 and payload->>'remake'=$2",
    [owner.id, tag],
  );
  if (done.rowCount) {
    const { rows } = await pool.query(
      "select r.id,r.cost,jsonb_array_length(r.payload->'parts') as left,length(m.media) as bytes from seven.renders r left join seven.movies m using(id) where r.owner_id=$1 and r.payload->>'remake'=$2",
      [owner.id, tag],
    );
    return console.log("remake status", JSON.stringify(rows));
  }
  const prompts = shots.map((s) => look + "\n" + s.body);
  const jobs = await Promise.all(
    prompts.map((prompt) =>
      falSubmit(
        "hailuo",
        falInput("hailuo", {
          prompt,
          duration: 10,
          resolution: "720p",
          aspect: "9:16",
          style: "2D cartoon animation",
        }),
      ),
    ),
  );
  const lengths = [10, 10, 10];
  // Held at one cent so finishing refunds nothing: no credits were taken.
  const {
    rows: [r],
  } = await pool.query(
    "insert into seven.renders(owner_id,held,task,payload) values($1,1,$2,$3) returning id",
    [
      owner.id,
      jobs[0].task,
      {
        remake: tag,
        story: { title: "Lina's Day in Istanbul (cartoon)", sections: shots },
        spent: 0,
        motion: 2.4,
        model: "hailuo",
        aspect: "9:16",
        resolution: "720p",
        parts: lengths,
        lengths,
        previous: null,
        total: 30,
        prompts,
        provider: "fal",
        jobs,
      },
    ],
  );
  console.log("remake submitted", r.id);
}
