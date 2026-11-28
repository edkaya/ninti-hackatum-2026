import type { AvatarName, FactCategory } from '@ninti/shared';

type DraftFact = readonly [
  category: FactCategory,
  lay: string,
  triggers: string[],
  present?: boolean,
];

interface DraftProfile {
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
    name: 'Maya Reed',
    complaint: 'Double vision',
    avatar: 'Nicole',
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
    name: 'Eva Cole',
    complaint: 'Difficulty walking',
    avatar: 'Nicole',
    system: 'neurology',
    opening: 'I’ve been having trouble walking lately.',
    facts: [
      [
        'hpi',
        'People have told me I look unsteady when I walk.',
        [
          'Are you unsteady?',
          'Any balance problems?',
          'Describe your walking.',
        ],
      ],
      [
        'pmh',
        'I was diagnosed with Crohn’s disease about two years ago.',
        [
          'Any past illnesses?',
          'Do you have Crohn’s?',
          'What medical conditions do you have?',
        ],
      ],
      [
        'medication',
        'I’ve been taking natalizumab for about a year.',
        [
          'What medication do you take?',
          'Any regular medicines?',
          'Are you taking natalizumab?',
        ],
      ],
    ],
  },
  {
    name: 'Leo Shaw',
    complaint: 'Feeding difficulties',
    avatar: 'Jane',
    system: 'gastrointestinal',
    mother: true,
    opening: 'My son hasn’t been feeding as much as usual.',
    facts: [
      [
        'hpi',
        'He’s been less interested in feeding for the last few days.',
        [
          'How long has feeding been difficult?',
          'When did it start?',
          'How is he feeding?',
        ],
      ],
      [
        'hpi',
        'I think he’s still been putting on weight.',
        ['Any weight changes?', 'Has he gained weight?', 'How is he growing?'],
      ],
      [
        'ros',
        'He hasn’t been vomiting.',
        ['Has he vomited?', 'Any vomiting?', 'Has he been throwing up?'],
        false,
      ],
    ],
  },
  {
    name: 'Mark Ellis',
    complaint: 'Fatigue and abdominal pain',
    avatar: 'Harold',
    system: 'haematology',
    opening: 'I’ve been tired and my belly has been hurting.',
    facts: [
      [
        'hpi',
        'My belly pain has been getting worse over the past four weeks.',
        [
          'When did the pain start?',
          'How long has your belly hurt?',
          'Has the abdominal pain worsened?',
        ],
      ],
      [
        'ros',
        'I’ve been sweating a lot at night.',
        ['Any night sweats?', 'Do you sweat at night?', 'Waking up sweaty?'],
      ],
      [
        'hpi',
        'I’ve lost about twelve pounds.',
        [
          'Any weight loss?',
          'Has your weight changed?',
          'Have you lost weight?',
        ],
      ],
      [
        'social',
        'I’ve smoked a pack a day for about thirty years.',
        ['Do you smoke?', 'How much tobacco?', 'Do you use cigarettes?'],
      ],
    ],
  },
  {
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
    name: 'Sam Ward',
    complaint: 'Fainting',
    avatar: 'Harold',
    system: 'cardiovascular',
    opening: 'I passed out about an hour ago.',
    facts: [
      [
        'hpi',
        'It happened just after I went to pee. My wife found me on the bathroom floor.',
        [
          'What were you doing just before?',
          'Were you in the bathroom?',
          'Had you just urinated?',
        ],
      ],
      [
        'hpi',
        'I came round after about thirty seconds and didn’t feel confused.',
        [
          'How long were you out?',
          'When did you wake up?',
          'Were you confused afterward?',
        ],
      ],
      [
        'medication',
        'I don’t take any regular medicines.',
        [
          'Any regular medication?',
          'Do you take tablets?',
          'What medicines do you take?',
        ],
        false,
      ],
    ],
  },
  {
    name: 'Iris Lane',
    complaint: 'Newborn assessment',
    avatar: 'Jane',
    system: 'paediatrics',
    mother: true,
    opening: 'I’m here with my newborn daughter.',
    facts: [
      [
        'pmh',
        'She was born at full term and weighed about three kilos.',
        [
          'Was she born at term?',
          'What was her birth weight?',
          'Tell me about the delivery.',
        ],
      ],
      [
        'pmh',
        'I didn’t have prenatal care during this pregnancy.',
        [
          'Did you have prenatal care?',
          'Any antenatal appointments?',
          'Did you have pregnancy checkups?',
        ],
        false,
      ],
      [
        'pmh',
        'I don’t have her vaccination records.',
        [
          'Do you have vaccination records?',
          'Any immunization records?',
          'Do you have her vaccine record?',
        ],
        false,
      ],
    ],
  },
  {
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
    name: 'Ruby Kent',
    complaint: 'Lower abdominal tenderness after delivery',
    avatar: 'Jane',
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
];
