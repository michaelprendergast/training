// Plan data only: session definitions, order, benchmark tests, weekly template and targets.
export const WARM_LEGS=['3 min easy on a bike or rower','Ankle rocks against a wall, 10 each side','Hip 90/90 switches, 5 each side','Open books for your upper back, 5 each side','Ramp-up sets for your first lift are shown on it'];

export const S={
'leg-a':{name:'Leg day A',where:'Office gym',mins:45,kind:'lift',focus:'Heavy day: squat and hinge',warm:WARM_LEGS,ex:[
 {id:'squat',name:'Back squat',sets:3,lo:5,hi:8,rest:150,inc:10,rir:'1–3',ramp:'first',
  how:['Bar on your upper back, not your neck. Hands just outside your shoulders.','Feet shoulder width, toes turned out slightly.','Take a big breath, brace your stomach, then sit down between your hips.','Knees follow your toes. Go as deep as you can with a flat back, ideally hip crease at or below the knee.','Drive up through the middle of your foot, chest up.'],
  avoid:['Knees caving in','Heels lifting off the floor','Lower back rounding at the bottom'],
  swap:'If holding the bar bothers your shoulder, use a safety squat bar, a hack squat machine or a heavy goblet squat.',note:'Do your calf raises in the rests.'},
 {id:'rdl',name:'Romanian deadlift',sets:3,lo:6,hi:10,rest:120,inc:10,rir:'1–3',ramp:'second',
  how:['Hold a barbell or dumbbells at your thighs.','Soften your knees, then push your hips straight back.','Keep the weight close to your legs and your back flat.','Lower until you feel a strong hamstring stretch, usually around mid-shin.','Squeeze your glutes to stand up.'],
  avoid:['Squatting the weight down instead of hinging','Letting the bar drift away from your legs','Rounding your back to get lower'],
  swap:'Dumbbell Romanian deadlift, a trap bar deadlift or 45-degree back extensions.'},
 {id:'curl',name:'Seated leg curl',sets:3,lo:6,hi:10,rest:75,inc:5,rir:'0–2',
  how:['Seated machine, pad just above your heels, thigh pad snug.','Curl all the way and squeeze for a second.','Lower slowly, over 3 seconds.'],
  avoid:['Lifting your hips off the seat','Letting the weight stack drop'],swap:'Lying leg curl, stability ball leg curls or slow Nordic lowers.'},
 {id:'calf',name:'Standing calf raise',sets:3,lo:6,hi:10,rest:60,inc:10,rir:'0–2',
  how:['Balls of your feet on a step or plate, heels hanging off.','Lower all the way and pause 2 seconds in the stretch.','Rise as high as you can.','When full reps fail, finish with bottom-half reps.'],
  avoid:['Quick bouncing half reps at the top'],swap:'Smith machine calf raise, or one leg at a time holding a dumbbell.'}
]},
'leg-b':{name:'Leg day B',where:'Office gym',mins:45,kind:'lift',focus:'Easy on your back, plus soccer armour',warm:WARM_LEGS,ex:[
 {id:'press',name:'Leg press',sets:3,lo:6,hi:10,rest:120,inc:20,rir:'1–3',ramp:'first',
  how:['Feet shoulder width in the middle of the platform.','Lower until your knees reach about 90 degrees, without your lower back peeling off the pad.','Press through your whole foot and stop just short of locking your knees.'],
  avoid:['Going so deep your hips roll up off the seat','Snapping your knees straight'],swap:'Hack squat or a heavy goblet squat.',note:'Do your lat pulldowns in the rests.'},
 {id:'lat-pulldown',name:'Lat pulldown',sets:3,lo:8,hi:12,rest:60,inc:5,rir:'0–2',
  how:['Grip a bit wider than your shoulders.','Pull your shoulders down first, then the bar to your upper chest.','Return slowly to a full stretch.'],
  avoid:['Leaning way back','Yanking with momentum'],swap:'Assisted pull-up machine, or band-assisted pull-ups.',note:'Pairs with the leg press: one set in each rest.'},
 {id:'bss',name:'Bulgarian split squat',sets:3,lo:6,hi:10,rest:90,inc:5,each:true,rir:'1–3',
  how:['Rear foot laces-down on a bench, front foot about two feet ahead.','Hold dumbbells at your sides.','Drop your back knee straight down until your front thigh is about parallel.','Push up through your front heel. Do all reps on one leg, then switch.'],
  avoid:['Front heel lifting (move that foot further forward)','Bouncing out of the bottom'],
  swap:'Reverse lunges, step-ups, or a split squat with your back foot on the floor.',note:'Weight is per dumbbell.'},
 {id:'legext',name:'Leg extension',sets:3,lo:8,hi:12,rest:60,inc:5,rir:'0–2',
  how:['Knee lined up with the machine pivot, pad on your lower shins.','Straighten your legs fully and squeeze for a second.','Lower slowly, over about 3 seconds.'],
  avoid:['Swinging the weight up','Lifting your hips off the seat'],swap:'Goblet squat with heels raised, or a slow split squat.',note:'Pairs with the Nordics.'},
 {id:'nordic',name:'Nordic lowers',sets:2,lo:3,hi:6,rest:90,inc:0,unit:'bw',rir:'1–2',soccer:48,
  how:['Kneel on a pad with your ankles anchored (the lat pulldown pad, a Smith bar or a partner).','Body straight from knees to head, hips locked.','Lower forward as slowly as you can, over 4 to 5 seconds.','Catch yourself with your hands, then push back up.'],
  avoid:['Bending at the hips','Dropping fast once it gets hard'],swap:'Slow stability ball leg curls.',note:'Soccer armour: fewer hamstring injuries. Progress by lowering further under control, not by adding sets.'},
 {id:'copen',name:'Copenhagen adductor',sets:2,lo:3,hi:12,rest:45,inc:0,unit:'bw',each:true,rir:'1–2',
  how:['Lie on your side, top knee on a bench (short lever), bottom leg underneath.','Lift your hips so your body is straight, pressing down through the top knee.','Bring the bottom leg up to touch the bench, then lower slowly.'],
  avoid:['Hips sagging','Rushing the reps'],swap:'Side plank with your top knee on the bench.',note:'Soccer armour for the groin. Add 1 to 2 reps a week; at 12 to 15, move the bench to your ankle.'},
 {id:'hopstick',name:'Balance + hop-and-stick',sets:2,lo:5,hi:5,rest:30,inc:0,unit:'bw',each:true,
  how:['Stand on one leg for 30 seconds. Close your eyes once it gets easy.','Then hop sideways onto the other foot and hold the landing still for 2 seconds.','Do 5 hops each way.'],
  avoid:['Landing with your knee caving in','Wobbling straight into the next hop'],note:'Soccer armour for your ankles. Log the hops each side.'},
 {id:'scalf',name:'Seated calf raise',sets:3,lo:10,hi:15,rest:45,inc:10,rir:'0–2',
  how:['Pad on your lower thighs, balls of your feet on the platform.','Lower all the way and pause 2 seconds in the stretch.','Rise as high as you can.'],
  avoid:['Bouncing'],swap:'Calf raise on the leg press.'}
]},
'leg-home':{name:'Home leg day',where:'Home',mins:30,kind:'lift',focus:'Kettlebell legs for days with no office gym',
 warm:['10 kettlebell deadlifts','10 bodyweight squats','5 reverse lunges each leg','10 leg swings each leg'],ex:[
 {id:'rfess',name:'Rear-foot-elevated split squat',sets:3,lo:8,hi:15,rest:45,inc:0,each:true,rir:'0–2',
  how:['Back foot on the couch, front foot far enough forward that your heel stays down.','Hold the kettlebell at your chest.','Lower over 3 seconds, drop your back knee straight down, pause for a second.','Drive up through your front heel. All reps on one leg, then switch.'],
  avoid:['Front heel lifting','Bouncing out of the bottom'],note:'Too easy at 15? Do 1.5 reps (down, halfway up, down, up), then put your front foot on a step, then add a backpack.'},
 {id:'kb-sl-rdl',name:'Kettlebell single-leg RDL',sets:3,lo:8,hi:12,rest:45,inc:0,each:true,rir:'0–2',
  how:['Bell in the hand opposite your standing leg. Touch a wall for balance if you need to.','Push your free heel back as you hinge, hips square to the floor.','Lower over 3 seconds to a strong hamstring stretch, back flat.','Squeeze your glute to stand.'],
  avoid:['Hips twisting open','Rounding your back']},
 {id:'heel-goblet',name:'Heels-up goblet squat',sets:2,lo:15,hi:25,rest:60,inc:0,rir:'0–2',
  how:['Heels on a book or a 1 to 2 inch plate.','Bell at your chest, elbows down.','Lower over 3 seconds, knees forward, chest tall, then stand.'],avoid:['Rounding forward','Rushing the lowering']},
 {id:'nordic',name:'Nordic lowers',sets:2,lo:3,hi:5,rest:90,inc:0,unit:'bw',rir:'1–2',soccer:48,
  how:['Ankles under the couch, cushion under your knees.','Body straight from knees to head.','Lower forward as slowly as you can and catch yourself with your hands.'],
  avoid:['Bending at the hips'],swap:'Towel slider leg curls, 2 x 8 to 12.'},
 {id:'sl-calf',name:'Single-leg calf raise',sets:3,lo:10,hi:20,rest:30,inc:0,each:true,rir:'0–2',
  how:['One foot on a stair, heel hanging off, bell in the same-side hand.','Lower and pause 2 seconds in the stretch.','Rise high, then lower slowly.'],avoid:['Rushing the reps'],note:'Pairs with the Copenhagen.'},
 {id:'copen',name:'Copenhagen adductor',sets:2,lo:3,hi:12,rest:45,inc:0,unit:'bw',each:true,rir:'1–2',
  how:['Lie on your side, top knee on the couch, bottom leg underneath.','Lift your hips so your body is straight.','Bring the bottom leg up to touch the couch, then lower slowly.'],avoid:['Hips sagging']}
]},
'leg-lite':{name:'Legs lite',where:'Anywhere',mins:25,kind:'lift',focus:'Day before soccer: easy legs, nothing heavy',
 warm:['3 min easy on a bike, or a brisk walk','10 bodyweight squats','10 leg swings each leg'],ex:[
 {id:'bss',name:'Bulgarian split squat',sets:2,lo:8,hi:12,rest:75,inc:5,each:true,rir:'3',
  how:['Rear foot on a bench or couch, front foot about two feet ahead.','Dumbbells or the kettlebell held at your chest.','Drop your back knee straight down, then push up through your front heel.'],
  avoid:['Going to failure: stop with 3 reps left'],note:'Soccer tomorrow: stop every set with 3 reps left in the tank.'},
 {id:'press',name:'Leg press',sets:2,lo:10,hi:12,rest:75,inc:20,rir:'3',
  how:['Feet shoulder width in the middle of the platform.','Lower to about 90 degrees at the knee, press through your whole foot.'],
  avoid:['Going heavy today'],swap:'At home: heels-up goblet squat.'},
 {id:'calf',name:'Standing calf raise',sets:2,lo:10,hi:15,rest:45,inc:10,rir:'3',
  how:['Balls of your feet on a step, heels hanging off.','Lower into a stretch, rise high.'],avoid:['Bouncing'],swap:'Single-leg calf raise on a stair.'}
]},
'upper':{name:'Upper + kettlebell',where:'Home, WFH lunch',mins:30,kind:'lift',
 warm:['Band pull-aparts, 2 x 15','Band external rotations, 2 x 15 each side, elbow tucked at your side','Dead hang from the pull-up bar, 2 x as long as is comfortable','10 kettlebell deadlifts to groove the hip hinge'],ex:[
 {id:'pullup',name:'Assisted or negative pull-up',sets:3,lo:3,hi:5,rest:120,inc:0,unit:'band',
  how:['Band option: loop a band over the bar, put a knee or foot in it, and pull until your chin clears the bar.','Negative option: jump or step up to the top, then lower yourself over 3 to 5 seconds.','Start every rep by pulling your shoulders down, away from your ears.','Progress with a lighter band or a slower lowering.'],
  avoid:['Kipping or swinging','Half reps that stop short of the top'],
  note:'Write the band color or "neg" in the first box. Goal: your first strict pull-up.'},
 {id:'pushup',name:'Push-up',sets:3,lo:8,hi:15,rest:90,inc:0,unit:'bw',
  how:['Hands just wider than your shoulders, body in one straight line.','Elbows at about 45 degrees from your body, not flared out.','Lower your chest to about a fist from the floor, then press away.','Too hard? Hands on a bench. Too easy? Feet on a bench.'],
  avoid:['Hips sagging','Elbows flaring wide, which is hard on the shoulder'],note:'Stop each set about 2 reps before failure.'},
 {id:'row',name:'One-arm kettlebell row',sets:3,lo:10,hi:15,rest:60,inc:0,each:true,
  how:['One hand and knee on a bench, or a staggered stance with a hand on a chair.','Pull the bell toward your hip, not your chest.','Squeeze your shoulder blade back, then lower with control.'],
  avoid:['Twisting your torso to heave it up','Shrugging'],note:'When 15 reps is easy with the 25 lb bell, slow the lowering to 3 seconds.'},
 {id:'swing',name:'Kettlebell swing',sets:3,lo:12,hi:20,rest:60,inc:0,
  how:['Feet a bit wider than your shoulders, bell a foot in front of you.','Hike it back between your legs like a football snap.','Snap your hips forward hard. The bell floats to chest height and your arms are just ropes.','Let it fall back, hinge, and repeat.'],
  avoid:['Squatting instead of hinging','Lifting the bell with your arms','Leaning back at the top'],note:'Power comes from your hips. Good for soccer legs and conditioning.'},
 {id:'copen',name:'Copenhagen adductor',sets:2,lo:3,hi:12,rest:45,inc:0,unit:'bw',each:true,rir:'1–2',
  how:['Lie on your side, top knee on a bench or the couch (short lever), bottom leg underneath.','Lift your hips so your body is straight, pressing down through the top knee.','Bring the bottom leg up to touch the bench, then lower slowly.'],
  avoid:['Hips sagging','Rushing the reps'],swap:'Side plank with your top knee on the bench.',note:'Replaces the plank: it trains your core and protects your groin for soccer.'}
]},
'ride':{name:'Zwift ride',where:'Home, weekend morning',mins:40,kind:'cardio',
 plan:['Your ride for today is at the top of this page. It moves through three stages on its own as you log rides.','Easy rides: 35 to 40 minutes at about 80 to 105 W, heart rate 115 to 140. You can talk in full sentences. Add 4 x 15 second fast spins.','Then one Zwift Ramp Test (Ramp Test Lite is fine). Log your FTP on the Tests tab and the watts below update.','Then every week, 4 x 4: warm up 10 minutes including 2 x 1 minute at the target, then 4 hard intervals at 165 to 174 bpm with 3 minutes easy between, then cool down 5 to 8 minutes. The first two weeks use 4 x 3 minutes.','Never the day before soccer. If it has to be, ride easy instead.','First 6 weeks, after the ride (8 min): Copenhagen 1 x 3 to 5 each side, single-leg balance 2 x 30 seconds each leg, single-leg calf raise 2 x 12 to 20.'],
 fields:[{id:'mins',label:'Minutes',im:'numeric'},{id:'watts',label:'Average watts',im:'numeric'},{id:'hr',label:'Average heart rate',im:'numeric'},{id:'ivw',label:'Interval watts',im:'numeric'},{id:'ivhr',label:'Heart rate, end of last interval',im:'numeric'}]},
'soccer':{name:'Soccer',where:'Tuesday night',mins:50,kind:'cardio',
 warm:['Jog across and back twice, then 2 "hip out" and 2 "hip in" lengths (2.5 min)','Side shuffle and carioca, 15 m each way twice. Jog 10 m forward, backpedal 5 m, 3 times (2.5 min)','10 leg swings forward and 10 sideways each leg, 6 walking lunges each leg, 5 lateral lunges each side, 30 s balance on each leg, 5 soft squat jumps (3 min)','Build-ups over 40 m at 60%, 75% and 90%. 3 plant-and-cuts each way at 75%, 2 x 20 m bounding (3 min)','2 x 10 m accelerations at about 95%, then passing'],
 plan:['Eat a carb-rich meal 2 to 3 hours before the game.','Do the warm-up above, about 12 to 14 minutes. It cuts injuries by about a third.','Subbed off? Before going back on: 60 to 90 seconds of jogging and 2 quick accelerations.','At half-time keep moving for 2 to 3 minutes instead of sitting down.','Drink water during and after. After the game: the recovery card on Today.'],
 fields:[{id:'played',label:'Minutes played',im:'numeric'},{id:'winded',label:'How winded, 1 to 10',im:'numeric'},{id:'firstsub',label:'Minute you first subbed out',im:'numeric'}]},
'run':{name:'Run-walk',where:'Outside, optional',mins:30,kind:'cardio',
 plan:['5 minutes brisk walking.','8 rounds of 1 minute easy jog and 2 minutes walking.','5 minutes walking to cool down.','When that feels easy, move to 2 minutes jogging and 1 minute walking, then longer jogs.','Soft ground helps. If your shins stay sore for more than a day, back off.'],
 fields:[{id:'mins',label:'Minutes',im:'numeric'},{id:'miles',label:'Miles',im:'decimal'}]}
};
export const ORDER=['leg-a','leg-b','leg-home','leg-lite','upper','ride','soccer','run'];
export const TESTS=[{id:'weight',label:'Body weight (lb)',im:'decimal'},{id:'waist',label:'Waist at belly button (in)',im:'decimal'},{id:'hang',label:'Dead hang (sec)',im:'numeric'},{id:'pullups',label:'Strict pull-ups',im:'numeric'},{id:'squats',label:'Bodyweight squats, good form',im:'numeric'},{id:'hr110',label:'Avg HR, 20 min at 110 W',im:'numeric'},{id:'ftp',label:'Zwift FTP (W)',im:'numeric'}];

