<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Database connection
$db_file = 'analytics.db';
$db = new SQLite3($db_file);

// Create tables if they don't exist
$db->exec('
    CREATE TABLE IF NOT EXISTS analytics_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp INTEGER,
        event_name TEXT,
        session_id TEXT,
        question_id TEXT,
        option_selected TEXT,
        recommendations TEXT,
        image_data TEXT,
        metadata TEXT
    )
');

// Handle POST request for adding events
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);
    
    // Handle different actions
    if (isset($data['action'])) {
        // Clear all analytics data
        if ($data['action'] === 'clear') {
            $db->exec('DELETE FROM analytics_events');
            echo json_encode(['success' => true, 'message' => 'All analytics data cleared']);
            exit();
        }
        
        // Delete a specific event
        if ($data['action'] === 'delete_event' && isset($data['event_id'])) {
            $stmt = $db->prepare('DELETE FROM analytics_events WHERE id = :id');
            $stmt->bindValue(':id', $data['event_id'], SQLITE3_INTEGER);
            $result = $stmt->execute();
            
            if ($result) {
                echo json_encode(['success' => true, 'message' => 'Event deleted successfully']);
            } else {
                http_response_code(500);
                echo json_encode(['success' => false, 'message' => 'Failed to delete event']);
            }
            exit();
        }
        
        // Delete all events for a session
        if ($data['action'] === 'delete_session' && isset($data['session_id'])) {
            $stmt = $db->prepare('DELETE FROM analytics_events WHERE session_id = :session_id');
            $stmt->bindValue(':session_id', $data['session_id'], SQLITE3_TEXT);
            $result = $stmt->execute();
            
            if ($result) {
                echo json_encode(['success' => true, 'message' => 'Session events deleted successfully']);
            } else {
                http_response_code(500);
                echo json_encode(['success' => false, 'message' => 'Failed to delete session events']);
            }
            exit();
        }
    }
    
    // Add a new event
    if (isset($data['timestamp']) && isset($data['event_name'])) {
        $stmt = $db->prepare('
            INSERT INTO analytics_events 
            (timestamp, event_name, session_id, question_id, option_selected, recommendations, image_data, metadata) 
            VALUES 
            (:timestamp, :event_name, :session_id, :question_id, :option_selected, :recommendations, :image_data, :metadata)
        ');
        
        $stmt->bindValue(':timestamp', $data['timestamp'], SQLITE3_INTEGER);
        $stmt->bindValue(':event_name', $data['event_name'], SQLITE3_TEXT);
        $stmt->bindValue(':session_id', $data['session_id'] ?? '', SQLITE3_TEXT);
        $stmt->bindValue(':question_id', $data['question_id'] ?? '', SQLITE3_TEXT);
        $stmt->bindValue(':option_selected', $data['option_selected'] ?? '', SQLITE3_TEXT);
        
        // Handle recommendations array
        $recommendations = '';
        if (isset($data['recommendations']) && is_array($data['recommendations'])) {
            $recommendations = json_encode($data['recommendations']);
        }
        $stmt->bindValue(':recommendations', $recommendations, SQLITE3_TEXT);
        
        // Handle image data
        $stmt->bindValue(':image_data', $data['imageData'] ?? '', SQLITE3_TEXT);
        
        // Handle metadata object
        $metadata = '';
        if (isset($data['metadata']) && is_array($data['metadata'])) {
            $metadata = json_encode($data['metadata']);
        }
        $stmt->bindValue(':metadata', $metadata, SQLITE3_TEXT);
        
        $result = $stmt->execute();
        
        if ($result) {
            echo json_encode(['success' => true, 'message' => 'Event added successfully']);
        } else {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Failed to add event']);
        }
        exit();
    }
    
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Invalid request data']);
    exit();
}

