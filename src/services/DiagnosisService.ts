import { diagnosesSkinType } from '../utils/skinDiagnosis';

export interface UserAnswers {
  age_group: string;
  smoking_status: string;
  enlarged_pores: string;
  skin_texture?: string;
  climate: string;
  lifestyle: string;
}

export interface DiagnosisResult {
  skinType: string;
  recommendations: string[];
}

class DiagnosisService {
  public getDiagnosis(answers: UserAnswers): DiagnosisResult {
    const diagnosis = diagnosesSkinType(answers);
    
    const recommendations = this.getRecommendations(diagnosis.skinType, answers);
    
    return {
      skinType: diagnosis.skinType,
      recommendations: recommendations
    };
  }

  private getRecommendations(skinType: string, answers: UserAnswers): string[] {
    const recommendations: string[] = [];

    // Base recommendations by skin type
    switch (skinType.toLowerCase()) {
      case 'seborrheic and acne-prone skin':
      case 'seborrheic skin':
      case 'oily skin':
        recommendations.push(
          'Use oil-free and non-comedogenic products',
          'Consider using products containing salicylic acid',
          'Use a gentle foaming cleanser',
          'Don\'t skip moisturizer - use a light, oil-free one',
          'Use clay masks weekly'
        );
        break;

      case 'dry skin':
      case 'very dry skin':
      case 'xerosis':
        recommendations.push(
          'Use a creamy, hydrating cleanser',
          'Apply moisturizer to damp skin',
          'Consider using products with hyaluronic acid',
          'Use a humidifier in your room',
          'Avoid hot water when washing your face'
        );
        break;

      case 'normal skin':
      case 'normal to combination skin':
        recommendations.push(
          'Maintain your current skincare routine',
          'Use a balanced cleanser',
          'Don\'t forget sunscreen daily',
          'Stay hydrated',
          'Get adequate sleep'
        );
        break;

      case 'combination skin':
        recommendations.push(
          'Use different products for different areas of your face',
          'Consider using a gentle, balanced cleanser',
          'Use lightweight, non-comedogenic moisturizers',
          'Try using clay masks on oily areas only'
        );
        break;
    }

    // Additional recommendations based on factors
    if (answers.smoking_status === 'Yes') {
      recommendations.push(
        'Consider quitting smoking to improve skin health',
        'Increase antioxidant intake',
        'Use products with vitamin C'
      );
    }

    if (answers.climate === 'Sunny') {
      recommendations.push(
        'Use broad-spectrum sunscreen daily',
        'Wear protective clothing',
        'Avoid peak sun hours'
      );
    }

    if (answers.lifestyle === 'High stress/anxiety') {
      recommendations.push(
        'Practice stress management techniques',
        'Get adequate sleep',
        'Consider incorporating facial massage'
      );
    }

    return recommendations;
  }
}

export default new DiagnosisService(); 