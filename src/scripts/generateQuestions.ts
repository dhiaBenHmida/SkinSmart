import * as fs from 'fs';

interface Option {
  text: string;
  nextQuestion?: string;
  recommendations?: string[];
}

interface Question {
  id: string;
  question: string;
  options: Option[];
}

function generateQuestionId(level: number, group: string, subgroup: string = ''): string {
  const parts = ['q', level.toString().padStart(2, '0')];
  if (group) parts.push(group);
  if (subgroup) parts.push(subgroup);
  return parts.join('_');
}

function cleanText(text: string): string {
  return text.toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/\s+/g, '');
}

function parseCSV(csvContent: string): Question[] {
  const lines = csvContent.split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('q1;') && !line.startsWith('Age Group;'));

  const questions: Question[] = [];
  const questionMap = new Map<string, Question>();

  // Level 1: Age Group
  const ageQuestion: Question = {
    id: generateQuestionId(1, 'age'),
    question: 'What is your age group?',
    options: []
  };
  questionMap.set('age', ageQuestion);
  questions.push(ageQuestion);

  // Process each line to build the decision tree
  lines.forEach(line => {
    const [age, smoking, pores, texture, climate, lifestyle, diagnosis] = line.split(';').map(s => s.trim());
    if (!age) return;

    // Level 1: Age Group
    let ageOpt = ageQuestion.options.find(o => o.text === age);
    if (!ageOpt) {
      const ageGroup = cleanText(age);
      const nextId = generateQuestionId(2, 'smoking', ageGroup);
      ageOpt = { text: age, nextQuestion: nextId };
      ageQuestion.options.push(ageOpt);

      // Level 2: Smoking
      const smokingQuestion: Question = {
        id: nextId,
        question: 'Do you smoke?',
        options: []
      };
      questionMap.set(nextId, smokingQuestion);
      questions.push(smokingQuestion);
    }

    // Level 2: Smoking
    const smokingId = ageOpt.nextQuestion!;
    const smokingQuestion = questionMap.get(smokingId)!;
    let smokingOpt = smokingQuestion.options.find(o => o.text === smoking);
    if (!smokingOpt) {
      const ageGroup = cleanText(age);
      const smokingGroup = cleanText(smoking);
      const nextId = generateQuestionId(3, 'pores', `${ageGroup}_${smokingGroup}`);
      smokingOpt = { text: smoking, nextQuestion: nextId };
      smokingQuestion.options.push(smokingOpt);

      // Level 3: Pores
      const poresQuestion: Question = {
        id: nextId,
        question: 'Do you have enlarged pores?',
        options: []
      };
      questionMap.set(nextId, poresQuestion);
      questions.push(poresQuestion);
    }

    // Level 3: Pores
    const poresId = smokingOpt.nextQuestion!;
    const poresQuestion = questionMap.get(poresId)!;
    let poresOpt = poresQuestion.options.find(o => o.text === (pores || 'No'));
    if (!poresOpt) {
      const ageGroup = cleanText(age);
      const smokingGroup = cleanText(smoking);
      const poresGroup = cleanText(pores || 'no');
      const nextId = texture ? 
        generateQuestionId(4, 'texture', `${ageGroup}_${smokingGroup}_${poresGroup}`) :
        generateQuestionId(4, 'climate', `${ageGroup}_${smokingGroup}_${poresGroup}`);
      poresOpt = { text: pores || 'No', nextQuestion: nextId };
      poresQuestion.options.push(poresOpt);

      // Level 4: Texture/Climate
      const nextQuestion: Question = {
        id: nextId,
        question: texture ? 
          'Do you have skin texture abnormalities (roughness/tightness/flaking)?' :
          'What type of climate do you live in?',
        options: []
      };
      questionMap.set(nextId, nextQuestion);
      questions.push(nextQuestion);
    }

    // Level 4: Texture/Climate
    const nextId = poresOpt.nextQuestion!;
    const nextQuestion = questionMap.get(nextId)!;
    let nextOpt = nextQuestion.options.find(o => o.text === (texture || climate));
    if (!nextOpt) {
      const ageGroup = cleanText(age);
      const smokingGroup = cleanText(smoking);
      const poresGroup = cleanText(pores || 'no');
      const conditionGroup = cleanText(texture || climate);
      const lifestyleId = generateQuestionId(5, 'lifestyle', 
        `${ageGroup}_${smokingGroup}_${poresGroup}_${conditionGroup}`);
      nextOpt = { text: texture || climate, nextQuestion: lifestyleId };
      nextQuestion.options.push(nextOpt);

      // Level 5: Lifestyle
      const lifestyleQuestion: Question = {
        id: lifestyleId,
        question: 'What is your lifestyle like?',
        options: []
      };
      questionMap.set(lifestyleId, lifestyleQuestion);
      questions.push(lifestyleQuestion);
    }

    // Level 5: Lifestyle (Final level with diagnosis)
    const lifestyleId = nextOpt.nextQuestion!;
    const lifestyleQuestion = questionMap.get(lifestyleId)!;
    let lifestyleOpt = lifestyleQuestion.options.find(o => o.text === lifestyle);
    if (!lifestyleOpt) {
      lifestyleOpt = { 
        text: lifestyle,
        recommendations: [diagnosis]
      };
      lifestyleQuestion.options.push(lifestyleOpt);
    }
  });

  // Sort questions by ID to maintain level order
  questions.sort((a, b) => a.id.localeCompare(b.id));

  return questions;
}

// Read the CSV file and generate JSON
const csvContent = fs.readFileSync('public/skin diagnosis_final.csv', 'utf-8');
const questions = parseCSV(csvContent);
const jsonContent = JSON.stringify({ questions }, null, 2);
fs.writeFileSync('src/data/survey_import.json', jsonContent);

// Generate a tree view for visualization
let treeView = 'Question Tree Structure:\n\n';
questions.forEach(q => {
  const level = parseInt(q.id.split('_')[1]);
  const indent = '  '.repeat(level - 1);
  treeView += `${indent}${q.id}:\n`;
  treeView += `${indent}  Question: ${q.question}\n`;
  q.options.forEach(opt => {
    treeView += `${indent}  ├─ Option: ${opt.text}\n`;
    if (opt.nextQuestion) {
      treeView += `${indent}  │  └─ Next: ${opt.nextQuestion}\n`;
    }
    if (opt.recommendations?.length) {
      treeView += `${indent}  │  └─ Diagnosis: ${opt.recommendations.join(', ')}\n`;
    }
  });
  treeView += '\n';
});

fs.writeFileSync('src/data/question_tree.txt', treeView);
console.log(`Generated:
- survey_import.json with ${questions.length} questions
- question_tree.txt with tree visualization`); 