// Handle GET request for retrieving events
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $action = $_GET['action'] ?? 'get_events';
    
    // Get metrics
    if ($action === 'metrics') {
        // Get date range filters if provided
        $startDate = isset($_GET['start_date']) ? intval($_GET['start_date']) : null;
        $endDate = isset($_GET['end_date']) ? intval($_GET['end_date']) : null;
        
        // Build WHERE clause for date filtering
        $whereClause = '';
        $params = [];
        
        if ($startDate !== null) {
            $whereClause .= 'timestamp >= :start_date';
            $params[':start_date'] = $startDate;
        }
        
        if ($endDate !== null) {
            if ($whereClause !== '') {
                $whereClause .= ' AND ';
            }
            $whereClause .= 'timestamp <= :end_date';
            $params[':end_date'] = $endDate;
        }
        
        if ($whereClause !== '') {
            $whereClause = 'WHERE ' . $whereClause;
        }
        
            // Calculate total sessions
        $query = "SELECT COUNT(DISTINCT session_id) as total_sessions FROM analytics_events $whereClause";
        $stmt = $db->prepare($query);
        foreach ($params as $param => $value) {
            $stmt->bindValue($param, $value);
        }
        $result = $stmt->execute();
        $totalSessions = $result->fetchArray(SQLITE3_ASSOC)['total_sessions'] ?? 0;

            // Calculate average session duration
        $query = "
                    SELECT 
                        session_id,
                MAX(timestamp) - MIN(timestamp) as duration 
                    FROM analytics_events 
            $whereClause 
                    GROUP BY session_id
        ";
        $stmt = $db->prepare($query);
        foreach ($params as $param => $value) {
            $stmt->bindValue($param, $value);
        }
        $result = $stmt->execute();
        
        $totalDuration = 0;
        $sessionCount = 0;
        while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
            if ($row['duration'] > 0) {
                $totalDuration += $row['duration'];
                $sessionCount++;
            }
        }
        
        $averageSessionDuration = $sessionCount > 0 ? $totalDuration / $sessionCount : 0;

            // Calculate completion rate
        $query = "
            SELECT 
                COUNT(DISTINCT session_id) as completed_sessions 
                FROM analytics_events 
            WHERE event_name IN ('survey_completed', 'questionnaire_completed', 'recommendations_viewed') 
            $whereClause
        ";
        $stmt = $db->prepare($query);
        foreach ($params as $param => $value) {
            $stmt->bindValue($param, $value);
        }
        $result = $stmt->execute();
        $completedSessions = $result->fetchArray(SQLITE3_ASSOC)['completed_sessions'] ?? 0;
        
        $completionRate = $totalSessions > 0 ? ($completedSessions / $totalSessions) * 100 : 0;

            // Get top recommendations
        $query = "
                SELECT 
                json_each.value as product_id,
                    COUNT(*) as count
            FROM 
                analytics_events,
                json_each(recommendations)
            $whereClause
            GROUP BY json_each.value
                ORDER BY count DESC
                LIMIT 10
        ";
        $stmt = $db->prepare($query);
        foreach ($params as $param => $value) {
            $stmt->bindValue($param, $value);
        }
        $result = $stmt->execute();
        
        $topRecommendations = [];
        while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
                $topRecommendations[] = [
                    'productId' => $row['product_id'],
                'count' => $row['count']
                ];
            }

            // Get question metrics
        $query = "
                    SELECT
                        question_id,
                COUNT(*) as view_count,
                AVG(json_extract(metadata, '$.timeSpent')) as avg_time_spent
            FROM analytics_events
            WHERE question_id != ''
            $whereClause
                    GROUP BY question_id
        ";
        $stmt = $db->prepare($query);
        foreach ($params as $param => $value) {
            $stmt->bindValue($param, $value);
        }
        $result = $stmt->execute();
        
        $questionMetrics = [];
        while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
            // Get option distribution for this question
            $optionQuery = "
                SELECT 
                    option_selected,
                    COUNT(*) as count
                FROM analytics_events
                WHERE question_id = :question_id AND option_selected != ''
                GROUP BY option_selected
            ";
            $optionStmt = $db->prepare($optionQuery);
            $optionStmt->bindValue(':question_id', $row['question_id']);
            $optionResult = $optionStmt->execute();
            
            $optionDistribution = [];
            while ($optionRow = $optionResult->fetchArray(SQLITE3_ASSOC)) {
                $optionDistribution[$optionRow['option_selected']] = $optionRow['count'];
            }

                $questionMetrics[] = [
                    'questionId' => $row['question_id'],
                'viewCount' => $row['view_count'],
                'averageTimeSpent' => $row['avg_time_spent'] ?? 0,
                    'optionDistribution' => $optionDistribution
                ];
            }

            // Get daily activity
        $query = "
            SELECT 
                date(timestamp/1000, 'unixepoch') as date,
                COUNT(DISTINCT session_id) as session_count
            FROM analytics_events
            $whereClause
            GROUP BY date
            ORDER BY date
        ";
        $stmt = $db->prepare($query);
        foreach ($params as $param => $value) {
            $stmt->bindValue($param, $value);
        }
        $result = $stmt->execute();
        
            $dailyActivity = [];
        while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
            // Get completion count for this day
            $completionQuery = "
                SELECT 
                    COUNT(DISTINCT session_id) as completion_count
                FROM analytics_events
                WHERE 
                    date(timestamp/1000, 'unixepoch') = :date
                    AND event_name IN ('survey_completed', 'questionnaire_completed', 'recommendations_viewed')
            ";
            $completionStmt = $db->prepare($completionQuery);
            $completionStmt->bindValue(':date', $row['date']);
            $completionResult = $completionStmt->execute();
            $completionCount = $completionResult->fetchArray(SQLITE3_ASSOC)['completion_count'] ?? 0;
            
                $dailyActivity[] = [
                    'date' => $row['date'],
                'sessionCount' => $row['session_count'],
                'completionCount' => $completionCount
                ];
            }

        // Return metrics
        echo json_encode([
            'success' => true,
                'metrics' => [
                'totalSessions' => $totalSessions,
                'averageSessionDuration' => $averageSessionDuration,
                'completionRate' => $completionRate,
                    'topRecommendations' => $topRecommendations,
                    'questionMetrics' => $questionMetrics,
                    'dailyActivity' => $dailyActivity
                ]
            ]);
        exit();
    }
    
    // Get events
    $limit = isset($_GET['limit']) ? intval($_GET['limit']) : 100;
    $startDate = isset($_GET['start_date']) ? intval($_GET['start_date']) : null;
    $endDate = isset($_GET['end_date']) ? intval($_GET['end_date']) : null;
    $eventType = isset($_GET['event_type']) ? $_GET['event_type'] : null;
    $sessionId = isset($_GET['session_id']) ? $_GET['session_id'] : null;
    
    // Build query
    $query = 'SELECT * FROM analytics_events';
    $whereConditions = [];
    $params = [];
    
    if ($startDate !== null) {
        $whereConditions[] = 'timestamp >= :start_date';
        $params[':start_date'] = $startDate;
    }
    
    if ($endDate !== null) {
        $whereConditions[] = 'timestamp <= :end_date';
        $params[':end_date'] = $endDate;
    }
    
    if ($eventType !== null) {
        $whereConditions[] = 'event_name = :event_type';
        $params[':event_type'] = $eventType;
    }
    
    if ($sessionId !== null) {
        $whereConditions[] = 'session_id = :session_id';
        $params[':session_id'] = $sessionId;
    }
    
    if (!empty($whereConditions)) {
        $query .= ' WHERE ' . implode(' AND ', $whereConditions);
    }
    
    $query .= ' ORDER BY timestamp DESC LIMIT :limit';
    $params[':limit'] = $limit;
    
    $stmt = $db->prepare($query);
    foreach ($params as $param => $value) {
        $stmt->bindValue($param, $value);
    }
    
    $result = $stmt->execute();
    
    $events = [];
    while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
        // Parse JSON fields
        $recommendations = json_decode($row['recommendations'] ?? '[]', true);
        $metadata = json_decode($row['metadata'] ?? '{}', true);
        
        $events[] = [
            'id' => $row['id'],
            'timestamp' => $row['timestamp'],
            'event_name' => $row['event_name'],
            'session_id' => $row['session_id'],
            'question_id' => $row['question_id'],
            'option_selected' => $row['option_selected'],
            'recommendations' => $recommendations,
            'imageData' => $row['image_data'],
            'metadata' => $metadata
        ];
    }
    
    echo json_encode(['success' => true, 'events' => $events]);
    exit();
}

// Handle unsupported methods
http_response_code(405);
echo json_encode(['success' => false, 'message' => 'Method not allowed']);
?>