// What each exercise works: the main muscles, then the ones that help.
import { nearest } from "./core.js";

/** "main | helpers: exercises". Every exercise in exercises.js is here once; web-tools/progress-checks.mjs proves it. */
const table = `
Quads: Leg extension; Single-leg extension; Sissy squat; Straight leg raise
Hamstrings: Leg curl; Seated leg curl; Lying leg curl; Single-leg curl; Standing leg curl; Heel slide
Hamstrings | Glutes: Nordic hamstring curl; Lying hamstring walkout; Towel hamstring curl; Stability ball hamstring curl; Glute-ham raise
Quads, Glutes | Hamstrings: Leg press; Single-leg press; Squat; Hack squat; Machine hack squat; Reverse hack squat; Pendulum squat; Machine squat; Smith machine squat; Belt squat; Back squat; Box squat; Pause squat; Lunge; Walking lunge; Reverse lunge; Split squat; Bulgarian split squat; Smith machine Bulgarian split squat; Smith machine reverse lunge; Smith machine split squat; Front-foot elevated split squat; Deficit reverse lunge; Smith machine lunge; Barbell lunge; Dumbbell lunge; Step up; Bodyweight squat; Landmine squat; TRX squat; Banded squat; Skater squat; Single-leg box squat; Assisted pistol squat; Pistol squat; Shrimp squat; Step-down; Sit to stand
Quads, Glutes | Abs: Front squat; Goblet squat; Heel-elevated goblet squat; Zercher squat
Quads, Glutes | Shoulders, Abs: Overhead squat
Quads, Glutes | Calves: Jump squat; Box jump; Broad jump
Quads | Glutes: Wall sit
Quads, Glutes, Inner thighs | Hamstrings: Dumbbell sumo squat; Sumo squat; Cossack squat
Quads, Glutes | Inner thighs: Dumbbell lateral lunge; Lateral lunge
Glutes, Quads | Outer hips: Dumbbell curtsy lunge; Curtsy lunge
Calves: Calf raise; Standing calf raise; Seated calf raise; Donkey calf raise; Leg press calf raise; Single-leg calf raise; Smith machine calf raise
Shins: Tibialis raise
Outer hips | Glutes: Hip abduction; Cable standing hip abduction; Side-lying hip abduction; Side-lying leg raise; Banded standing hip abduction; Banded seated hip abduction; Clamshell; Banded clamshell; Fire hydrant; Banded fire hydrant; Banded lateral walk; Banded monster walk; Multi-hip machine
Inner thighs: Hip adduction; Cable standing hip adduction
Inner thighs | Obliques: Copenhagen plank
Hip flexors: Standing hip flexion; Seated march
Hip flexors | Quads: Leg swings
Glutes | Hamstrings: Hip thrust; Glute bridge; Glute kickback; Cable kickback; Single-leg glute bridge; Barbell glute bridge; Dumbbell glute bridge; Dumbbell hip thrust; Smith machine hip thrust; Machine hip thrust; Single-leg hip thrust; Glute bridge march; Donkey kick; Banded donkey kick; Banded kickback; Banded glute bridge
Glutes | Outer hips: Frog pump; Banded frog pump; Banded hip thrust; Hip airplane
Glutes | Calves, Outer hips: Single-leg balance; Balance board
Hamstrings, Glutes | Lower back: Romanian deadlift; Single-leg Romanian deadlift; Smith machine Romanian deadlift; Dumbbell Romanian deadlift; Kettlebell Romanian deadlift; Landmine Romanian deadlift; Barbell good morning; Stiff-leg deadlift; Cable pull-through
Glutes, Hamstrings | Lower back: Glute-focused back extension; Reverse hyperextension
Glutes, Hamstrings | Lower back, Abs: Kettlebell swing
Lower back, Glutes, Hamstrings | Back, Forearms: Deadlift; Deficit deadlift; Kettlebell deadlift; Smith machine deadlift
Glutes, Quads | Hamstrings, Lower back: Trap bar deadlift
Glutes, Quads, Inner thighs | Hamstrings, Lower back: Sumo deadlift; Dumbbell sumo deadlift
Back, Lower back, Glutes | Hamstrings, Forearms: Rack pull; Block pull
Lower back | Glutes, Hamstrings: Back extension; Machine back extension; Superman; Superman hold
Chest | Shoulders, Triceps: Chest press; Bench press; Incline press; Push up; Incline dumbbell press; Dumbbell bench press; Decline bench press; Weighted push-up; Decline dumbbell press; Smith machine bench press; Landmine press; Incline push-up; Knee push-up; Wide push-up; Decline push-up; Archer push-up; Typewriter push-up; Explosive push-up; Hindu push-up; Wall push-up; Incline chest press; Decline chest press; Wide-grip chest press; Cable chest press; Floor press; Smith machine incline press; Assisted dip; Chest dip; Weighted dip; Dip; Ring dip
Chest | Shoulders: Chest fly; Cable fly; Dumbbell fly; Incline cable fly; Cable crossover; Svend press
Chest | Shoulders, Abs: Push-up shoulder tap
Triceps, Chest | Shoulders: Close-grip bench press; Diamond push-up
Shoulders | Triceps: Shoulder press; Dumbbell seated shoulder press; Arnold press; Standing dumbbell press; Overhead press; Smith machine shoulder press; Dumbbell shoulder press; Kettlebell press; Handstand push-up; Wall handstand push-up; Pike push-up; Feet-elevated pike push-up
Shoulders | Triceps, Abs: Z press; Wall walk
Shoulders | Triceps, Quads: Push press
Shoulders | Traps: Lateral raise; Cable lateral raise; Machine lateral raise; Seated lateral raise
Shoulders | Chest: Front raise; Cable front raise; Plate front raise; Shoulder internal rotation
Shoulders, Traps | Biceps: Upright row
Shoulders | Back: Shoulder external rotation; Wall slide; Arm circles; Scapular push-up
Rear shoulders | Back: Rear delt fly; Reverse pec deck; Bent-over rear delt raise; Cable rear delt fly; Prone t raise; Band pull-apart
Rear shoulders, Back | Traps, Biceps: Face pull; Banded face pull
Back, Rear shoulders | Lower back: Prone y raise; Reverse snow angel
Back | Biceps: Lat pulldown; Close-grip lat pulldown; Wide-grip lat pulldown; Neutral-grip lat pulldown; Single-arm lat pulldown; Banded lat pulldown; Seated row; Row; Machine row; Seated machine row; Close-grip seated row; Single-arm cable row; Doorway row; Towel row; Chest supported row; Seal row; Dumbbell row; Kettlebell row; Banded row
Back | Biceps, Rear shoulders: Wide-grip seated row; High row; Inverted row; TRX row; Meadows row; Smith machine row; T-bar row; Landmine row
Back | Biceps, Lower back: Barbell row; Dumbbell bent over row; Pendlay row
Back | Biceps, Abs: Renegade row; L-sit pull-up
Back | Biceps, Forearms: Pull up; Weighted pull-up; Neutral-grip pull-up; Assisted pull-up; Negative pull-up; Commando pull-up; Towel pull-up; Rope climb
Back, Biceps | Forearms: Chin-up; Assisted chin-up; Weighted chin-up; Underhand lat pulldown
Back | Triceps: Straight-arm pulldown
Back | Chest, Triceps: Pullover
Back | Chest, Triceps, Biceps: Muscle-up
Back | Forearms: Scapular pull-up; Active hang
Forearms | Back: Dead hang
Traps | Forearms: Barbell shrug; Dumbbell shrug; Machine shrug
Biceps | Forearms: Bicep curl; Preacher curl; Cable curl; Incline dumbbell curl; Concentration curl; EZ-bar curl; Spider curl; Drag curl; Barbell curl; Machine bicep curl; Bayesian curl; Seated dumbbell curl; Banded curl
Biceps, Forearms: Hammer curl; Rope hammer curl; Cross-body hammer curl; Zottman curl
Forearms | Biceps: Reverse curl
Forearms: Wrist curl; Wrist extension; Plate pinch
Triceps: Tricep pushdown; Tricep extension; Skull crusher; Rope tricep pushdown; Two dumbbell skullcrusher; Single dumbbell skullcrusher; Dumbbell overhead tricep extension; Single arm dumbbell tricep extension; Tricep kickback; Machine tricep extension; Single-arm tricep pushdown; Cable overhead tricep extension; Tate press
Triceps | Chest, Shoulders: Bench dip; Chair dip; Machine tricep dip; JM press
Forearms, Traps | Abs, Glutes: Farmer carry
Obliques, Forearms | Traps: Suitcase carry
Shoulders, Abs | Traps, Forearms: Overhead carry
Abs: Crunch; Cable crunch; Weighted crunch; Machine crunch; Decline crunch; Stability ball crunch; Dead bug; Banded dead bug; Stomach vacuum
Abs | Hip flexors: Sit up; Reverse crunch; Hanging leg raise; Hanging knee raise; Captain's chair knee raise; Hollow body hold; Hollow rock; V-up; Flutter kick; Lying leg raise; Toe touch; Seated knee tuck; Toes to bar; Jackknife
Abs | Hip flexors, Triceps: L-sit hold
Abs | Shoulders: Plank; Plank shoulder tap; Plank jack; Ab wheel rollout
Abs | Shoulders, Quads: Bear plank; Bear crawl; Mountain climber
Abs | Shoulders, Hamstrings: Inchworm
Abs | Back, Hip flexors: Dragon flag
Abs, Lower back | Glutes: Bird dog
Obliques | Abs: Side plank; Side plank hip dip; Russian twist; Weighted Russian twist; Medicine ball twist; Pallof press; Half-kneeling Pallof press; Cable Pallof hold; Banded Pallof press; Cable woodchop; Banded woodchop; Dumbbell side bend; Oblique crunch; Torso rotation machine; Torso twists; Heel tap; Windshield wiper
Abs, Obliques | Hip flexors: Bicycle crunch
Triceps, Shoulders | Glutes, Abs: Crab walk
Full body: Burpee; Half burpee; Squat thrust; Sprawl; Wall ball; Thruster; Clean; Clean and jerk; Snatch; Turkish get-up; Kettlebell clean; Tire flip; Sledgehammer; Medicine ball slam; Battle ropes
Quads, Glutes | Calves, Hamstrings: Sled push
Back, Quads | Hamstrings, Biceps: Sled pull
Cardio: Treadmill; Elliptical; Bike; Walk; Running; Swimming; Jump rope; Assault bike; Hiking; High knees; Jumping jack; Skater hop; Lateral shuffle; Fast feet; Seal jack; Water aerobics; Water walking; Aerobics; Step aerobics; Zumba; Dancing; Kickboxing; Boxing; Bootcamp; Circuit training; HIIT; CrossFit; Sprints; Rucking; Tennis; Pickleball; Golf; Basketball; Volleyball; Soccer; Badminton; Bowling; Skiing; Ice skating; Gardening
Cardio | Glutes, Quads: Stair climber; Jacob's ladder; VersaClimber
Cardio | Back, Quads: Rowing machine
Cardio | Back, Abs: SkiErg; Kayaking; Rock climbing
Stretch: World's greatest stretch; Yoga; Tai chi; Stretching; Foam rolling; Neck stretch; Ankle circles; Downward dog
Stretch | Abs: Pilates; Reformer Pilates; Cobra stretch
Stretch | Glutes, Quads: Barre
Stretch | Back: Cat-cow stretch; Child's pose; Thread the needle
Stretch | Chest: Doorway chest stretch
Stretch | Shoulders: Cross-body shoulder stretch; Shoulder stretch
Stretch | Triceps: Tricep stretch
Stretch | Hip flexors: Kneeling hip flexor stretch; Hip circles
Stretch | Hamstrings: Hamstring stretch; Seated forward fold
Stretch | Quads: Standing quad stretch; Quad stretch
Stretch | Calves: Wall calf stretch; Calf stretch
Stretch | Inner thighs: Butterfly stretch
Stretch | Glutes: Pigeon stretch; Glute stretch`;

