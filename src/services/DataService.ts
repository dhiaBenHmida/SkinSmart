import type { Database } from 'sql.js';
const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const DB_PATH = path.join(app.getPath('userData'), 'data.db');

export interface Question {
  id: string;
  question: string;
  options: Array<{
    text: string;
    nextQuestion?: string;
    recommendations?: string[];
  }>;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
}

export interface QuestionData {
  questions: Question[];
}

export interface ProductData {
  products: Product[];
}

class DataService {
  private db: Database | null = null;
  private initialized: boolean = false;

  constructor() {
    this.initializeAsync();
  }

  private async initializeAsync() {
    try {
      const SQL = await initSqlJs();
      
      let dbBuffer;
      if (fs.existsSync(DB_PATH)) {
        dbBuffer = fs.readFileSync(DB_PATH);
        this.db = new SQL.Database(dbBuffer);
      } else {
        this.db = new SQL.Database();
      }

      this.initialize();
      this.initialized = true;
    } catch (error) {
      console.error('Failed to initialize database:', error);
    }
  }

  private initialize() {
    if (!this.db) return;

    this.db.run(`
      CREATE TABLE IF NOT EXISTS questions (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL
      );
    `);

    // Initialize with default data if empty
    const questionsCount = this.db.exec('SELECT COUNT(*) as count FROM questions')[0].values[0][0];
    const productsCount = this.db.exec('SELECT COUNT(*) as count FROM products')[0].values[0][0];

    if (questionsCount === 0) {
      const defaultQuestions: QuestionData = {
        questions: [
          {
            id: "q1",
            question: "What is your skin type?",
            options: [
              { text: "Dry", nextQuestion: "q2" },
              { text: "Oily", nextQuestion: "q2" },
              { text: "Combination", nextQuestion: "q2" },
              { text: "Normal", nextQuestion: "q2" }
            ]
          },
          {
            id: "q2",
            question: "What is your main skin concern?",
            options: [
              { text: "Acne", recommendations: ["Salicylic Acid Cleanser", "Benzoyl Peroxide Treatment"] },
              { text: "Aging", recommendations: ["Retinol Serum", "Peptide Moisturizer"] },
              { text: "Hyperpigmentation", recommendations: ["Vitamin C Serum", "Niacinamide Treatment"] },
              { text: "Sensitivity", recommendations: ["Gentle Cleanser", "Calming Moisturizer"] }
            ]
          }
        ]
      };
      this.saveQuestions(defaultQuestions);
    }

    if (productsCount === 0) {
      const defaultProducts: ProductData = {
        products: [
          {
            id: "p1",
            name: "Salicylic Acid Cleanser",
            description: "Deep cleansing face wash for acne-prone skin",
            price: 24.99
          },
          {
            id: "p2",
            name: "Retinol Serum",
            description: "Anti-aging serum with 1% retinol",
            price: 49.99
          }
        ]
      };
      this.saveProducts(defaultProducts);
    }

    this.saveToFile();
  }

  private saveToFile() {
    if (!this.initialized || !this.db) return;
    const data = this.db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  }

  getQuestions(): QuestionData {
    if (!this.initialized || !this.db) return { questions: [] };
    const result = this.db.exec('SELECT data FROM questions WHERE id = "main"');
    return result.length > 0 && result[0].values[0][0] ? JSON.parse(result[0].values[0][0] as string) : { questions: [] };
  }

  saveQuestions(data: QuestionData): void {
    if (!this.initialized || !this.db) return;
    this.db.run('INSERT OR REPLACE INTO questions (id, data) VALUES (?, ?)', ['main', JSON.stringify(data)]);
    this.saveToFile();
  }

  getProducts(): ProductData {
    if (!this.initialized || !this.db) return { products: [] };
    const result = this.db.exec('SELECT data FROM products WHERE id = "main"');
    return result.length > 0 && result[0].values[0][0] ? JSON.parse(result[0].values[0][0] as string) : { products: [] };
  }

  saveProducts(data: ProductData): void {
    if (!this.initialized || !this.db) return;
    this.db.run('INSERT OR REPLACE INTO products (id, data) VALUES (?, ?)', ['main', JSON.stringify(data)]);
    this.saveToFile();
  }

  exportData() {
    return {
      questions: this.getQuestions(),
      products: this.getProducts()
    };
  }

  importData(data: { questions?: QuestionData; products?: ProductData }): void {
    if (data.questions) {
      this.saveQuestions(data.questions);
    }
    if (data.products) {
      this.saveProducts(data.products);
    }
  }
}

export const dataService = new DataService(); 