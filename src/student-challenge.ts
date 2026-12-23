import { mountStudentWorkspace, type StudentExercise } from 'crypto-lab-hidden-bit/experiments';
import { createPirChallenge, type ViewMode } from './pir-challenge';
import { withReading } from './reading';

/** The worked program. python/solutions/mask_classifier.py is this exact text. */
export const PYTHON_MASK_ATTACK = `def adversary(oracle) -> int:
    i0, i1 = 2, 6
    view = oracle.query({"i0": i0, "i1": i1})
    if "maskS" in view:
        # Colluding servers: S XOR S' has one bit set,
        # the bit of the fetched book.
        difference = view["maskS"] ^ view["maskSPrime"]
        return 0 if difference == (1 << i0) else 1
    # One server: the fetched book's bit was flipped.
    # A biased S has mostly 0 bits, so a 1 there
    # points to the fetched book.
    bit0 = (view["maskSPrime"] >> i0) & 1
    bit1 = (view["maskSPrime"] >> i1) & 1
    return 0 if bit0 >= bit1 else 1
`;

/** The starter. python/starters/adversary.py is this exact text. */
export const PYTHON_STARTER = `def adversary(oracle) -> int:
    # Pick two different books from 0 to 7.
    i0, i1 = 2, 6
    view = oracle.query({"i0": i0, "i1": i1})
    # view["maskSPrime"] is S', the mask server 2 got.
    # Bit j of a mask is book j. When the servers
    # collude, view["maskS"] is S as well.
    print(view)
    # TODO: decide which book was fetched.
    return 0  # 0 means book i0, 1 means book i1
`;

const javascriptShape = `async function attack(oracle) {
  const view = await oracle.query({ i0: 2, i1: 6 });
  void view;
  return 0;
}`;

const pythonApiHint =
  'def adversary(oracle) -> int returns 0 (book i0 was fetched) or 1 (book i1 was fetched). view = oracle.query({"i0": 2, "i1": 6}) may be called once, with two different book numbers from 0 to 7. view is {"dbSize": 8, "maskSPrime": S\'}; when the servers collude it also has "maskS": S. Masks are ints, and bit j is book j.';

/** This game's line for the shared "Python quick reference" (it shows an encrypt oracle). */
export const QUICK_REFERENCE_LINE =
  'In this game, <code>view = oracle.query({"i0": 2, "i1": 6})</code> returns a dict, and <code>view["maskSPrime"]</code> is an int. Bit <code>j</code> of an int <code>x</code> is <code>(x &gt;&gt; j) &amp; 1</code>, and <code>a ^ b</code> is XOR.';

function exercise(
  id: string,
  mode: ViewMode,
  label: string,
  description: string,
  construction: string,
  question: string,
  prediction: string,
  explanation: string,
): StudentExercise<0 | 1> {
  return {
    id,
    label,
    description,
    inputHint:
      'Call oracle.query({"i0": i0, "i1": i1}) once, with two different book numbers from 0 to 7. Then return 0 if you think the patron fetched book i0, or 1 for book i1.',
    apiHint:
      'async function attack(oracle) returns 0 or 1. query({ i0, i1 }) may be called once.',
    metric: {
      kind: 'distinguishing',
      explanation:
        'Success rate is the share of games in which your guess was right. Signed advantage is 2 × success rate − 1: 0 means no better than a coin flip, 1 means always right. The interval is the Wilson 95% interval, turned into advantage.',
    },
    card: withReading('challenge', {
      construction,
      game: 'You choose two books. A fair coin picks one of them, and the patron fetches it with this lab’s two-server PIR. You get the masks described above and return 0 (book i0) or 1 (book i1).',
      budget: 'One query per game. A wrong argument or a second query stops the run.',
      predict: question,
    }),
    starter: javascriptShape,
    python: { starter: PYTHON_STARTER, apiHint: pythonApiHint },
    worked: {
      source: javascriptShape,
      pythonSource: PYTHON_MASK_ATTACK,
      title: 'Compare two bits of S′, or XOR the two masks',
      prediction,
      explanation,
    },
    createGame: () => createPirChallenge(mode),
  };
}

