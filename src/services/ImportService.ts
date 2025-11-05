import DatabaseService from './DatabaseService';
import { Diagnosis } from '../types';

interface SkinDiagnosisRow {
  ageGroup: string;
  smokingStatus: string;
  enlargedPores: string;
  textureAbnormalities?: string;
  climate: string;
  lifestyleFactors: string;
  skinDiagnosis: string;
  diagnosisDescription?: string;
}

interface QuestionOption {
  id: string;
  text: string;
  nextQuestion: string | null;
  recommendations: string[];
}

interface Question {
  id: string;
  question: string;
  options: QuestionOption[];
}

interface QuestionsData {
  questions: Question[];
}

class ImportService {
  private static cleanString(str: string): string {
    return str.trim().replace(/\s+/g, ' ');
  }

  private static generateUniqueId(prefix: string): string {
    const timestamp = Date.now().toString(36);
    const randomStr = Math.random().toString(36).substring(2, 8);
    return `${prefix}_${timestamp}${randomStr}`;
  }

  static async importFromCsv(csvContent: string): Promise<void> {
    try {
      console.log('Starting CSV mass import...');

      const lines = csvContent.split('\n')
        .map(line => line.trim())
        .filter(line => {
          // Filter out empty lines, headers, and lines with only semicolons
          return line !== '' && 
                 !line.startsWith(';') && 
                 !line.toLowerCase().startsWith('q1') && 
                 !line.toLowerCase().startsWith('age group');
        });

      const allRows: SkinDiagnosisRow[] = [];

      lines.forEach((line, index) => {
        try {
          const columns = line.split(';')
            .map(val => ImportService.cleanString(val));
          
          // Extract all columns
          const [ageGroup, smokingStatus, enlargedPores, texture, climate, lifestyle, skinDiagnosis, diagnosisDescription] = columns;
          
          // Check required columns - texture is now optional
          if (!ageGroup || !smokingStatus || !enlargedPores || !climate) {
            console.warn(`Line ${index} skipped: missing required columns.`);
            return;
          }

          // Add row with optional texture and lifestyle
          allRows.push({
            ageGroup,
            smokingStatus,
            enlargedPores,
            textureAbnormalities: texture || '',  // texture is optional
            climate,
            lifestyleFactors: lifestyle || '',  // lifestyle is optional
            skinDiagnosis: skinDiagnosis || '',
            diagnosisDescription: diagnosisDescription || '',
          });
        } catch (err) {
          console.error(`Error processing line ${index}:`, err);
        }
      });

      const ageGroups = new Set(allRows.map(r => r.ageGroup));
      const smokingOptions = new Set(allRows.map(r => r.smokingStatus));
      const poresOptions = new Set(allRows.map(r => r.enlargedPores));
      const textureOptions = new Set(allRows.map(r => r.textureAbnormalities).filter(Boolean));
      const climateOptions = new Set(allRows.map(r => r.climate));

      // Create questions with proper linking
      console.log('All rows:', allRows);
      
      const questions: QuestionsData = {
        questions: [
          {
            id: 'q_age',
            question: 'What is your age group?',
            options: Array.from(ageGroups).map(age => ({
              id: ImportService.generateUniqueId('opt'),
              text: age,
              nextQuestion: 'q_smoking',
              recommendations: []
            }))
          },
          {
            id: 'q_smoking',
            question: 'Do you smoke?',
            options: Array.from(smokingOptions).map(smoking => ({
              id: ImportService.generateUniqueId('opt'),
              text: smoking,
              nextQuestion: 'q_pores',
              recommendations: []
            }))
          },
          {
            id: 'q_pores',
            question: 'Do you have enlarged pores?',
            options: Array.from(poresOptions).map(pores => {
              return {
                id: ImportService.generateUniqueId('opt'),
                text: pores,
                nextQuestion: pores.toLowerCase() === 'no' ? 'q_texture' : 'q_climate',
                recommendations: []
              };
            })
          }
        ]
      };

      if (textureOptions.size > 0) {
        questions.questions.push({
          id: 'q_texture',
          question: 'Do you have skin texture abnormalities (e.g. roughness, tightness, flaking)?',
          options: Array.from(textureOptions).filter(Boolean).map(texture => ({
            id: ImportService.generateUniqueId('opt'),
            text: texture as string,
            nextQuestion: 'q_climate',
            recommendations: []
          }))
        });
      }

      // Add climate question with product recommendations
      questions.questions.push({
        id: 'q_climate',
        question: 'What type of climate do you live in?',
        options: Array.from(climateOptions).map(climate => {
          const matchingRows = allRows.filter(r => r.climate === climate);
          const uniqueDiagnoses = new Set(matchingRows.map(r => r.skinDiagnosis).filter(Boolean));
          
          return {
            id: ImportService.generateUniqueId('opt'),
            text: climate,
            nextQuestion: null,
            recommendations: Array.from(uniqueDiagnoses)
          };
        })
      });

      // Log the questions structure before saving
      console.log('Questions structure before saving:', JSON.stringify(questions, null, 2));

      // Create diagnoses with unique IDs
      const diagnosisSet = new Set(allRows.map(r => r.skinDiagnosis).filter(Boolean));
      const diagnoses = Array.from(diagnosisSet).map(diag => {
        const row = allRows.find(r => r.skinDiagnosis === diag);
        return {
          id: ImportService.generateUniqueId('diag'),
          name: diag,
          description: row?.diagnosisDescription || diag
        };
      });

      // Save diagnoses first
      console.log('Saving diagnoses...');
      for (const diagnosis of diagnoses) {
        await DatabaseService.saveDiagnosis(diagnosis);
      }

      // Delete existing questions before saving new ones
      console.log('Deleting existing questions...');
      await DatabaseService.deleteAllQuestions();

      // Save questions with proper format
      console.log('Saving questions...');
      await DatabaseService.saveQuestions(questions);

      console.log('CSV Import completed successfully');
    } catch (error) {
      console.error('Import failed with error:', error);
      throw error;
    }
  }
}

export default ImportService;