// Default week. Keys are lowercase day names; values are session types from S.
export const WEEK_TEMPLATE = { mon: [], tue: ['soccer'], wed: ['upper'], thu: ['leg-a'], fri: ['leg-b'], sat: ['ride'], sun: [] };

// Weekly targets used by the Today chips. Leg A and Leg B both count toward legs.
export const TARGETS = { legs: 2, upper: 1, ride: 1, soccer: 1 };

// ---- Exercise catalog, swaps and the editable plan ----------------------------------------
// Alternatives offered by "Swap" in a session. A swapped exercise is logged under its own id,
// so its history stays separate. Ids here must never be reused for a different exercise.
export const CATALOG = {
 'trap':{name:'Trap bar deadlift',inc:10,lo:4,hi:6,
  how:['Stand in the middle of the bar, feet hip width.','Hinge down and grab the handles. Hips sit lower than in a regular deadlift, chest up.','Breathe in, brace, and push the floor away.','Stand tall with your hips through, then lower with control.'],avoid:['Jerking the bar off the floor','Rounding your back','Leaning back at the top']},
 'step':{name:'Dumbbell step-up',inc:5,lo:8,hi:10,each:true,note:'Weight is per dumbbell.',
  how:['Box or bench about knee height.','Whole front foot on the box, then drive through it to stand up.','Barely push off the back leg. The front leg does the work.','Step down slowly. Do all reps on one leg, then switch.'],avoid:['Springing off your back foot','Front knee caving in']},
 'plank':{name:'Plank',unit:'sec',lo:30,hi:45,
  how:['Forearms under your shoulders, body in a straight line.','Squeeze your glutes and brace as if someone is about to poke your stomach.'],avoid:['Hips sagging or piking up'],note:'Log seconds held.'},
 'ssb-squat':{name:'Safety bar squat',inc:10,lo:5,hi:8,
  how:['Handles in front, pad on your upper back: no shoulder reach needed.','Brace, sit down between your hips, knees following your toes.','Drive up through mid-foot, chest up.'],avoid:['Letting the bar tip you forward','Cutting depth short']},
 'hack-squat':{name:'Hack squat',inc:10,lo:6,hi:10,
  how:['Back flat against the pad, feet shoulder width in the middle of the platform.','Lower until your thighs are about parallel or a bit deeper.','Press through your whole foot, stop just short of locking your knees.'],avoid:['Heels lifting','Hips peeling off the pad at the bottom']},
 'goblet-squat':{name:'Goblet squat',inc:5,lo:8,hi:12,
  how:['Hold a dumbbell or kettlebell at your chest, elbows down.','Sit down between your hips, chest tall.','Elbows brush the inside of your knees at the bottom, then stand.'],avoid:['Rounding forward','Knees caving in']},
 'db-rdl':{name:'Dumbbell Romanian deadlift',inc:5,lo:8,hi:10,note:'Weight is per dumbbell.',
  how:['Dumbbells at your thighs, knees soft.','Push your hips straight back, dumbbells close to your legs.','Lower to a strong hamstring stretch with a flat back, then squeeze your glutes to stand.'],avoid:['Squatting it down','Rounding your back']},
 'back-ext':{name:'45-degree back extension',inc:5,lo:10,hi:15,note:'Hold a plate for weight, or leave the weight blank for bodyweight.',
  how:['Pad just below your hip bones, feet locked in.','Hinge down with a flat back until you feel your hamstrings.','Squeeze your glutes to come up to a straight line, not past it.'],avoid:['Over-arching at the top','Rushing the lowering']},
 'deadlift':{name:'Barbell deadlift',inc:10,lo:3,hi:6,
  how:['Mid-foot under the bar, shins a couple of inches away.','Grip just outside your legs, hips down, chest up, lats tight.','Push the floor away and stand tall, bar close the whole way.'],avoid:['Jerking the bar','Rounding your back','Leaning back at the top']},
 'reverse-lunge':{name:'Reverse lunge',inc:5,lo:8,hi:10,each:true,note:'Weight is per dumbbell.',
  how:['Dumbbells at your sides.','Step one foot back and lower your back knee toward the floor.','Push through your front heel to return. Do all reps on one side, then switch.'],avoid:['Front knee caving in','Leaning far forward']},
 'split-squat':{name:'Split squat',inc:5,lo:8,hi:10,each:true,note:'Weight is per dumbbell. Back foot on the floor.',
  how:['Long split stance, back heel up.','Drop your back knee straight down, front shin fairly upright.','Push up through your front foot. All reps on one side, then switch.'],avoid:['Bouncing out of the bottom']},
 'walking-lunge':{name:'Walking lunge',inc:5,lo:8,hi:12,each:true,note:'Weight is per dumbbell.',
  how:['Dumbbells at your sides, long steps forward.','Lower your back knee toward the floor each step.','Drive through the front foot into the next step.'],avoid:['Short choppy steps','Front knee caving in']},
 'smith-calf':{name:'Smith machine calf raise',inc:10,lo:10,hi:15,
  how:['Balls of your feet on a plate or step, bar across your upper back.','Lower all the way into a stretch.','Rise as high as you can and pause for a second.'],avoid:['Bouncing half reps']},
 'sl-calf':{name:'Single-leg calf raise',inc:5,lo:10,hi:15,each:true,note:'Hold a dumbbell on the working side.',
  how:['One foot on a step, heel hanging off, hand on something for balance.','Lower into a full stretch.','Rise high, pause, lower slowly.'],avoid:['Rushing the reps']},
 'ball-curl':{name:'Stability ball leg curl',unit:'bw',lo:8,hi:15,
  how:['Lie on your back, heels on the ball, hips lifted.','Curl the ball toward you, keeping your hips up.','Roll it back out slowly.'],avoid:['Hips dropping']},
 'nordic':{name:'Nordic curl lowers',unit:'bw',lo:3,hi:6,
  how:['Kneel with your ankles anchored.','Keep your hips straight and lower your body forward as slowly as you can.','Catch yourself with your hands and push back up.'],avoid:['Bending at the hips']},
 'neg-pullup':{name:'Negative pull-up',unit:'bw',lo:3,hi:5,
  how:['Jump or step to the top position, chin over the bar.','Lower yourself under control over 3 to 5 seconds.','Reset and repeat.'],avoid:['Dropping the last half']},
 'lat-pulldown':{name:'Lat pulldown',inc:5,lo:8,hi:12,
  how:['Grip a bit wider than your shoulders.','Pull your shoulders down first, then the bar to your upper chest.','Return slowly to a full stretch.'],avoid:['Leaning way back','Yanking with momentum']},
 'incline-pushup':{name:'Incline push-up',unit:'bw',lo:8,hi:15,
  how:['Hands on a bench or counter, body in one straight line.','Lower your chest to the edge, elbows about 45 degrees.','Press away.'],avoid:['Hips sagging']},
 'db-row':{name:'One-arm dumbbell row',inc:5,lo:8,hi:12,each:true,
  how:['One hand and knee on a bench.','Pull the dumbbell toward your hip.','Lower with control.'],avoid:['Twisting to heave it up']},
 'band-row':{name:'Band row',unit:'band',lo:12,hi:20,
  how:['Anchor the band at chest height.','Pull your elbows back, squeezing your shoulder blades.','Return slowly.'],avoid:['Shrugging']},
 'kb-deadlift':{name:'Kettlebell deadlift',inc:0,lo:10,hi:15,
  how:['Bell between your feet.','Hinge back, grab it, flat back.','Stand tall by driving your hips forward.'],avoid:['Squatting it up','Rounding your back']},
 'side-plank':{name:'Side plank',unit:'sec',lo:20,hi:40,each:true,
  how:['Elbow under your shoulder, body in a straight line.','Lift your hips and hold.'],avoid:['Hips sagging']},
 'dead-bug':{name:'Dead bug',unit:'bw',lo:6,hi:10,each:true,
  how:['On your back, arms up, knees over hips.','Lower the opposite arm and leg slowly while keeping your lower back down.','Return and switch sides.'],avoid:['Lower back arching off the floor']},
};
const ALTS = {
 squat:['ssb-squat','hack-squat','goblet-squat'], rdl:['trap','db-rdl','back-ext'], bss:['step','reverse-lunge','split-squat'], calf:['smith-calf','sl-calf'],
 press:['hack-squat','goblet-squat'], trap:['deadlift','rdl'], step:['walking-lunge','reverse-lunge'], curl:['ball-curl','nordic'],
 'lat-pulldown':['neg-pullup'], legext:['goblet-squat'], nordic:['ball-curl'], copen:['side-plank'], scalf:['smith-calf'],
 rfess:['split-squat','reverse-lunge'], 'kb-sl-rdl':['kb-deadlift','db-rdl'], 'heel-goblet':['goblet-squat'], 'sl-calf':['calf'],
 pullup:['neg-pullup','lat-pulldown'], pushup:['incline-pushup'], row:['db-row','band-row'], swing:['kb-deadlift'], plank:['side-plank','dead-bug'],
};
const clone = o => JSON.parse(JSON.stringify(o));
const LIFT_DEFAULTS = { sets: 3, lo: 8, hi: 12, rest: 90, inc: 5, how: [], avoid: [] };
// Snapshot of the built-in plan, taken before any of Michael's edits are applied.
export const DEFAULT_PLAN = clone(S);
const BASE = {};
for (const def of Object.values(DEFAULT_PLAN)) for (const e of def.ex || []) if (!BASE[e.id]) BASE[e.id] = e;
for (const [id, alts] of Object.entries(ALTS)) if (BASE[id]) BASE[id].alts = alts;
for (const def of Object.values(S)) for (const e of def.ex || []) if (ALTS[e.id]) e.alts = ALTS[e.id];
for (const [id, e] of Object.entries(CATALOG)) e.id = id;
let CUSTOM = {};   // custom exercises: config 'plan'.custom, plus names carried on sessions (exInfo)

