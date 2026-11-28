export function patientAgeLabel(age: number): string {
  if (age === 0) return 'Newborn';
  if (age < 1) {
    const months = Math.round(age * 12);
    return months === 1 ? '1 month old' : `${months} months old`;
  }
  return age === 1 ? '1 year old' : `${age} years old`;
}
