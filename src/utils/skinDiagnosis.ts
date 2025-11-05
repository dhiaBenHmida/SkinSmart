import { UserAnswers } from '../services/DiagnosisService';

interface DiagnosisRule {
  age: string;
  smoking: string;
  pores: string;
  texture?: string;
  climate: string;
  lifestyle: string;
  diagnosis: string;
}

const diagnosisRules: DiagnosisRule[] = [
  // Young Age Group (18 years)
  {
    age: '18 years',
    smoking: 'Yes',
    pores: 'Yes',
    climate: 'Humid',
    lifestyle: 'High stress/anxiety',
    diagnosis: 'Seborrheic and acne-prone skin'
  },
  {
    age: '18 years',
    smoking: 'No',
    pores: 'Yes',
    climate: 'Humid',
    lifestyle: 'Balanced lifestyle',
    diagnosis: 'Seborrheic skin'
  },
  
  // Age Group 18-29
  {
    age: '18-29 years',
    smoking: 'Yes',
    pores: 'Yes',
    climate: 'Sunny',
    lifestyle: 'High stress/anxiety',
    diagnosis: 'Acne-Prone Oily Skin'
  },
  {
    age: '18-29 years',
    smoking: 'No',
    pores: 'Yes',
    climate: 'Hot',
    lifestyle: 'Balanced lifestyle',
    diagnosis: 'Combination Skin with Excess Sebum'
  },

  // Age Group 29-45
  {
    age: '29-45 years',
    smoking: 'Yes',
    pores: 'Yes',
    climate: 'Humid',
    lifestyle: 'High stress/anxiety',
    diagnosis: 'Oily Skin (Seborrheic)'
  },
  {
    age: '29-45 years',
    smoking: 'No',
    pores: 'Yes',
    climate: 'Sunny',
    lifestyle: 'Balanced lifestyle',
    diagnosis: 'Combination Skin'
  },

  // Age Group > 45
  {
    age: 'Over 45 years',
    smoking: 'Yes',
    pores: 'Yes',
    climate: 'Humid',
    lifestyle: 'High stress/anxiety',
    diagnosis: 'Mature Oily Skin'
  },
  {
    age: 'Over 45 years',
    smoking: 'No',
    pores: 'No',
    texture: 'Yes',
    climate: 'Hot',
    lifestyle: 'Balanced lifestyle',
    diagnosis: 'Skin is dry manifests'
  }
];

export function diagnosesSkinType(answers: UserAnswers): { skinType: string } {
  // Convert answers to match rule format
  const userProfile = {
    age: answers.age_group,
    smoking: answers.smoking_status,
    pores: answers.enlarged_pores,
    texture: answers.skin_texture,
    climate: answers.climate,
    lifestyle: answers.lifestyle
  };

  // Find the best matching rule
  let bestMatch = diagnosisRules[0];
  let maxMatchingAttributes = 0;

  for (const rule of diagnosisRules) {
    let matchingAttributes = 0;
    
    if (rule.age === userProfile.age) matchingAttributes++;
    if (rule.smoking === userProfile.smoking) matchingAttributes++;
    if (rule.pores === userProfile.pores) matchingAttributes++;
    if (rule.climate === userProfile.climate) matchingAttributes++;
    if (rule.lifestyle === userProfile.lifestyle) matchingAttributes++;
    if (rule.texture === userProfile.texture) matchingAttributes++;

    if (matchingAttributes > maxMatchingAttributes) {
      maxMatchingAttributes = matchingAttributes;
      bestMatch = rule;
    }
  }

  // Default diagnosis if no good match is found
  if (maxMatchingAttributes < 3) {
    return {
      skinType: answers.enlarged_pores === 'Yes' 
        ? 'Combination Skin' 
        : 'Normal Skin'
    };
  }

  return {
    skinType: bestMatch.diagnosis
  };
} 