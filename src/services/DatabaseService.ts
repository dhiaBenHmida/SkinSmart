import { Product, Order, ProductAssignment } from '../types';
import axios from 'axios';

interface QuestionData {
  questions: Array<{
    id: string;
    question: string;
    options: Array<{
      text: string;
      nextQuestion?: string;
      recommendations?: string[];
    }>;
  }>;
}

interface ProductData {
  products: Array<{
    id: string;
    name: string;
    description: string;
    price: number;
    imageData?: string;
    imageMimeType?: string;
    category?: string;
    inStock: boolean;
  }>;
}

interface AnalyticsEvent {
  id?: number;
  timestamp: number;
  event_name: string;
  session_id?: string;
  question_id?: string;
  option_selected?: string;
  recommendations?: string[];
  imageData?: string;
  metadata?: {
    deviceType?: string;
    timeSpent?: number;
    deviceOrientation?: string;
    imageSize?: number;
    timeToCapture?: number;
    [key: string]: any;
  };
}

interface GetEventsParams {
  startDate?: Date;
  endDate?: Date;
  eventType?: string;
  sessionId?: string;
  limit?: number;
}

interface AnalyticsMetrics {
  totalSessions: number;
  averageSessionDuration: number;
  completionRate: number;
  topRecommendations: Array<{
    productId: string;
    count: number;
  }>;
  questionMetrics: Array<{
    questionId: string;
    viewCount: number;
    averageTimeSpent: number;
    optionDistribution: Record<string, number>;
  }>;
  dailyActivity: Array<{
    date: string;
    sessionCount: number;
    completionCount: number;
  }>;
}

interface Diagnosis {
  id: string;
  name: string;
  description: string;
  imageData?: string;
  imageMimeType?: string;
}

interface DatabaseOption {
  id?: string;
  text: string;
  nextQuestion?: string;
  recommendations?: string[];
}

interface DatabaseQuestion {
  id: string;
  question: string;
  options: DatabaseOption[];
}

interface QuestionResponse {
  questions: DatabaseQuestion[];
}

// Update the API base URL to point to your Hostinger server
const API_BASE_URL = 'https://api.tachafy.com';

class DatabaseService {
  private api;
  private initialized: boolean = false;

