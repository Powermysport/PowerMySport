/**
 * Static content for the road prototype at /dev/pathway-road.
 *
 * Stage names, ages, questions and overviews are the real seeded cricket copy
 * (server/src/scripts/pathwayContent/cricket.ts), lightly tightened. Stage 1
 * also carries the layered content (facts, a do-now picker, signals, folded
 * worries, choices). The other five stages show a placeholder body on purpose:
 * the prototype is about the road and the three states, not the copy.
 */

export interface RoadStage {
  readonly name: string;
  readonly ageRange: string;
  readonly coreQuestion: string;
  readonly overview: string;
  /** Three short lines for the hover preview, each taken from the overview and stage facts. */
  readonly highlights: readonly string[];
}

export interface SituationAction {
  readonly when: string;
  readonly action: string;
}

export interface TitledLine {
  readonly title: string;
  readonly detail: string;
}

export interface Worry {
  readonly question: string;
  readonly answer: string;
}

export interface StageFact {
  readonly value: string;
  readonly caption: string;
}

export const CRICKET_ROAD_STAGES: readonly RoadStage[] = [
  {
    name: "Discover Cricket",
    ageRange: "5 to 8",
    coreQuestion: "Should my child try cricket?",
    overview:
      "Your child has just started, or you are thinking about it. The only job at this age is to find out if they love the game enough to keep coming back.",
    highlights: [
      "2 to 3 sessions a week, about an hour",
      "Just a bat, a soft ball and shoes",
      "The only job: see if they love it",
    ],
  },
  {
    name: "Learn and Develop",
    ageRange: "8 to 12",
    coreQuestion: "Is my child learning the basics the right way?",
    overview:
      "Cricket becomes a regular habit. Your child learns a proper grip, stance and bowling action and slowly moves to the leather ball. The job now is a good base and a safe body.",
    highlights: [
      "Proper grip, stance and bowling action",
      "Slowly moves to the leather ball",
      "The job: a good base and a safe body",
    ],
  },
  {
    name: "Compete and Assess",
    ageRange: "10 to 14",
    coreQuestion: "Where does my child really stand?",
    overview:
      "Matches now count. Your child plays district leagues and tournaments, and may go for state age-group trials. The aim is to learn where your child stands and whether they still love the game.",
    highlights: [
      "District leagues and tournaments",
      "State age-group trials are possible",
      "The aim: learn where your child stands",
    ],
  },
  {
    name: "Performance and Decide",
    ageRange: "13 to 16",
    coreQuestion: "How far can my child take cricket?",
    overview:
      "Training becomes more planned. Fitness, bowling load and school exams all need space in the same week. This is also the stage to be honest about what level is likely.",
    highlights: [
      "Fitness, bowling load and exams in one week",
      "Training becomes more planned",
      "Be honest about what level is likely",
    ],
  },
  {
    name: "Pathway",
    ageRange: "15 to 18",
    coreQuestion: "What is the right path after school?",
    overview:
      "Your child is close to the senior game. Most players will not reach the top level, so a good plan has more than one door.",
    highlights: [
      "Your child is close to the senior game",
      "Most players will not reach the top level",
      "A good plan has more than one door",
    ],
  },
  {
    name: "Transition and Beyond",
    ageRange: "18 and over",
    coreQuestion: "What can cricket do for me next?",
    overview:
      "Whether the player reaches the state team or not, cricket does not have to end. Club play, coaching, umpiring, analysis and many other roles stay open.",
    highlights: [
      "State team or not, cricket can continue",
      "Club play, coaching and umpiring",
      "Analysis and many other roles stay open",
    ],
  },
];

export const STAGE_ONE_FACTS: readonly StageFact[] = [
  { value: "5 to 8", caption: "typical age" },
  { value: "2 to 3", caption: "sessions a week, about an hour" },
  { value: "3 things", caption: "bat, soft ball, shoes" },
];

export const STAGE_ONE_ACTIONS: readonly SituationAction[] = [
  {
    when: "Not started",
    action: "Visit 2 or 3 trial sessions. Watch how the coach treats the kids.",
  },
  {
    when: "Just started",
    action: "Give it 3 to 6 months. Notice if they still look forward to it.",
  },
  {
    when: "Enjoying it",
    action: "Ask the coach what your child is good at and what to work on next.",
  },
  { when: "Unsure", action: "Talk to an expert, or a parent whose child is a year or two ahead." },
  {
    when: "Not enjoying it",
    action: "Find out why. It may be the batch, not the sport. If not, try another sport.",
  },
];

export const STAGE_ONE_SIGNALS: readonly TitledLine[] = [
  { title: "Asks when the next session is", detail: "The best sign at this age" },
  { title: "Enjoys the ball", detail: "Throws, catches, hits unprompted" },
  { title: "Waits for a turn", detail: "Cricket has a lot of waiting" },
  { title: "Bounces back from getting out", detail: "Or goes quiet for the day" },
  { title: "Plays outside coaching", detail: "Park, terrace, cousins" },
];

export const STAGE_ONE_WORRIES: readonly Worry[] = [
  {
    question: "Is cricket right for my child?",
    answer:
      "Most children enjoy hitting a ball and running. A child who wants to play every evening matters more than one who looks talented.",
  },
  {
    question: "Are we starting late?",
    answer: "Six to eight is a good time. Starting at 8 instead of 5 does not put a child behind.",
  },
  {
    question: "What do the first 3 to 6 months look like?",
    answer:
      "Throw, catch, hold a bat, hit a soft ball, run between the wickets. Skip hard-ball cricket and long net sessions for now.",
  },
  {
    question: "What equipment do we need?",
    answer:
      "A bat of the right size, a soft ball and comfortable shoes. Pads, gloves and a helmet only once they face a hard ball.",
  },
];

export const STAGE_ONE_CHOICES: readonly TitledLine[] = [
  {
    title: "Which coach or academy?",
    detail: "Close to home. Watch a full session before paying for a term.",
  },
  {
    title: "Coached batch, or just play?",
    detail: "Play with friends plus one or two coached sessions is enough.",
  },
  { title: "Cricket only?", detail: "Not yet. Let them try a few things." },
];
