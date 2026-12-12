import { mountStudentWorkspace, type StudentExercise } from 'crypto-lab-hidden-bit/experiments';
import { createPirChallenge, type ViewMode } from './pir-challenge';
import { withReading } from './reading';

export const PYTHON_MASK_ATTACK = `def adversary(oracle) -> int:
    i0, i1 = 2, 6
    view = oracle.query({"i0": i0, "i1": i1})
    if "maskS" in view:
        difference = view["maskS"] ^ view["maskSPrime"]
        return 0 if difference == (1 << i0) else 1
    bit0 = (view["maskSPrime"] >> i0) & 1
    bit1 = (view["maskSPrime"] >> i1) & 1
    return 0 if bit0 >= bit1 else 1
`;

export const PYTHON_STARTER = `def adversary(oracle) -> int:
    # Choose two distinct catalog indices from 0 through 7.
    view = oracle.query({"i0": 2, "i1": 6})
    # TODO: use the server view to decide which index was fetched.
    _ = view
    return 0
`;

const javascriptShape = `async function attack(oracle) {
  const view = await oracle.query({ i0: 2, i1: 6 });
  void view;
  return 0;
}`;

const pythonApiHint =
  'def adversary(oracle) -> int returns exactly 0 for i0 or 1 for i1. query({"i0": int, "i1": int}) may be called once with distinct indices from 0 through 7. It returns {"dbSize": 8, "maskSPrime": int} for one server, and also "maskS" for the colluding pair.';

function exercise(
  id: string,
  mode: ViewMode,
  label: string,
  description: string,
  prediction: string,
  explanation: string,
): StudentExercise<0 | 1> {
  return {
    id,
    label,
    description,
    inputHint:
      'Each trial draws a fresh fair choice between your two indices and a fresh mask from the declared distribution. You may submit one pair of distinct indices from zero through seven, then return exactly integer zero or one.',
    apiHint:
      'async function attack(oracle) returns 0 or 1. query({ i0, i1 }) returns the declared server view once.',
    metric: {
      kind: 'distinguishing',
      explanation:
        'Success is the fraction of correct index guesses; signed advantage is twice that rate minus one. The interval is Wilson’s success interval transformed to the advantage scale.',
    },
    card: withReading('challenge', {
      construction: label,
      game: 'Choose two distinct book indices, receive the selected server or coalition view for one of them, and return which index was fetched.',
      budget: 'One query pair. Malformed or repeated calls fail the trial closed.',
      predict: prediction,
    }),
    starter: javascriptShape,
    python: { starter: PYTHON_STARTER, apiHint: pythonApiHint },
    worked: {
      source: javascriptShape,
      pythonSource: PYTHON_MASK_ATTACK,
      title: 'Classify the two candidate bits, or XOR both masks',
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
    'Server two sees only the complemented query mask, while the client mask is uniform.',
    'Success exactly 1/2 and signed advantage 0 for every program: the single-server view is uniform in both worlds.',
    'This finite game gives the same view distribution for either requested index. Computation cannot distinguish identical distributions.',
  ),
  exercise(
    'pir-biased',
    'biased',
    'One server, a biased mask',
    'Server two sees one query mask, but each client-mask bit is one with probability one quarter.',
    'The named classifier succeeds exactly 3/4, with conditional success 15/16 when i0 was fetched and 9/16 when i1 was fetched.',
    'The biased sampler makes the flipped candidate bit statistically recognizable. The numbers belong to this declared finite classifier and distribution.',
  ),
  exercise(
    'pir-colluding',
    'colluding',
    'Two servers colluding',
    'The two servers pool the client mask and its one-bit-flipped companion.',
    'Success exactly 1 and signed advantage 1. XORing the two masks leaves the unit vector at the fetched index.',
    'The two-server privacy guarantee requires non-collusion. The pooled queries reveal the requested index exactly in this construction.',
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
    goal: 'Write a Python distinguisher that names which of two books was fetched, then measure how randomness and collusion change the result.',
    intro:
      'Choose two catalog indices and inspect the query view delivered to one server or to a colluding pair. A single server should not learn which index was selected when the mask is uniform. The same program makes biased randomness and the non-collusion assumption visible as measured changes in success.',
    rules:
      'Every trial samples a fresh fair index choice and fresh mask. The score and signed advantage come only from the current run; finite batches vary. Invalid input, a repeated query, an exception or a timeout fails closed.',
    worlds: [
      { label: 'b = 0', title: 'Fetch i0', description: 'The query masks encode the first submitted catalog index.' },
      { label: 'b = 1', title: 'Fetch i1', description: 'The query masks encode the second submitted catalog index.' },
    ],
    runtimeHint:
      'Every trial gets a fresh Python namespace, challenge bit and mask. Python runs in a dedicated worker with an external deadline; a timeout terminates that worker and a later Run starts clean.',
    traceHint:
      'The transcript records the public query arguments and declared server view only after scoring. It never exports hidden random state.',
    languages: ['python'],
    classroom: {
      title: 'A classroom experiment',
      steps: [
        'Predict the uniform single-server result before running code.',
        'Run the same classifier with the biased mask and compare the measured interval with three quarters.',
        'Pool the two masks and explain why their XOR reveals the selected index.',
        'State what the experiment does not show about timing, transport metadata or a deployed PIR system.',
      ],
      handIn:
        'Submit your Python program, predictions, run history and Wilson intervals, plus an explanation of the uniform-mask and non-collusion assumptions.',
      link: {
        href: 'https://github.com/systemslibrarian/crypto-lab-patron-shield/blob/main/docs/attack-challenge.md',
        label: 'Instructor and student worksheet',
      },
    },
    defaultTrials: 100,
    maxTrials: 1000,
    pythonKit: { href: 'patron-shield-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'patron-shield-pir-experiment.json',
  });
}