export const slugId = name => 'c-' + String(name).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
export function registerCustom(map) { for (const [id, v] of Object.entries(map || {})) if (v && v.name && !BASE[id] && !CATALOG[id]) CUSTOM[id] = { ...CUSTOM[id], ...v, id }; }
// Names for exercises logged on sessions that aren't in the catalog (older custom ones).
export function registerSessionNames(sessions) { for (const s of sessions || []) if (s && s.exInfo) registerCustom(s.exInfo); }
const pretty = id => String(id).replace(/^c-/, '').replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());

// Any exercise by id: what the current plan uses, else built-in, catalog or custom. Never null
// for an id that has been logged: unknown ids fall back to a plain weighted lift with a readable name.
export function exerciseDef(id, { strict = false } = {}) {
  for (const def of Object.values(S)) { const e = (def.ex || []).find(x => x.id === id); if (e) return e; }
  const b = BASE[id] || CATALOG[id] || CUSTOM[id];
  if (b) return { ...LIFT_DEFAULTS, ...b, id };
  return strict ? null : { ...LIFT_DEFAULTS, id, name: pretty(id), unknown: true };
}
export const isBuiltIn = id => !!(BASE[id] || CATALOG[id]);
// Everything that can be added to a session: built-in plan exercises, the catalog, custom ones.
export function allExercises() {
  const seen = new Set(), out = [];
  for (const e of [...Object.values(BASE), ...Object.values(CATALOG), ...Object.values(CUSTOM)]) if (!seen.has(e.id)) { seen.add(e.id); out.push({ ...LIFT_DEFAULTS, ...e }); }
  return out;
}
// Swap choices for an exercise: its listed alternatives, then other exercises of the session type.
export function altsFor(id) { return (BASE[id]?.alts || exerciseDef(id).alts || []).map(a => exerciseDef(a)); }

