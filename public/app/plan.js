// Plan data only: session definitions, order, benchmark tests, weekly template and targets.
export const WARM_LEGS=['5 min easy on a bike or rower','10 bodyweight squats','10 leg swings forward and back, each leg','Ramp up on your first lift: empty bar x 8, then about half your working weight x 5'];

export const S={
'leg-a':{name:'Leg day A',where:'Office gym',mins:45,kind:'lift',warm:WARM_LEGS,ex:[
 {id:'squat',name:'Back squat',sets:3,lo:5,hi:8,rest:150,inc:10,
  how:['Bar on your upper back, not your neck. Hands just outside your shoulders.','Feet shoulder width, toes turned out slightly.','Take a big breath, brace your stomach, then sit down between your hips.','Knees follow your toes. Go as deep as you can with a flat back, ideally hip crease at or below the knee.','Drive up through the middle of your foot, chest up.'],
  avoid:['Knees caving in','Heels lifting off the floor','Lower back rounding at the bottom'],
  swap:'If holding the bar bothers your shoulder, use a safety squat bar, a hack squat machine or a heavy goblet squat.'},
 {id:'rdl',name:'Romanian deadlift',sets:3,lo:6,hi:8,rest:120,inc:10,
  how:['Hold a barbell or dumbbells at your thighs.','Soften your knees, then push your hips straight back.','Keep the weight close to your legs and your back flat.','Lower until you feel a strong hamstring stretch, usually around mid-shin.','Squeeze your glutes to stand up.'],
  avoid:['Squatting the weight down instead of hinging','Letting the bar drift away from your legs','Rounding your back to get lower'],
  swap:'Dumbbell Romanian deadlift or 45-degree back extensions.'},
 {id:'bss',name:'Bulgarian split squat',sets:3,lo:6,hi:10,rest:90,inc:5,each:true,
  how:['Rear foot laces-down on a bench, front foot about two feet ahead.','Hold dumbbells at your sides.','Drop your back knee straight down until your front thigh is about parallel.','Push up through your front heel. Do all reps on one leg, then switch.'],
  avoid:['Front heel lifting (move that foot further forward)','Bouncing out of the bottom'],
  swap:'Reverse lunges, or a split squat with your back foot on the floor.',note:'Weight is per dumbbell.'},
 {id:'calf',name:'Standing calf raise',sets:3,lo:10,hi:15,rest:60,inc:10,
  how:['Balls of your feet on a step or plate, heels hanging off.','Lower all the way into a stretch.','Rise as high as you can and pause for 1 second at the top.'],
  avoid:['Quick bouncing half reps'],swap:'Smith machine calf raise, or one leg at a time holding a dumbbell.'}
]},
'leg-b':{name:'Leg day B',where:'Office gym',mins:45,kind:'lift',warm:WARM_LEGS,ex:[
 {id:'press',name:'Leg press',sets:3,lo:6,hi:10,rest:120,inc:20,
  how:['Feet shoulder width in the middle of the platform.','Lower until your knees reach about 90 degrees, without your lower back peeling off the pad.','Press through your whole foot and stop just short of locking your knees.'],
  avoid:['Going so deep your hips roll up off the seat','Snapping your knees straight'],swap:'Hack squat or a heavy goblet squat.'},
 {id:'trap',name:'Trap bar deadlift',sets:3,lo:4,hi:6,rest:150,inc:10,
  how:['Stand in the middle of the bar, feet hip width.','Hinge down and grab the handles. Hips sit lower than in a regular deadlift, chest up.','Breathe in, brace, and push the floor away.','Stand tall with your hips through, then lower with control.'],
  avoid:['Jerking the bar off the floor','Rounding your back','Leaning back at the top'],
  swap:'Regular barbell deadlift, or a heavier Romanian deadlift if there is no trap bar.'},
 {id:'step',name:'Dumbbell step-up',sets:3,lo:8,hi:10,rest:90,inc:5,each:true,
  how:['Box or bench about knee height.','Whole front foot on the box, then drive through it to stand up.','Barely push off the back leg. The front leg does the work.','Step down slowly. Do all reps on one leg, then switch.'],
  avoid:['Springing off your back foot','Front knee caving in'],swap:'Walking lunges.',note:'Weight is per dumbbell.'},
 {id:'curl',name:'Leg curl',sets:3,lo:10,hi:12,rest:60,inc:5,
  how:['Seated or lying machine, pad just above your heels.','Curl all the way and squeeze for a second.','Lower slowly, over about 3 seconds.'],
  avoid:['Lifting your hips off the pad','Letting the weight stack drop'],swap:'Stability ball leg curls or slow Nordic curl lowers.'}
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
 {id:'plank',name:'Plank',sets:3,lo:30,hi:45,rest:45,inc:0,unit:'sec',
  how:['Forearms under your shoulders, body in a straight line.','Squeeze your glutes and brace as if someone is about to poke your stomach.'],
  avoid:['Hips sagging or piking up'],note:'Log seconds held.'}
]},
'ride':{name:'Zwift ride',where:'Home, weekend morning',mins:30,kind:'cardio',
 plan:['Weeks 1 and 2: 30 minutes easy. You should be able to talk in full sentences.','Week 2 or 3: do one FTP test in Zwift (the Ramp Test is the shortest) and log it on the Tests tab.','After that: alternate an easy 30 to 45 minute ride with an interval ride, such as 4 x 4 minutes hard with 3 minutes easy between.','Every 4 weeks: ride 20 minutes at a steady 110 W and log your average heart rate on the Tests tab. Lower means fitter.'],
 fields:[{id:'mins',label:'Minutes',im:'numeric'},{id:'watts',label:'Average watts',im:'numeric'},{id:'hr',label:'Average heart rate',im:'numeric'}]},
'soccer':{name:'Soccer',where:'Tuesday night',mins:50,kind:'cardio',
 plan:['Eat a carb-rich meal 2 to 3 hours before the game.','Warm up for 10 minutes: easy jog, leg swings, a few short sprints.','Drink water during and after.','Avoid a heavy leg session the day before or after when you can.'],
 fields:[{id:'played',label:'Minutes played',im:'numeric'},{id:'winded',label:'How winded, 1 to 10',im:'numeric'},{id:'firstsub',label:'Minute you first subbed out',im:'numeric'}]},
'run':{name:'Run-walk',where:'Outside, optional',mins:30,kind:'cardio',
 plan:['5 minutes brisk walking.','8 rounds of 1 minute easy jog and 2 minutes walking.','5 minutes walking to cool down.','When that feels easy, move to 2 minutes jogging and 1 minute walking, then longer jogs.','Soft ground helps. If your shins stay sore for more than a day, back off.'],
 fields:[{id:'mins',label:'Minutes',im:'numeric'},{id:'miles',label:'Miles',im:'decimal'}]}
};
export const ORDER=['leg-a','leg-b','upper','ride','soccer','run'];
export const TESTS=[{id:'weight',label:'Body weight (lb)',im:'decimal'},{id:'waist',label:'Waist at belly button (in)',im:'decimal'},{id:'hang',label:'Dead hang (sec)',im:'numeric'},{id:'pullups',label:'Strict pull-ups',im:'numeric'},{id:'squats',label:'Bodyweight squats, good form',im:'numeric'},{id:'hr110',label:'Avg HR, 20 min at 110 W',im:'numeric'},{id:'ftp',label:'Zwift FTP (W)',im:'numeric'}];

// Default week. Keys are lowercase day names; values are session types from S.
export const WEEK_TEMPLATE = { mon: [], tue: ['soccer'], wed: ['upper'], thu: ['leg-a'], fri: ['leg-b'], sat: ['ride'], sun: [] };

// Weekly targets used by the Today chips. Leg A and Leg B both count toward legs.
export const TARGETS = { legs: 2, upper: 1, ride: 1, soccer: 1 };
