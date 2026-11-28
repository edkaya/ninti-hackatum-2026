import {
  testPersonaGreeting,
  testPersonaSessionInstructions,
  testPersonaSupervisorInstructions,
  testPersonaTurn,
} from './test-persona.js';

const reasonForVisit = 'tired';

describe('test persona', () => {
  it('gives the greeting and the session no facts to volunteer', () => {
    expect(testPersonaGreeting().toLowerCase()).not.toContain(reasonForVisit);
    expect(testPersonaSessionInstructions.toLowerCase()).not.toContain(reasonForVisit);
    expect(testPersonaSupervisorInstructions.toLowerCase()).not.toContain(reasonForVisit);
  });

  it('gives answering turns the surface answers', () => {
    expect(testPersonaTurn('What brings you in?').toLowerCase()).toContain(reasonForVisit);
  });
});
