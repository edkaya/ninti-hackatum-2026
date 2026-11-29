import type { AvatarName, FactCategory } from '@ninti/shared';

type DraftFact = readonly [
  category: FactCategory,
  lay: string,
  triggers: string[],
  present?: boolean,
];

interface DraftProfile {
  /** The line in the full AgentClinic dataset; the snapshot keeps only the rows we use, in this order. */
  row: number;
  name: string;
  complaint: string;
  avatar: AvatarName;
  system: string;
  mother?: true;
  opening: string;
  facts: DraftFact[];
}

export const draftProfiles: readonly DraftProfile[] = [
  {
    row: 1,
    name: 'Maya Reed',
    complaint: 'Double vision',
    avatar: 'Victoria',
    system: 'neurology',
    opening: 'I’ve been seeing double.',
    facts: [
      [
        'hpi',
        'It started about a month ago.',
        [
          'When did it start?',
          'How long have you had it?',
          'When did you first notice it?',
        ],
      ],
      [
        'hpi',
        'My arms feel weak when I try to brush my hair.',
        [
          'Are your arms weak?',
          'Trouble brushing your hair?',
          'Any arm weakness?',
        ],
      ],
      [
        'hpi',
        'It gets worse after activity and improves with rest.',
        [
          'Does activity make it worse?',
          'Does rest help?',
          'What makes it better?',
        ],
      ],
      [
        'social',
        'I don’t smoke.',
        ['Do you smoke?', 'Any tobacco?', 'Do you use cigarettes?'],
        false,
      ],
    ],
  },
  {
    row: 5,
    name: 'Helen Ford',
    complaint: 'Fever and side pain',
    avatar: 'Angela',
    system: 'renal',
    opening: 'I’ve had a fever and pain in my side, and I feel tired.',
    facts: [
      [
        'medication',
        'I took amoxicillin for a sinus infection and then switched to cephalexin.',
        [
          'Any recent antibiotics?',
          'What did you take for your sinus infection?',
          'Did you take amoxicillin?',
        ],
      ],
      [
        'hpi',
        'I got a rash while taking amoxicillin. It went away after the switch.',
        [
          'Did you get a rash?',
          'Any skin changes?',
          'How did you react to the antibiotic?',
        ],
      ],
      [
        'ros',
        'It hasn’t hurt to pee.',
        [
          'Does it hurt to urinate?',
          'Any burning when you pee?',
          'Any painful urination?',
        ],
        false,
      ],
    ],
  },
  {
    row: 6,
    name: 'Nora Bell',
    complaint: 'Knee pain',
    avatar: 'Jane',
    system: 'musculoskeletal',
    opening: 'My knee has been hurting.',
    facts: [
      [
        'hpi',
        'It started yesterday and has been getting worse.',
        [
          'How long has it hurt?',
          'When did your knee start hurting?',
          'Has the pain gotten worse?',
        ],
      ],
      [
        'hpi',
        'It hurts on the inside, just below my kneecap.',
        [
          'Where does it hurt?',
          'Where is the pain?',
          'Can you point to the sore spot?',
        ],
      ],
      [
        'social',
        'I’ve been playing volleyball recently.',
        [
          'Any sports?',
          'Have you played volleyball?',
          'What exercise do you do?',
        ],
      ],
    ],
  },
  {
    row: 9,
    name: 'Anna Moss',
    complaint: 'Breast lump',
    avatar: 'Nicole',
    system: 'breast health',
    opening: 'I found a lump in my left breast.',
    facts: [
      [
        'hpi',
        'I noticed it four weeks ago, and it’s been getting bigger quickly.',
        [
          'When did you notice the lump?',
          'How long has it been there?',
          'Has the lump grown?',
        ],
      ],
      [
        'hpi',
        'The lump doesn’t hurt.',
        ['Does it hurt?', 'Any pain?', 'Is the lump painful?'],
        false,
      ],
      [
        'family',
        'There’s no history of breast cancer in my family.',
        [
          'Any family history?',
          'Has a relative had breast cancer?',
          'Any breast cancer in your family?',
        ],
        false,
      ],
    ],
  },
  {
    row: 10,
    name: 'Ruby Kent',
    complaint: 'Lower abdominal tenderness after delivery',
    avatar: 'Lily',
    system: 'obstetrics',
    opening: 'My lower belly has been tender since I had my baby.',
    facts: [
      [
        'pmh',
        'It was a long labour. I delivered vaginally at forty weeks.',
        [
          'How was the delivery?',
          'How long was the labour?',
          'How was the birth?',
        ],
      ],
      [
        'ros',
        'I’ve been peeing more often, but it doesn’t hurt.',
        [
          'Any change in urination?',
          'How often do you pee?',
          'Do you have urinary symptoms?',
        ],
      ],
      [
        'ros',
        'I’ve had a little trouble breathing.',
        [
          'Any difficulty breathing?',
          'Are you short of breath?',
          'Is it hard to breathe?',
        ],
      ],
    ],
  },
  {
    row: 131,
    name: 'Daniel Price',
    complaint: 'Trouble concentrating and tiredness',
    avatar: 'Conor',
    system: 'psychiatry',
    opening: 'I can’t concentrate at work, and I’m tired all the time.',
    facts: [],
  },
];