  constructor() {
    this.api = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      withCredentials: true,
      // Add additional headers for CORS
      xsrfCookieName: 'XSRF-TOKEN',
      xsrfHeaderName: 'X-XSRF-TOKEN',
    });
    this.initializeAsync();
  }

  private async initializeAsync() {
    try {
      console.log('Initializing DatabaseService, connecting to API at:', API_BASE_URL);
      const response = await this.api.get('/questions.php');
      console.log('API connection successful:', response.status);
      this.initialized = true;
    } catch (error: any) {
      console.error('Failed to connect to API:', error);
      // Try to provide more detailed error information
      if (error.response) {
        // The request was made and the server responded with a status code
        // that falls out of the range of 2xx
        console.error('Error response data:', error.response.data);
        console.error('Error response status:', error.response.status);
        console.error('Error response headers:', error.response.headers);
      } else if (error.request) {
        // The request was made but no response was received
        console.error('No response received from server. Request:', error.request);
      } else {
        // Something happened in setting up the request that triggered an Error
        console.error('Error setting up request:', error.message);
      }
    }
  }

  // Analytics Methods
  async getEvents(params: GetEventsParams = {}): Promise<AnalyticsEvent[]> {
    try {
      const queryParams = new URLSearchParams();
      
      if (params.startDate) {
        queryParams.append('start_date', params.startDate.getTime().toString());
      }
      if (params.endDate) {
        queryParams.append('end_date', params.endDate.getTime().toString());
      }
      if (params.eventType) {
        queryParams.append('event_type', params.eventType);
      }
      if (params.sessionId) {
        queryParams.append('session_id', params.sessionId);
      }
      if (params.limit) {
        queryParams.append('limit', params.limit.toString());
      }

      const { data } = await this.api.get(`/analytics.php?${queryParams.toString()}`);
      return data.events || [];
    } catch (error) {
      console.error('Error fetching analytics events:', error);
      throw error;
    }
  }

  async getMetrics(params: GetEventsParams = {}): Promise<AnalyticsMetrics> {
    try {
      const queryParams = new URLSearchParams();
      
      if (params.startDate) {
        queryParams.append('start_date', params.startDate.getTime().toString());
      }
      if (params.endDate) {
        queryParams.append('end_date', params.endDate.getTime().toString());
      }

      const { data } = await this.api.get(`/analytics.php?action=metrics&${queryParams.toString()}`);
      
      if (!data.metrics) {
        throw new Error('No metrics data received from server');
      }

      return {
        totalSessions: data.metrics.totalSessions || 0,
        averageSessionDuration: data.metrics.averageSessionDuration || 0,
        completionRate: data.metrics.completionRate || 0,
        topRecommendations: data.metrics.topRecommendations || [],
        questionMetrics: data.metrics.questionMetrics || [],
        dailyActivity: data.metrics.dailyActivity || []
      };
    } catch (error) {
      console.error('Error fetching analytics metrics:', error);
      throw error;
    }
  }

  async logEvent(event: Omit<AnalyticsEvent, 'id'>): Promise<void> {
    try {
      const data = {
        event_name: event.event_name,
        session_id: event.session_id,
        timestamp: event.timestamp,
        question_id: event.question_id || null,
        option_selected: event.option_selected || null,
        recommendations: event.recommendations || [],
        metadata: event.metadata || {},
        imageData: event.imageData || null
      };

      // Log the data being sent for debugging
      console.log('Sending analytics event:', data);

      await this.api.post('/analytics.php', data, {
        headers: {
          'Content-Type': 'application/json'
        }
      });
    } catch (error) {
      console.error('Error logging analytics event:', error);
      throw error;
    }
  }

  // Alias for logEvent to match the hook's expected method name
  async addEvent(event: Omit<AnalyticsEvent, 'id'>): Promise<void> {
    return this.logEvent(event);
  }

  async clearAnalytics(): Promise<void> {
    try {
      await this.api.post('/analytics.php', { action: 'clear' });
    } catch (error) {
      console.error('Error clearing analytics:', error);
      throw error;
    }
  }

  async deleteEvent(eventId: number): Promise<void> {
    try {
      await this.api.post('/analytics.php', { 
        action: 'delete_event',
        event_id: eventId
      });
    } catch (error) {
      console.error('Error deleting analytics event:', error);
      throw error;
    }
  }

  async deleteEventsBySession(sessionId: string): Promise<void> {
    try {
      await this.api.post('/analytics.php', { 
        action: 'delete_session',
        session_id: sessionId
      });
    } catch (error) {
      console.error('Error deleting session events:', error);
      throw error;
    }
  }

  // Questions Methods
  async getQuestions(): Promise<QuestionData> {
    try {
      const { data } = await this.api.get('/questions.php');
      console.log('Raw data from questions.php:', data);
      
      // Ensure we return the expected structure
      if (data && typeof data === 'object') {
        if (data.questions && Array.isArray(data.questions)) {
          console.log('Found questions array in response:', data.questions.length);
          return data as QuestionData;
        } else if (Array.isArray(data)) {
          console.log('Response is an array, wrapping in questions object:', data.length);
          return { questions: data };
        } else {
          console.error('Unexpected data structure:', data);
          // If we received the JSON string you provided, try to parse it
          if (typeof data === 'string' && data.trim().startsWith('{')) {
            try {
              const parsedData = JSON.parse(data);
              if (parsedData.questions && Array.isArray(parsedData.questions)) {
                console.log('Parsed questions from string:', parsedData.questions.length);
                return parsedData as QuestionData;
              }
            } catch (parseError) {
              console.error('Error parsing data as JSON:', parseError);
            }
          }
          return { questions: [] };
        }
      } else if (typeof data === 'string') {
        // Try to parse the string as JSON
        try {
          const parsedData = JSON.parse(data);
          if (parsedData.questions && Array.isArray(parsedData.questions)) {
            console.log('Parsed questions from string:', parsedData.questions.length);
            return parsedData as QuestionData;
          } else {
            console.error('Parsed data does not have questions array:', parsedData);
            return { questions: [] };
          }
        } catch (parseError) {
          console.error('Error parsing data as JSON:', parseError);
          return { questions: [] };
        }
      } else {
        console.error('Invalid data received:', data);
        return { questions: [] };
      }
    } catch (error) {
      console.error('Error fetching questions:', error);
      return { questions: [] };
    }
  }

  async saveQuestions(data: any): Promise<void> {
    try {
      console.log('Raw data received:', data);

      // Normalize the data structure
      const questions = data.questions?.questions || data.questions || (Array.isArray(data) ? data : []);
      
      console.log('Normalized questions array:', questions);

      if (!Array.isArray(questions)) {
        throw new Error('Questions must be an array');
      }

      // First pass: Collect all question IDs and validate basic structure
      const questionIds = new Set(questions.map(q => q.id));
      const missingQuestionIds = new Set<string>();

      // Validate each question and collect missing next_question_ids
      questions.forEach((q, index) => {
        if (!q.id || !q.question || !Array.isArray(q.options)) {
          throw new Error(`Invalid question format at index ${index}`);
        }
        // Validate ID length
        if (q.id.length > 50) {
          throw new Error(`Question ID at index ${index} exceeds 50 characters`);
        }
        q.options.forEach((opt: any, optIndex: number) => {
          if (!opt.text) {
            throw new Error(`Invalid option format at question ${index}, option ${optIndex}`);
          }
          // Collect missing next_question_ids
          if (opt.nextQuestion && !questionIds.has(opt.nextQuestion)) {
            missingQuestionIds.add(opt.nextQuestion);
          }
        });
      });

      // Create placeholder questions for missing next_question_ids
      const placeholderQuestions = Array.from(missingQuestionIds).map(id => ({
        id,
        question: `Placeholder question for ${id}`,
        options: [{
          text: 'Default Option',
          recommendations: []
        }]
      }));

      // Combine original and placeholder questions
      const allQuestions = [...questions, ...placeholderQuestions];

      // Ensure default diagnosis exists
      await this.ensureDefaultDiagnosis();

      // Format data for the PHP endpoint
      const formattedData = {
        questions: allQuestions.map((q: any) => ({
          id: q.id,
          question: q.question,
          options: q.options.map((opt: any, index: number) => ({
            id: `${q.id}_opt_${index + 1}`.substring(0, 50), // Ensure ID fits VARCHAR(50)
            question_id: q.id,
            text: opt.text,
            nextQuestion: opt.nextQuestion || null  // Changed to match backend
          }))
        }))
      };

      // Add recommendations separately
      const recommendations: any[] = [];
      allQuestions.forEach((q: any) => {
        q.options.forEach((opt: any, index: number) => {
          if (opt.recommendations && opt.recommendations.length > 0) {
            opt.recommendations.forEach((rec: string) => {
              // Ensure product_id fits VARCHAR(50)
              const product_id = rec.substring(0, 50);
              recommendations.push({
                option_id: `${q.id}_opt_${index + 1}`.substring(0, 50),
                product_id,
                diagnosis_id: 'default_diagnosis'
              });
            });
          }
        });
      });

      const finalData = {
        questions: formattedData.questions,
        recommendations
      };

      console.log('Sending formatted data to server:', finalData);

      // First, ensure all referenced products exist
      const uniqueProductIds = new Set(recommendations.map(r => r.product_id));
      const products = await this.getProducts();
      const existingProductIds = new Set(products.map(p => p.id));

      // Create missing products with placeholder data
      const now = new Date().toISOString();
      for (const productId of uniqueProductIds) {
        if (!existingProductIds.has(productId)) {
          await this.saveProduct({
            id: productId,
            name: productId,
            description: 'Automatically created product',
            price: 0,
            inStock: true,
            createdAt: now,
            updatedAt: now
          });
        }
      }

      await this.api.post('/questions.php', finalData, {
        headers: {
          'Content-Type': 'application/json'
        }
      });
    } catch (error) {
      console.error('Error saving questions:', error);
      throw error;
    }
  }

  async deleteAllQuestions(): Promise<void> {
    try {
      // First delete all option recommendations (they reference question_options)
      await this.api.post('/questions.php', { action: 'delete_all' }, {
        headers: {
          'Content-Type': 'application/json'
        }
      });
    } catch (error) {
      console.error('Error deleting questions:', error);
      if (error && typeof error === 'object' && 'response' in error) {
        const axiosError = error as { response: { data: any } };
        console.error('Server response:', axiosError.response.data);
      }
      throw error;
    }
  }

  async deleteQuestion(questionId: string): Promise<void> {
    try {
      await this.api.post('/questions.php', { 
        action: 'delete',
        questionId
      }, {
        headers: {
          'Content-Type': 'application/json'
        }
      });
    } catch (error) {
      console.error('Error deleting question:', error);
      throw error;
    }
  }

  // Products Methods
  async getProducts(): Promise<Product[]> {
    try {
      const { data } = await this.api.get('/products.php');
      return data.products || [];
    } catch (error) {
      console.error('Error fetching products:', error);
      return [];
    }
  }

  async saveProduct(product: Product): Promise<void> {
    try {
      const formData = new FormData();
      formData.append('id', product.id);
      formData.append('name', product.name);
      formData.append('description', product.description);
      formData.append('price', product.price.toString());
      formData.append('category', product.category || '');
      formData.append('inStock', product.inStock ? '1' : '0');
      
      if (product.imageData) {
        formData.append('imageData', product.imageData);
        formData.append('imageMimeType', product.imageMimeType || '');
      }

      await this.api.post('/products.php', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
    } catch (error) {
      console.error('Error saving product:', error);
      throw error;
    }
  }

  async deleteProduct(productId: string): Promise<void> {
    try {
      if (!productId) {
        throw new Error('Product ID is required for deletion');
      }
      
      console.log(`Attempting to delete product with ID: ${productId}`);
      
      const formData = new FormData();
      formData.append('id', productId);
      formData.append('action', 'delete');

      const response = await this.api.post('/products.php', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      console.log('Delete product response:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('Error deleting product:', error);
      if (error.response) {
        console.error('Server response:', error.response.data);
        throw new Error(`Server error: ${error.response.data.error || 'Unknown server error'}`);
      }
      throw error;
    }
  }

  async deleteAllProducts(): Promise<{ data: { success: boolean; deletedCount: number; message: string } }> {
    try {
      const formData = new FormData();
      formData.append('action', 'delete_all');

      const response = await this.api.post('/products.php', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      if (!response.data.success) {
        throw new Error(response.data.error || 'Failed to delete all products');
      }

      return response;
    } catch (error: any) {
      console.error('Error deleting all products:', error);
      if (error.response?.data?.error) {
        throw new Error(error.response.data.error);
      }
      throw error;
    }
  }

  // Orders Methods
  async getOrders(): Promise<Order[]> {
    try {
      const response = await this.api.get('/orders.php');
      return response.data.orders || [];
    } catch (error) {
      console.error('Error fetching orders:', error);
      throw error;
    }
  }

  async getOrdersByProductId(productId: string): Promise<Order[]> {
    try {
      const response = await this.api.get(`/orders.php?product_id=${encodeURIComponent(productId)}`);
      return response.data.orders || [];
    } catch (error) {
      console.error(`Error fetching orders for product ${productId}:`, error);
      throw error;
    }
  }

  async deleteOrder(orderId: string): Promise<void> {
    try {
      const formData = new FormData();
      formData.append('id', orderId);
      formData.append('action', 'delete');

      const response = await this.api.post('/orders.php', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      console.log('Delete order response:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('Error deleting order:', error);
      if (error.response) {
        console.error('Server response:', error.response.data);
        throw new Error(`Server error: ${error.response.data.error || 'Unknown server error'}`);
      }
      throw error;
    }
  }

  async saveOrder(order: Order): Promise<void> {
    try {
      console.log('Preparing order data:', order);
      const formData = new FormData();
      formData.append('id', order.id);
      formData.append('userId', order.userId);
      formData.append('products', JSON.stringify(order.products));
      formData.append('customerInfo', JSON.stringify(order.customerInfo));
      formData.append('totalAmount', order.totalAmount.toString());
      if (order.diagnosisId) {
        formData.append('diagnosisId', order.diagnosisId);
      }

      // Log the FormData contents
      console.log('FormData contents:');
      for (const [key, value] of formData.entries()) {
        console.log(`${key}:`, value);
      }

      const response = await this.api.post('/orders.php', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      console.log('Order API response:', response.data);
    } catch (error) {
      console.error('Error saving order:', error);
      if (error && typeof error === 'object' && 'response' in error) {
        const axiosError = error as { response: { data: any; status: number } };
        console.error('Error response:', axiosError.response.data);
        console.error('Error status:', axiosError.response.status);
      }
      throw error;
    }
  }

  async updateOrderStatus(orderId: string, status: Order['status']): Promise<void> {
    try {
      // First get the current order data to have the old status
      const orders = await this.getOrders();
      const order = orders.find(o => o.id === orderId);
      
      if (!order) {
        throw new Error('Order not found');
      }
      
      const oldStatus = order.status;
      
      // Update the status in the backend
      await this.api.post('/orders.php', {
        action: 'update_status',
        orderId,
        status
      }, {
        headers: { 'Content-Type': 'application/json' }
      });
      
      // Update the order object with the new status
      order.status = status;
      
      // Send email notification if the customer has an email
      if (order.customerInfo.email) {
        try {
          // Import EmailService dynamically to avoid circular dependencies
          const EmailServiceModule = await import('./EmailService');
          const EmailService = EmailServiceModule.default;
          
          // Create an instance of EmailService
          const emailService = new EmailService();
          
          // Send the email notification with forceSend=true to ensure it's sent
          await emailService.sendOrderStatusUpdate(order, oldStatus, true);
          console.log('Status update email sent successfully to:', order.customerInfo.email);
        } catch (error) {
          console.error('Failed to send status update email:', error);
          // Don't throw the error to prevent disrupting the order status update
        }
      }
    } catch (error) {
      console.error('Error updating order status:', error);
      throw error;
    }
  }

  // Product Assignment Methods
  async getProductAssignments(): Promise<ProductAssignment[]> {
    try {
      const { data } = await this.api.get('/assignments.php');
      return data.assignments || [];
    } catch (error) {
      console.error('Error fetching product assignments:', error);
      return [];
    }
  }

  async saveProductAssignment(assignment: ProductAssignment): Promise<void> {
    try {
      console.log('Starting product assignment with:', assignment);

      // First, ensure the diagnosis exists
      const diagnoses = await this.getDiagnoses();
      const diagnosisExists = diagnoses.some(d => d.id === assignment.diagnosisId);
      
      if (!diagnosisExists) {
        console.log('Diagnosis not found, creating new diagnosis');
        await this.saveDiagnosis({
          id: assignment.diagnosisId,
          name: assignment.optionText,
          description: `Diagnosis for ${assignment.optionText}`
        });
      }

      // Get all products to validate IDs
      const products = await this.getProducts();
      
      // Create or get products with unique IDs
      const productPromises = assignment.productIds.map(async (productId) => {
        // First check if a product with this ID exists
        const existingProductById = products.find(p => p.id === productId);
        if (existingProductById) {
          console.log(`Found existing product by ID: ${productId}`);
          return productId;
        }
        
        // If not found by ID, check if a product with this name exists
        const productName = productId; // In some cases, the ID might actually be a name
        const existingProductByName = products.find(p => p.name === productName);
        if (existingProductByName) {
          console.log(`Found existing product by name: ${existingProductByName.id} for name: ${productName}`);
          return existingProductByName.id;
        }

        // Create a new product with a unique ID
        const newProductId = `prod_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
        console.log(`Creating new product with ID ${newProductId} for name/id: ${productId}`);
        
        const newProduct = {
          id: newProductId,
          name: productName,
          description: `Product for ${productName}`,
          price: 0,
          inStock: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        
        await this.saveProduct(newProduct);
        console.log(`Successfully created product: ${newProductId}`);
        return newProductId;
      });

      const validatedProductIds = await Promise.all(productPromises);
      console.log('Validated product IDs:', validatedProductIds);

      // Get the questions and options from the database
      const { data } = await this.api.get('/questions.php');
      const questions = data.questions || [];
      
      // Find the question
      const question = questions.find((q: any) => q.id === assignment.questionId);
      if (!question) {
        throw new Error(`Question ${assignment.questionId} not found`);
      }

      // Find the option in the question's options array
      const option = question.options.find((opt: any) => opt.text === assignment.optionText);
      if (!option) {
        throw new Error(`Option "${assignment.optionText}" not found in question ${assignment.questionId}`);
      }

      // Check if the option ID exists in the database
      let optionId = assignment.optionId;
      
      // Get all existing options to verify the option ID exists
      const allOptions = questions.flatMap((q: any) => q.options.map((o: any) => ({
        id: o.id || `${q.id}_opt_${o.text.substring(0, 10).replace(/\s+/g, '_').toLowerCase()}`,
        text: o.text,
        questionId: q.id
      })));
      
      const existingOption = allOptions.find((o: any) => o.id === optionId);
      
      if (!existingOption) {
        console.warn(`Option ID ${optionId} not found in database. Searching for matching option by text...`);
        
        // Try to find an option with matching text in the same question
        const matchingOption = allOptions.find((o: any) => 
          o.text === assignment.optionText && o.questionId === assignment.questionId
        );
        
        if (matchingOption) {
          console.log(`Found matching option with ID ${matchingOption.id}`);
          optionId = matchingOption.id;
        } else {
          console.error('No matching option found in the database. Cannot create assignment.');
          throw new Error(`Option with text "${assignment.optionText}" not found in question ${assignment.questionId}`);
        }
      }

      // Send the assignment with the verified option ID
      console.log('Using verified option ID:', optionId);

      const formattedAssignment = {
        optionId: optionId,
        questionId: assignment.questionId,
        optionText: assignment.optionText,
        productIds: validatedProductIds,
        diagnosisId: assignment.diagnosisId
      };

      console.log('Sending formatted assignment:', formattedAssignment);

      const response = await this.api.post('/assignments.php', formattedAssignment);

      if (!response.data.success) {
        throw new Error('Failed to save product assignment');
      }
    } catch (error: any) {
      console.error('Error saving product assignment:', error);
      if (error.response?.data) {
        console.error('Server response:', error.response.data);
      }
      throw error;
    }
  }

  // Diagnoses Methods
  async getDiagnoses(): Promise<Diagnosis[]> {
    try {
      const { data } = await this.api.get('/diagnoses.php');
      return data.diagnoses || [];
    } catch (error) {
      console.error('Error fetching diagnoses:', error);
      return [];
    }
  }

  async saveDiagnosis(diagnosis: Diagnosis): Promise<void> {
    try {
      await this.api.post('/diagnoses.php', diagnosis);
    } catch (error) {
      console.error('Error saving diagnosis:', error);
      throw error;
    }
  }

  async deleteDiagnosis(diagnosisId: string): Promise<void> {
    try {
      const formData = new FormData();
      formData.append('id', diagnosisId);
      formData.append('action', 'delete');

      await this.api.post('/diagnoses.php', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
    } catch (error) {
      console.error('Error deleting diagnosis:', error);
      throw error;
    }
  }

  async deleteAllDiagnoses(): Promise<{ 
    data: { 
      success: boolean; 
      deletedCount: number; 
      ordersAffected: number;
      eventsAffected: number;
      message: string;
    } 
  }> {
    try {
      const formData = new FormData();
      formData.append('action', 'delete_all');

      const response = await this.api.post('/diagnoses.php', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      if (!response.data.success) {
        throw new Error(response.data.error || 'Failed to delete all diagnoses');
      }

      return response;
    } catch (error: any) {
      console.error('Error deleting all diagnoses:', error);
      if (error.response?.data?.error) {
        throw new Error(error.response.data.error);
      }
      throw error;
    }
  }

  // Initialize tables
  private initialize() {
    // ... rest of the initialization code ...
  }

  private saveToFile() {
    if (!this.initialized) return;
    // ... rest of the saveToFile code ...
  }

  private async ensureDefaultDiagnosis(): Promise<void> {
    try {
      const diagnoses = await this.getDiagnoses();
      const defaultDiagnosis = diagnoses.find(d => d.id === 'default_diagnosis');
      
      if (!defaultDiagnosis) {
        console.log('Creating default diagnosis...');
        await this.saveDiagnosis({
          id: 'default_diagnosis',
          name: 'Default Skin Diagnosis',
          description: 'Default diagnosis for skin conditions'
        });
        console.log('Default diagnosis created successfully');
      } else {
        console.log('Default diagnosis already exists');
      }
    } catch (error) {
      console.error('Error ensuring default diagnosis:', error);
      throw error;
    }
  }
}

export default new DatabaseService(); 