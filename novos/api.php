<?php
header('Content-Type: application/json; charset=utf-8');

$host = '127.0.0.1';
$db   = 'oceandb';
$user = 'root';
$pass = ''; // Padrão do XAMPP

try {
    $pdo = new PDO("mysql:host=$host;dbname=$db;charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Erro de conexão com o banco: ' . $e->getMessage()]);
    exit;
}

$action = $_GET['action'] ?? '';
$input = json_decode(file_get_contents('php://input'), true) ?? [];

$columns = [
    'COL 1', 'COL 2', 'COL 3', 'COL 4', 'COL 5', 'COL 6',
    'COL 7', 'COL 8', 'COL 9', 'COL 10', 'COL 11', 'COL 12'
];

try {
    if ($action === 'list') {
        $stmt = $pdo->query("SELECT * FROM `sonar` ORDER BY `id` DESC");
        echo json_encode(['success' => true, 'data' => $stmt->fetchAll()]);

    } elseif ($action === 'create') {
        $colsSql = implode(', ', array_map(fn($c) => "`$c`", $columns));
        $placeholders = implode(', ', array_map(fn($i) => ":col_$i", array_keys($columns)));

        $stmt = $pdo->prepare("INSERT INTO `sonar` ($colsSql) VALUES ($placeholders)");
        foreach ($columns as $i => $col) {
            $stmt->bindValue(":col_$i", $input[$col] ?? null);
        }
        $stmt->execute();
        echo json_encode(['success' => true, 'id' => $pdo->lastInsertId()]);

    } elseif ($action === 'update') {
        $id = $input['id'] ?? null;
        if (!$id) throw new Exception('ID do registro não informado.');

        $setSql = implode(', ', array_map(fn($i, $c) => "`$c` = :col_$i", array_keys($columns), $columns));
        $stmt = $pdo->prepare("UPDATE `sonar` SET $setSql WHERE `id` = :id");

        foreach ($columns as $i => $col) {
            $stmt->bindValue(":col_$i", $input[$col] ?? null);
        }
        $stmt->bindValue(':id', $id, PDO::PARAM_INT);
        $stmt->execute();
        echo json_encode(['success' => true]);

    } elseif ($action === 'delete') {
        $id = $input['id'] ?? null;
        if (!$id) throw new Exception('ID do registro não informado.');

        $stmt = $pdo->prepare("DELETE FROM `sonar` WHERE `id` = :id");
        $stmt->bindValue(':id', $id, PDO::PARAM_INT);
        $stmt->execute();
        echo json_encode(['success' => true]);

    } else {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Ação inválida.']);
    }
} catch (Exception $e) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
}