export const pirExercises: readonly StudentExercise<0 | 1>[] = [
  exercise(
    'pir-server',
    'server',
    'One server, the scheme as specified',
    'Server 2 sees only S′, which is S with the bit of the fetched book flipped. S is a fair random mask: each bit is 1 with probability 1/2.',
    'Server 2 receives S′ = S XOR (1 << i). S is a fair random 8-bit mask.',
    'What success rate can any program reach when it sees only S′ and S is fair? Why?',
    'Success rate 1/2 and advantage 0, for every program, because S′ has the same distribution whichever book was fetched.',
    'Flipping one bit of a fair random mask gives another fair random mask. So server 2 sees the same distribution of S′ in both worlds, and no program can do better than a coin flip. This is the privacy that the lab’s protocol gives each server.',
  ),
  exercise(
    'pir-biased',
    'biased',
    'One server, a biased mask',
    'Server 2 sees only S′, but this time S is biased: each bit of S is 1 with probability 1/4, not 1/2.',
    'Server 2 receives S′ = S XOR (1 << i). Each bit of S is 1 with probability 1/4.',
    'How often is the fetched book’s bit of S′ equal to 1? How often is another bit equal to 1? What success rate can you reach?',
    'The worked program is right with probability exactly 3/4: 15/16 when the patron fetched i0 and 9/16 when the patron fetched i1. No program can do better in this game.',
    'The flipped bit of S′ is 1 with probability 3/4, and every other bit is 1 with probability 1/4. So comparing bits i0 and i1 of S′ tells the two worlds apart. The scheme as specified draws S fairly, and then the flipped bit looks like every other bit.',
  ),
  exercise(
    'pir-colluding',
    'colluding',
    'Two servers colluding',
    'Server 1 and server 2 share what they received: S and S′. S is a fair random mask, as specified.',
    'Servers 1 and 2 pool S and S′ = S XOR (1 << i). S is a fair random 8-bit mask.',
    'What is S XOR S′? What success rate can you reach with it?',
    'Success rate 1 and advantage 1: S XOR S′ has exactly one bit set, the bit of the fetched book.',
    'S′ = S XOR (1 << i), so S XOR S′ = 1 << i names the fetched book in every game. The two-server scheme keeps the book private only if the servers do not share their masks.',
  ),
];

export function mountPirChallenge(main: HTMLElement): void {
  const panel = document.createElement('section');
  panel.id = 'challenge';
  panel.className = 'student-workspace';
  panel.setAttribute('aria-label', 'Challenge');
  main.append(panel);
  mountStudentWorkspace(panel, {
    exercises: pirExercises,
    kind: 'Distinguish',
    level: 'Advanced',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    goal: 'Write a Python program that guesses which of two books a patron fetched, from what the servers see. Then measure how a biased mask and colluding servers change your success rate.',
    intro:
      'You pick two books, i0 and i1. The patron fetches one of them with this lab’s two-server PIR, and your program sees what the servers received: S′ from server 2, and S as well when the two servers collude. With a fair random mask, one server learns nothing about the book. Your measurements show what changes when the mask is biased or when the two servers share what they see.',
    rules:
      'Every game draws a fresh coin (which book is fetched) and a fresh mask S. Your program may call query once. A broken rule stops the run, and that game is not counted: a wrong argument, a second query, an answer other than 0 or 1, an exception, or more than 4 seconds. The numbers come only from the current run, so two runs give slightly different results.',
    worlds: [
      { label: 'b = 0', title: 'Fetch i0', description: 'The patron fetches book i0: S′ is S with bit i0 flipped.' },
      { label: 'b = 1', title: 'Fetch i1', description: 'The patron fetches book i1: S′ is S with bit i1 flipped.' },
    ],
    runtimeHint:
      'Every game starts your program from scratch with a fresh coin and mask. Python runs in a separate worker. A game that takes more than 4 seconds stops the run, and the next Run starts Python again.',
    traceHint:
      'After the game ends, you see the two books you asked for, the masks your program saw, and which book was fetched.',
    languages: ['python'],
    classroom: {
      title: 'A classroom experiment',
      steps: [
        'Before you run anything, predict the success rate for “One server, the scheme as specified” and explain your number.',
        'Work out on paper the best success rate p for “One server, a biased mask”. The page’s interval is for the advantage, so check that it contains 2p − 1.',
        'Use “Two servers colluding” and explain why S XOR S′ names the book.',
        'Write down what this game does not test: timing, network data, or a real PIR system with real servers.',
      ],
      handIn:
        'Your program, your three predictions with the calculation, the measured success rates and advantages with their intervals, and two sentences on why the scheme needs a fair mask and servers that do not collude.',
      link: {
        href: 'https://github.com/systemslibrarian/crypto-lab-patron-shield/blob/main/docs/attack-challenge.md',
        label: 'Instructor and student worksheet',
      },
    },
    defaultTrials: 100,
    maxTrials: 1000,
    pythonKit: { href: 'patron-shield-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'patron-shield-pir-experiment.json',
    onMount: (mounted) => {
      // The shared quick reference shows an encrypt oracle; this game has query.
      for (const item of mounted.querySelectorAll('#student-python-reference li')) {
        if ((item.textContent ?? '').includes('oracle.encrypt(m)')) item.innerHTML = QUICK_REFERENCE_LINE;
      }
    },
  });
}