const list = (s) => (s ?? "").split(",").map((x) => x.trim()).filter(Boolean);
export const muscleTable = new Map();
export const twice = [];
for (const line of table.trim().split("\n")) {
  const at = line.indexOf(":"), [main, also] = line.slice(0, at).split("|"), value = { main: list(main), also: list(also) };
  for (const name of line.slice(at + 1).split(";").map((x) => x.trim())) { if (muscleTable.has(name)) twice.push(name); muscleTable.set(name, value); }
}

/** The muscles for a name, or null. A name of her own gets them from the known exercise inside it: "Seated wide grip row" is a row. */
const found = new Map();
export function muscles(name) {
  if (muscleTable.has(name)) return muscleTable.get(name);
  if (!found.has(name)) found.set(name, muscleTable.get(/\b(reverse fly|rear delt)/i.test(name) ? "Rear delt fly" : nearest(name)) ?? null); // a plain fly is chest, a reverse fly is not
  return found.get(name);
}

/** The parts of the body that make a day. */
export const parts = {
  back: new Set(["Back", "Lower back", "Traps"]), biceps: new Set(["Biceps"]), chest: new Set(["Chest"]), shoulders: new Set(["Shoulders", "Rear shoulders"]),
  legs: new Set(["Quads", "Hamstrings", "Glutes", "Calves", "Shins", "Inner thighs", "Outer hips", "Hip flexors"]),
};