// Editable plan. config 'plan' = { types: { 'leg-a': { ex: [{ id, sets, lo, hi, rest, inc }] } }, custom: {...}, log: [{date, summary}] }
// Applied in place onto S so every module keeps reading S[type].ex.
const EDITABLE = ['sets', 'lo', 'hi', 'rest', 'inc'];
export function planEntry(e) { const o = { id: e.id }; for (const k of EDITABLE) if (e[k] !== undefined && e[k] !== '') o[k] = Number(e[k]); return o; }
export function applyPlan(cfg) {
  // Keep customs registered on this device that the saved plan doesn't know yet (e.g. made
  // offline during a swap); the saved plan wins for anything it does define.
  const local = CUSTOM;
  CUSTOM = {};
  registerCustom(cfg?.custom);
  for (const [id, v] of Object.entries(local)) if (!CUSTOM[id]) CUSTOM[id] = v;
  for (const [t, def] of Object.entries(DEFAULT_PLAN)) {
    if (def.kind !== 'lift') continue;
    const o = cfg?.types?.[t];
    const list = o && Array.isArray(o.ex) && o.ex.length ? o.ex : null;
    S[t].ex = list
      ? list.filter(x => x && x.id).map(x => { const b = BASE[x.id] || CATALOG[x.id] || CUSTOM[x.id] || { name: x.name || pretty(x.id) };
          const e = { ...LIFT_DEFAULTS, ...clone(b), id: x.id };
          for (const k of EDITABLE) if (isFinite(x[k])) e[k] = Number(x[k]);
          if (ALTS[x.id]) e.alts = ALTS[x.id];
          return e; })
      : clone(def.ex).map(e => (ALTS[e.id] ? { ...e, alts: ALTS[e.id] } : e));
  }
}
export const isEdited = (cfg, t) => !!(cfg?.types?.[t]?.ex?.length);
